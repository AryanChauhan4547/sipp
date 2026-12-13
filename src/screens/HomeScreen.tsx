import { Chip, Vessels } from '../components/Controls';
import { useAudioPlayer } from 'expo-audio';
import {
  AppState,
  useWindowDimensions,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { getExpectedPaceMl, caffeine, late, breakdown } from '../store/smart';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import {
  DRINK_TYPES,
  getLocalDateKey,
  type DrinkType,
} from '../store/hydrationMath';
import { useHydrationStore } from '../store/hydrationStore';
import { DRINK_GRADIENTS, useSippTheme } from '../theme/colors';
import { LiquidHeroCanvas } from '../components/LiquidHeroCanvas';
import { RollingOdometer } from '../components/RollingOdometer';

const DRINKS = Object.keys(DRINK_TYPES) as DrinkType[];

export function HomeScreen() {
  const theme = useSippTheme();
  const intake = useHydrationStore((state) => state.getTodayIntake());
  const dayKey = useHydrationStore((state) => state.dayKey);
  const goal = useHydrationStore((state) => state.dailyGoalMl);
  const streak = useHydrationStore((state) => state.getStreak());
  const earnedMilestones = useHydrationStore((state) => state.earnedMilestones);
  const addDrink = useHydrationStore((state) => state.addDrink);
  const reminders = useHydrationStore((state) => state.reminders);
  const [drink, setDrink] = useState<DrinkType>('Water');
  const [customVisible, setCustomVisible] = useState(false);
  const [bubbleKey, setBubbleKey] = useState(0);
  const [celebrationKey, setCelebrationKey] = useState(0);
  const [newReward, setNewReward] = useState<number | null>(null);
  const previousIntake = useRef(intake);
  const announcedMilestone = useRef(earnedMilestones.at(-1) ?? 0);
  const latestMilestone = earnedMilestones.at(-1) ?? 0;
  const state = useHydrationStore();
  const player = useAudioPlayer(require('../../assets/drop.wav'));
  const [now, time] = useState(new Date());
  const [pour, P] = useState(0),
    [undo, U] = useState(''),
    [dismiss, D] = useState('');
  const timer = useRef<ReturnType<typeof setInterval> | null>(null),
    amount = useRef(0);
  const shown = Math.min(goal, intake + pour);
  const percentage = Math.floor((shown * 100) / goal);
  const pace = getExpectedPaceMl(
    now,
    reminders.quietHoursEnd,
    reminders.quietHoursStart,
    goal,
  );
  const compact = useWindowDimensions().height < 760;
  useEffect(() => {
    const tick = setInterval(() => time(new Date()), 30000);
    const sub = AppState.addEventListener('change', (a) => {
      if (a !== 'active') {
        if (timer.current) clearInterval(timer.current);
        timer.current = null;
        P(0);
      }
    });
    return () => {
      clearInterval(tick);
      sub.remove();
      if (timer.current) clearInterval(timer.current);
    };
  }, []);
  useEffect(() => {
    if (!undo) return;
    const timeout = setTimeout(() => U(''), 3500);
    return () => clearTimeout(timeout);
  }, [undo]);
  function start() {
    if (timer.current || intake >= goal) return;
    amount.current = 0;
    const started = performance.now();
    let pulses = 0;
    timer.current = setInterval(() => {
      const elapsed = (performance.now() - started) / 1000;
      const ramp = Math.min(1, Math.max(0, elapsed - 0.3));
      // Integral of a smoothstep speed curve from 80 to 300 ml/s.
      const ml =
        80 * elapsed +
        220 * (ramp ** 3 - 0.5 * ramp ** 4 + Math.max(0, elapsed - 1.3));
      const next = Math.min(goal - intake, Math.floor(ml));
      if (next === amount.current) return;
      amount.current = next;
      P(next);
      if (state.hapticsEnabled && Math.floor(next / 50) > pulses) {
        pulses = Math.floor(next / 50);
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
          () => {},
        );
      }
    }, 50);
  }
  function end() {
    if (!timer.current) return;
    clearInterval(timer.current);
    timer.current = null;
    P(0);
    if (amount.current) add(amount.current, 'Water');
  }
  const colors: [string, string, string] =
    theme.mode === 'dark'
      ? [
          DRINK_GRADIENTS[drink][0],
          drink === 'Water' ? '#007dc9' : DRINK_GRADIENTS[drink][1],
          '#002459',
        ]
      : DRINK_GRADIENTS[drink];

  useEffect(() => {
    if (intake > previousIntake.current) setBubbleKey((key) => key + 1);
    if (previousIntake.current < goal && intake >= goal) {
      setCelebrationKey((key) => key + 1);
      if (state.hapticsEnabled)
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        ).catch(() => {});
    }
    previousIntake.current = intake;
  }, [goal, intake, state.hapticsEnabled]);

  useEffect(() => {
    if (latestMilestone <= announcedMilestone.current) return undefined;
    announcedMilestone.current = latestMilestone;
    setNewReward(latestMilestone);
    const timeout = setTimeout(() => setNewReward(null), 7000);
    return () => clearTimeout(timeout);
  }, [latestMilestone]);

  function add(ml: number, type = drink) {
    if (state.hapticsEnabled)
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
        () => {},
      );
    if (state.soundEnabled)
      void player
        .seekTo(0)
        .then(() => player.play())
        .catch(() => {});
    setDrink(type);
    U(addDrink(type, ml));
  }
  const bottomLogs = useHydrationStore((state) => state.logs);
  const latest = useMemo(
    () =>
      bottomLogs
        .filter((log) => getLocalDateKey(new Date(log.loggedAt)) === dayKey)
        .reverse(),
    [bottomLogs, dayKey],
  );

  const warning = latest.find((l) =>
    late(l, reminders.quietHoursStart, state.caffeineHours),
  );
  const added = latest.find((l) => l.id === undo);
  return (
    <View style={[styles.page, { backgroundColor: theme.background }]}>
      <LiquidHeroCanvas
        progress={shown / goal}
        colors={colors}
        bubbleKey={bubbleKey}
        celebrationKey={celebrationKey}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: ((pace / goal) * 100 + '%') as `${number}%`,
          borderTopWidth: 2,
          borderStyle: 'dotted',
          borderColor: theme.ink,
          opacity: 0.36,
        }}
      />
      <View style={styles.top}>
        <View>
          <Text
            style={[
              styles.eyebrow,
              { color: theme.mode === 'dark' ? '#C4E3DC' : '#58736E' },
            ]}
          >
            TODAY ·{' '}
            {new Date()
              .toLocaleDateString(undefined, {
                weekday: 'long',
                month: 'short',
                day: 'numeric',
              })
              .toUpperCase()}
          </Text>
          <Text style={[styles.greeting, { color: theme.ink }]}>
            Stay in your flow.
          </Text>
        </View>
        <View
          style={[
            styles.streakPill,
            { borderColor: theme.glassBorder, backgroundColor: theme.glass },
          ]}
        >
          <Text style={styles.streakEmoji}>✦</Text>
          <Text style={[styles.streakText, { color: theme.ink }]}>
            {streak} day streak
          </Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center' }}>
        <Chip
          active={state.workoutBoost}
          label={state.workoutBoost ? 'Workout ✓' : 'Workout +500'}
          action={() => state.boost('workoutBoost')}
        />
        <Chip
          active={state.heatBoost}
          label={state.heatBoost ? 'Heat ✓' : 'Heat +400'}
          action={() => state.boost('heatBoost')}
        />
      </View>
      <View
        style={[
          styles.heroMetric,
          {
            backgroundColor: theme.glass,
            borderRadius: 30,
            padding: compact ? 6 : 16,
            alignSelf: 'center',
          },
        ]}
      >
        <RollingOdometer
          value={shown}
          suffix=" ml"
          fontSize={compact ? 36 : 50}
          color={theme.mode === 'dark' ? '#F1FFFC' : '#123B37'}
        />
        <View style={styles.goalLine}>
          <Text
            style={{ color: theme.mode === 'dark' ? '#D3ECE6' : '#365E59' }}
          >
            of{' '}
          </Text>
          <RollingOdometer
            value={goal}
            suffix=" ml"
            fontSize={14}
            color={theme.mode === 'dark' ? '#D3ECE6' : '#365E59'}
          />
          <Text
            style={{ color: theme.mode === 'dark' ? '#D3ECE6' : '#365E59' }}
          >
            {' '}
            daily goal
          </Text>
        </View>
        <View
          style={[
            styles.percentPill,
            { backgroundColor: theme.glass, borderColor: theme.glassBorder },
          ]}
        >
          <RollingOdometer
            value={percentage}
            suffix="%"
            fontSize={22}
            color={theme.ink}
          />
          <Text style={[styles.percentCaption, { color: theme.inkMuted }]}>
            {percentage >= 100 ? 'goal reached' : 'of your goal'}
          </Text>
        </View>
      </View>

      <View style={styles.dock}>
        {newReward !== null ? (
          <View
            style={[
              styles.rewardToast,
              { backgroundColor: theme.surface, borderColor: theme.accent },
            ]}
          >
            <Text style={styles.rewardGlyph}>🎁</Text>
            <View style={styles.rewardCopy}>
              <Text style={[styles.rewardTitle, { color: theme.ink }]}>
                {newReward}-day gift unlocked
              </Text>
              <Text style={[styles.rewardSubtitle, { color: theme.inkMuted }]}>
                Your Sipp streak badge is ready.
              </Text>
            </View>
            <Pressable
              onPress={() => setNewReward(null)}
              accessibilityRole="button"
              accessibilityLabel="Dismiss streak reward"
            >
              <Text style={[styles.rewardDismiss, { color: theme.inkMuted }]}>
                ✕
              </Text>
            </Pressable>
          </View>
        ) : null}
        {added ? (
          <Chip
            active
            label={'Added ' + added.amountMl + ' ml · Undo'}
            action={() => {
              state.deleteLog(undo);
              U('');
            }}
          />
        ) : warning && warning.id !== dismiss ? (
          <Chip
            label={
              'Late caffeine: ' +
              Math.round(caffeine(warning)) +
              ' mg • may affect sleep  ×'
            }
            action={() => D(warning.id)}
          />
        ) : null}
        <View
          style={[
            styles.recentStatus,
            { backgroundColor: theme.glass, borderColor: theme.glassBorder },
          ]}
        >
          <Text style={{ fontSize: 12, color: theme.ink }}>
            {pace > shown ? pace - shown + ' ml behind pace' : 'On track'} ·{' '}
            {latest.reduce((n, l) => n + l.amountMl, 0)} ml consumed
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Hold to pour water"
            disabled={intake >= goal}
            onPressIn={start}
            onPressOut={end}
            style={{
              flex: 1,
              backgroundColor: theme.ink,
              borderRadius: 22,
              justifyContent: 'center',
              minHeight: 48,
            }}
          >
            <Text
              style={{
                color: theme.background,
                fontWeight: '700',
                textAlign: 'center',
              }}
            >
              {intake >= goal
                ? 'Goal reached ✓'
                : pour
                  ? 'Water  +' + pour + ' ml'
                  : 'Hold to pour water'}
            </Text>
          </Pressable>
          <Chip label="+ Custom" action={() => setCustomVisible(true)} />
        </View>
        <Vessels add={(ml) => add(ml)} />
        <ScrollView
          style={{ flexGrow: 0 }}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.drinkRow}
        >
          {DRINKS.map((type) => {
            const selected = drink === type;
            return (
              <Pressable
                key={type}
                onPress={() => {
                  setDrink(type);
                  if (useHydrationStore.getState().hapticsEnabled)
                    void Haptics.selectionAsync().catch(() => {});
                }}
                style={[
                  styles.drinkChip,
                  {
                    borderColor: selected ? colors[0] : theme.glassBorder,
                    backgroundColor: selected ? `${colors[0]}25` : theme.glass,
                  },
                ]}
              >
                <View
                  style={[
                    styles.drinkDot,
                    { backgroundColor: DRINK_GRADIENTS[type][0] },
                  ]}
                />
                <Text style={[styles.drinkName, { color: theme.ink }]}>
                  {type}
                  {breakdown(latest).find((x) => x.type === type)?.ml
                    ? ' ' +
                      breakdown(latest).find((x) => x.type === type)?.ml +
                      ' ml'
                    : ''}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      <CustomAmountSheet
        visible={customVisible}
        onClose={() => setCustomVisible(false)}
        onAdd={(amount) => {
          add(amount);
          setCustomVisible(false);
        }}
      />
    </View>
  );
}

function CustomAmountSheet({
  visible,
  onClose,
  onAdd,
}: {
  visible: boolean;
  onClose: () => void;
  onAdd: (amount: number) => void;
}) {
  const theme = useSippTheme();
  const [amount, setAmount] = useState(350);
  const position = useSharedValue(350);
  const trackWidth = useSharedValue(252);
  const previousStep = useSharedValue(3);
  const tick = (step: number) => {
    if (step !== previousStep.value) {
      previousStep.value = step;
      if (useHydrationStore.getState().hapticsEnabled)
        void Haptics.selectionAsync().catch(() => {});
    }
  };
  const gesture = Gesture.Pan()
    .onChange((event) => {
      const next = Math.max(
        100,
        Math.min(
          1000,
          position.value + event.changeX * (900 / trackWidth.value),
        ),
      );
      position.value = next;
      const step = Math.round(next / 50);
      runOnJS(setAmount)(step * 50);
      runOnJS(tick)(step);
    })
    .onEnd(() => {
      const snapped = Math.round(position.value / 50) * 50;
      position.value = withSpring(snapped);
      runOnJS(setAmount)(snapped);
    });
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: ((position.value - 100) / 900) * trackWidth.value },
    ],
  }));
  const setSteppedAmount = (next: number) => {
    setAmount(next);
    position.value = withSpring(next);
  };

  return (
    <Modal
      transparent
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalRoot}>
        <Pressable style={styles.scrim} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.surface, borderColor: theme.line },
          ]}
        >
          <View
            style={[styles.sheetHandle, { backgroundColor: theme.inkFaint }]}
          />
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: theme.ink }]}>
              Make it yours
            </Text>
            <Pressable onPress={onClose}>
              <Text style={[styles.close, { color: theme.inkMuted }]}>✕</Text>
            </Pressable>
          </View>
          <Text style={[styles.sheetSubtitle, { color: theme.inkMuted }]}>
            Drag to choose your pour
          </Text>
          <View style={styles.amountCenter}>
            <Text style={[styles.amountValue, { color: theme.ink }]}>
              {amount}
            </Text>
            <Text style={[styles.amountUnit, { color: theme.inkMuted }]}>
              {' '}
              ml
            </Text>
          </View>
          <GestureDetector gesture={gesture}>
            <View
              onLayout={(event) => {
                trackWidth.value = event.nativeEvent.layout.width;
              }}
              style={[styles.sliderTrack, { backgroundColor: theme.line }]}
            >
              <View
                style={[
                  styles.sliderProgress,
                  {
                    width: `${((amount - 100) / 900) * 100}%`,
                    backgroundColor: theme.accent,
                  },
                ]}
              />
              <Animated.View
                style={[
                  styles.sliderThumb,
                  { backgroundColor: theme.surface, borderColor: theme.accent },
                  thumbStyle,
                ]}
              />
            </View>
          </GestureDetector>
          <View style={styles.sliderLabels}>
            <Text style={[styles.sliderLabel, { color: theme.inkMuted }]}>
              100 ml
            </Text>
            <Text style={[styles.sliderLabel, { color: theme.inkMuted }]}>
              1,000 ml
            </Text>
          </View>
          <View style={styles.sheetButtons}>
            <Pressable
              onPress={() => {
                setSteppedAmount(Math.max(100, amount - 50));
                if (useHydrationStore.getState().hapticsEnabled)
                  void Haptics.selectionAsync().catch(() => {});
              }}
              style={[
                styles.stepper,
                {
                  backgroundColor: theme.surfaceRaised,
                  borderColor: theme.line,
                },
              ]}
            >
              <Text style={[styles.stepperText, { color: theme.ink }]}>−</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setSteppedAmount(Math.min(1000, amount + 50));
                if (useHydrationStore.getState().hapticsEnabled)
                  void Haptics.selectionAsync().catch(() => {});
              }}
              style={[
                styles.stepper,
                {
                  backgroundColor: theme.surfaceRaised,
                  borderColor: theme.line,
                },
              ]}
            >
              <Text style={[styles.stepperText, { color: theme.ink }]}>＋</Text>
            </Pressable>
            <Pressable
              onPress={() => onAdd(amount)}
              style={[styles.addCustom, { backgroundColor: theme.accent }]}
            >
              <Text style={styles.addCustomText}>Log {amount} ml</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    paddingHorizontal: 22,
    paddingTop: 18,
    justifyContent: 'space-between',
  },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  eyebrow: {
    fontSize: 10,
    letterSpacing: 1.6,
    fontWeight: '700',
    marginBottom: 8,
  },
  greeting: { fontSize: 22, fontWeight: '700', letterSpacing: -0.5 },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
  },
  streakEmoji: { color: '#E9A94D', fontSize: 14 },
  streakText: { fontSize: 11, fontWeight: '600' },
  heroMetric: { alignItems: 'center', marginTop: 5 },
  goalLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
    letterSpacing: 0.2,
  },
  percentPill: {
    marginTop: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  percentCaption: { fontSize: 11, marginLeft: 2 },
  dock: { paddingBottom: 8, gap: 6 },
  recent: { fontSize: 11, textAlign: 'center', minHeight: 15 },
  recentStatus: {
    alignSelf: 'center',
    maxWidth: '100%',
    minHeight: 27,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderWidth: 1,
    borderRadius: 14,
    justifyContent: 'center',
  },
  rewardToast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 15,
    paddingVertical: 9,
    paddingHorizontal: 11,
  },
  rewardGlyph: { fontSize: 20 },
  rewardCopy: { flex: 1 },
  rewardTitle: { fontSize: 12, fontWeight: '700' },
  rewardSubtitle: { fontSize: 10, marginTop: 2 },
  rewardDismiss: { fontSize: 14, paddingHorizontal: 4 },
  quickRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  quickButton: {
    height: 58,
    borderRadius: 19,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  quickSecondary: {},
  quickPrimary: {},
  quickLabel: { fontWeight: '700', fontSize: 20, letterSpacing: -0.6 },
  quickUnit: { fontSize: 13, fontWeight: '500' },
  customButton: {
    width: 58,
    height: 58,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customPlus: { fontSize: 27, fontWeight: '300' },
  drinkRow: { gap: 7, alignItems: 'center', paddingRight: 8 },
  drinkChip: {
    height: 38,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  drinkDot: { width: 8, height: 8, borderRadius: 4 },
  drinkName: { fontSize: 11, fontWeight: '600' },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: '#0009' },
  sheet: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: 1,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 38,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 18,
    opacity: 0.55,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sheetTitle: { fontSize: 23, fontWeight: '700' },
  close: { fontSize: 19, padding: 6 },
  sheetSubtitle: { marginTop: 5, fontSize: 13 },
  amountCenter: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    marginTop: 28,
    marginBottom: 22,
  },
  amountValue: {
    fontSize: 54,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: -2,
  },
  amountUnit: { fontSize: 17 },
  sliderTrack: {
    height: 7,
    borderRadius: 4,
    justifyContent: 'center',
    marginHorizontal: 5,
  },
  sliderProgress: { height: 7, borderRadius: 4 },
  sliderThumb: {
    position: 'absolute',
    left: -12,
    width: 25,
    height: 25,
    borderRadius: 13,
    borderWidth: 3,
    elevation: 3,
  },
  sliderLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 13,
    marginHorizontal: 4,
  },
  sliderLabel: { fontSize: 11 },
  sheetButtons: { flexDirection: 'row', gap: 10, marginTop: 29 },
  stepper: {
    width: 52,
    height: 52,
    borderWidth: 1,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperText: { fontSize: 23 },
  addCustom: {
    flex: 1,
    borderRadius: 18,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addCustomText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
