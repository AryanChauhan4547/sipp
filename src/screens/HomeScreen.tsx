import { useMemo, useEffect, useState, useRef, useCallback } from 'react';
import { useFocusEffect, useLocalSearchParams, router } from 'expo-router';
import { useCue } from '../motion/useCue';
import { View, Pressable, AppState, Linking, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as H from 'expo-haptics';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Animated, {
  useFrameCallback,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  runOnJS,
  withSpring,
  FadeInUp,
  FadeOut,
} from 'react-native-reanimated';
import { useHydrationStore } from '../store/hydrationStore';
import {
  aggregateHistory,
  DRINK_TYPES,
  type DrinkType,
} from '../store/hydrationMath';
import { completion, getDailyDrinkBreakdown } from '../store/summary';
import { getExpectedPaceMl, late, caffeine } from '../store/smart';
import { useSippTheme } from '../theme/colors';
import { DRINK_CATALOG, matte } from '../theme/tokens';
import { Header, Text, Sheet, Legend, Icon, row } from '../components/Matte';
import { MotionPressable } from '../components/Controls';
import { DrinkSheet, Boosts } from '../components/DrinkSheet';
import { VolumeDialer } from '../components/VolumeDialer';
import { MultiDrinkArc, LiquidWaveCanvas } from '../components/HomeArt';
import { LiveNumber } from '../components/RollingOdometer';
import { light } from '../motion/feedback';
import { springs, pourMl } from '../motion/springs';
const steps = [150, 250, 500];
export function HomeScreen() {
  const openSound = useCue('open');
  const s = useHydrationStore(),
    t = useSippTheme(),
    insets = useSafeAreaInsets();
  const [{ width: w, height: h }, layout] = useState({ width: 0, height: 0 });
  const { customLog } = useLocalSearchParams<{ customLog?: string }>();

  const drink = 'Water',
    [selection, setMl] = useState(250),
    ml = steps.includes(selection) ? selection : 250,
    [localSheet, open] = useState(''),
    [undo, toast] = useState(''),
    [dismiss, hide] = useState(''),
    [now, tick] = useState(new Date());
  // A widget can start React before Android creates the first activity.
  // Recheck its launch URL once after mount if the router timed out.
  const initialRequest = useRef(customLog);
  useEffect(() => {
    if (Platform.OS !== 'android' || initialRequest.current === '1') return;
    let mounted = true;
    void Linking.getInitialURL()
      .then((url) => {
        if (mounted && url === 'sipp://custom-log')
          router.setParams({ customLog: '1' });
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);
  const sheet = customLog === '1' ? 'Custom' : localSheet;
  function closeSheet() {
    open('');
    if (customLog === '1') router.setParams({ customLog: undefined });
  }
  const waterSound = useCue('water');
  const {
    mix,
    rows,
    effectiveMl: net,
    rawMl,
  } = useMemo(
    () => getDailyDrinkBreakdown(s.logs, s.dayKey),
    [s.logs, s.dayKey],
  );
  const goal = s.dailyGoalMl,
    r = s.reminders,
    last = rows.at(-1),
    pace = getExpectedPaceMl(now, r.quietHoursEnd, r.quietHoursStart, goal);
  const avg = useMemo(() => {
    const week = aggregateHistory(
      s.logs,
      goal,
      new Date(s.dayKey + 'T12:00:00'),
      7,
    );
    return Math.round(
      (week.reduce(
        (a, d) => a + Math.min(1, d.intakeMl / (s.goals[d.date] ?? s.baseGoal)),
        0,
      ) *
        100) /
        7,
    );
  }, [s.logs, s.dayKey, goal, s.goals, s.baseGoal]);
  const [event, bump] = useState(0),
    [party, celebrate] = useState(0),
    prev = useRef(net);
  useEffect(() => {
    if (net > prev.current) {
      bump((n) => n + 1);
      if (net >= goal && prev.current < goal) {
        celebrate((n) => n + 1);
        if (s.hapticsEnabled)
          void H.notificationAsync(H.NotificationFeedbackType.Success).catch(
            () => {},
          );
      }
    }
    prev.current = net;
  }, [net, goal, s.hapticsEnabled]);
  useEffect(() => {
    const id = setTimeout(() => toast(''), 3500);
    return () => clearTimeout(id);
  }, [undo]);
  function add(amount: number, type: DrinkType = drink) {
    if (!amount || net >= goal) return;
    waterSound();
    toast(s.addDrink(type, amount));
    closeSheet();
    if (s.hapticsEnabled)
      void H.impactAsync(H.ImpactFeedbackStyle.Medium).catch(() => {});
  }
  const amount = useSharedValue(0),
    elapsed = useSharedValue(0),
    down = useSharedValue(false);
  const factor = DRINK_TYPES[drink],
    limit = Math.ceil(Math.max(0, goal - net) / factor);
  const frames = useFrameCallback(
    useCallback(
      ({
        timeSincePreviousFrame: dt,
      }: {
        timeSincePreviousFrame: number | null;
      }) => {
        'worklet';
        if (!down.value) return;
        const seconds = elapsed.get() + Math.min(dt ?? 0, 50) / 1000;
        elapsed.set(seconds);
        const value = Math.min(limit, pourMl(Math.max(0, seconds - 0.22)));
        if (Math.floor(value / 50) > Math.floor(amount.get() / 50))
          runOnJS(light)();
        amount.set(value);
      },
      [amount, elapsed, limit, down],
    ),
    false,
  );
  const active = useCallback((v: boolean) => frames.setActive(v), [frames]);
  useFocusEffect(
    useCallback(() => {
      let timer: ReturnType<typeof setInterval> | undefined;
      function pause() {
        clearInterval(timer);
        down.set(false);
        amount.set(0);
        active(false);
      }
      function update(isActive: boolean) {
        pause();
        if (isActive) {
          tick(new Date());
          timer = setInterval(() => tick(new Date()), 30000);
        }
      }
      update(AppState.currentState === 'active');
      const sub = AppState.addEventListener('change', (a) =>
        update(a === 'active'),
      );
      return () => {
        sub.remove();
        pause();
      };
    }, [down, amount, active]),
  );
  const gesture = Gesture.LongPress()
    .enabled(net < goal)
    .minDuration(0)
    .maxDistance(60)
    .onBegin(() => {
      elapsed.set(0);
      amount.set(0);
      down.set(true);
      runOnJS(active)(true);
    })
    .onFinalize((_, ok) => {
      if (ok && down.value)
        runOnJS(add)(elapsed.value < 0.25 ? ml : amount.value);
      down.set(false);
      amount.set(0);
      runOnJS(active)(false);
    });
  const press = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(down.value ? 0.95 : 1, springs.tactile) }],
  }));
  // iOS can cancel a zero-duration long press even on a normal tap.
  function stopPour() {
    down.set(false);
    amount.set(0);
    active(false);
  }
  const waterResponder = Platform.OS === 'ios' ? {
    onStartShouldSetResponder: () => net < goal,
    onResponderGrant: () => {
      elapsed.set(0);
      amount.set(0);
      down.set(true);
      active(true);
    },
    onResponderTerminate: stopPour,
    onResponderRelease: () => {
      const volume = down.get() ? (elapsed.get() < 0.25 ? ml : amount.get()) : 0;
      stopPour();
      if (volume) add(volume);
    },
  } : {};
  const waterButton = (
    <Animated.View
      {...waterResponder}
      accessible
      accessibilityRole="button"
      accessibilityLabel={
        'Log ' + ml + ' ml ' + DRINK_CATALOG[drink].label
      }
      onAccessibilityTap={() => add(ml)}
      style={[
        {
          ...row,
          flex: 1.7,
          backgroundColor: 'white',
          borderRadius: 32,
          height: 52,
          justifyContent: 'center',
          gap: 5,
        },
        press,
      ]}
    >
      <Icon
        color={DRINK_CATALOG[drink].color}
        name="drop"
        fill
        size={18}
      />
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{
          fontSize: Math.min(19, w * 0.048),
          color: matte.ink,
          fontWeight: '600',
          maxWidth: '82%',
        }}
      >
        {net >= goal
          ? 'Goal reached'
          : '+' + ml + ' ml ' + DRINK_CATALOG[drink].label}
      </Text>
    </Animated.View>
  );
  const count = useDerivedValue(() => rawMl + amount.value);
  const pct = useDerivedValue(() =>
    completion(count.value, net + amount.value * factor, goal),
  );
  const faceProgress = useDerivedValue(() =>
    Math.min(1, (net + amount.value * factor) / goal),
  );
  const progress = useDerivedValue(() =>
    withSpring(
      Math.min(1, (net + amount.value * factor) / goal),
      springs.gentle,
    ),
  );
  const pad = w * 0.064,
    top = Math.max(insets.top + 9, h < 580 ? 20 : h * 0.079),
    radius = Math.min(w * 0.504, (h - top - 180) * 0.43),
    cy = top + Math.min(82, h * 0.11) + radius;
  const warning =
    last &&
    last.id !== dismiss &&
    late(last, r.quietHoursStart, s.caffeineHours);
  const notice = rows.find((l) => l.id === undo);
  const status = net >= pace ? 'On track' : 'Behind';
  return (
    <View
      onLayout={(e) => layout(e.nativeEvent.layout)}
      style={{
        flex: 1,
        width: '100%',
        maxWidth: 560,
        alignSelf: 'center',
        backgroundColor: t.background,
      }}
    >
      {w > 0 && h > 300 && (
        <>
          <LiquidWaveCanvas
            width={w}
            height={h}
            gyro={s.gyroEnabled}
            paused={Platform.OS === 'web' && !!sheet}
            {...{ progress, faceProgress, event, celebrate: party }}
          />
          <View style={{ marginHorizontal: pad, marginTop: top }}>
            <Header title="TODAY">
              <Pressable
                onPress={() => open('Pace & boosts')}
                style={{
                  backgroundColor:
                    t.mode === 'light' ? '#EBECE8' : t.surfaceRaised,
                  borderRadius: 22,
                  paddingHorizontal: 14,
                  paddingVertical: 9,
                }}
              >
                <Text>
                  {s.getStreak()}d · {status}
                </Text>
              </Pressable>
            </Header>
          </View>
          <View
            pointerEvents="none"
            style={{ position: 'absolute', top: cy - radius }}
          >
            <MultiDrinkArc radius={radius} mix={mix} />
          </View>
          <View
            pointerEvents="none"
            style={{ position: 'absolute', top: cy - 27, left: pad }}
          >
            <LiveNumber
              value={pct}
              size={radius * 0.18}
              color={t.ink}
              suffix="%"
            />
            <Text style={{ fontSize: Math.min(14, radius * 0.092) }}>
              Completed
            </Text>
          </View>
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: top + Math.min(78, h * 0.106),
              right: pad,
              width: w * 0.46,
              alignItems: 'flex-end',
              gap: h < 580 ? 3 : 6,
            }}
          >
            <LiveNumber
              value={count}
              color={t.accent}
              size={Math.min(w * (goal >= 10000 ? 0.072 : 0.084), 34)}
              suffix=" ml"
            />
            <Text style={{ fontSize: w * 0.061 }}>
              Goal {goal.toLocaleString('en-US')} ml
            </Text>
            <Legend mix={mix} />
            <View
              style={{
                alignItems: 'flex-end',
                marginTop: h > 600 ? h * 0.027 : 0,
              }}
            >
              <Text style={{ fontWeight: '700', fontSize: h < 580 ? 15 : 19 }}>
                {avg}%
              </Text>
              <Text style={{ fontSize: h < 580 ? 11 : 13 }}>Daily Avg</Text>
            </View>
          </View>
          <View
            style={{
              position: 'absolute',
              left: pad,
              right: pad,
              bottom: h * 0.034,
              gap: h < 580 ? 6 : h * 0.026,
            }}
          >
            {(notice || warning) && (
              <Animated.View
                key={notice?.id ?? 'caffeine'}
                entering={FadeInUp.duration(210)}
                exiting={FadeOut.duration(145)}
                style={{
                  alignSelf: h < 580 ? 'flex-start' : 'center',
                  maxWidth: h < 580 ? '55%' : '100%',
                  borderRadius: 24,
                  backgroundColor: t.surface,
                  padding: h < 580 ? 7 : 11,
                }}
              >
                <Pressable
                  onPress={() => {
                    if (notice) {
                      s.deleteLog(notice.id);
                      toast('');
                    } else if (last) hide(last.id);
                  }}
                >
                  <Text>
                    {notice
                      ? 'Added ' + notice.amountMl + ' ml · Undo'
                      : last
                        ? 'Late caffeine · ' +
                          Math.round(caffeine(last)) +
                          ' mg · May affect sleep ×'
                        : ''}
                  </Text>
                </Pressable>
              </Animated.View>
            )}
            <VolumeDialer
              key={steps.join(',')}
              steps={steps}
              initial={steps.indexOf(ml)}
              width={w - 2 * pad}
              onSelect={setMl}
            />
            <View style={{ ...row, gap: 16 }}>
              {Platform.OS === 'ios' ? waterButton : (
                <GestureDetector gesture={gesture}>{waterButton}</GestureDetector>
              )}
              <MotionPressable
                accessibilityRole="button"
                accessibilityLabel="Drink"
                onPress={() => {
                  openSound();
                  open('Drink');
                }}
                style={{
                  height: 52,
                  borderRadius: 32,
                  flex: 1,
                  backgroundColor: matte.slate,
                  flexDirection: 'row',
                  gap: 6,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon name="plus" color="white" size={19} />
                <Text
                  style={{ color: 'white', fontSize: 18, fontWeight: '600' }}
                >
                  Drink
                </Text>
              </MotionPressable>
            </View>
          </View>
        </>
      )}
      {sheet === 'Drink' || sheet === 'Custom' ? (
        <DrinkSheet
          key={sheet}
          custom={sheet === 'Custom'}
          atGoal={net >= goal}
          close={closeSheet}
          log={add}
        />
      ) : (
        !!sheet && (
          <Sheet title={sheet} close={closeSheet}>
            <Text>
              {rawMl} ml consumed · {net} ml net ·{' '}
              {net < pace ? pace - net + ' ml behind' : status}
            </Text>
            <Boosts />
          </Sheet>
        )
      )}
    </View>
  );
}
