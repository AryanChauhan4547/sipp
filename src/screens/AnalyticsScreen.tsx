import {
  SoundPressable as Pressable,
  useSelectionSound,
} from '../components/SoundPressable';
import { DrinkIcon } from '../components/CatalogIcons';
import { highlight, nutrition, displayAmount } from '../store/nutrition';
import { useSippTheme } from '../theme/colors';
import { send } from '../services/export';
import { useRef, useMemo, useState, useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  useDerivedValue,
  withDelay,
  LinearTransition,
  FadeOut,
} from 'react-native-reanimated';
import { GlassCard } from '../components/GlassCard';

import { useHydrationStore } from '../store/hydrationStore';
import {
  aggregateHistory,
  getLocalDateKey,
  type HydrationLog,
} from '../store/hydrationMath';

import { Header, row, Text, Icon, Legend, Sheet } from '../components/Matte';
import {
  Canvas,
  Group,
  Rect,
  DashPathEffect,
  Line,
  vec,
} from '@shopify/react-native-skia';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RollingOdometer } from '../components/RollingOdometer';
import { DRINK_CATALOG, matte } from '../theme/tokens';
import { completion, getDrinkBreakdowns, type Mix } from '../store/summary';
import { springs } from '../motion/springs';

function LogRow({
  log,
  onDelete,
}: {
  log: HydrationLog;
  onDelete: () => void;
}) {
  const theme = useSippTheme();
  const drink = DRINK_CATALOG[log.drinkType],
    n = nutrition(log.drinkType, log.amountMl);
  const warn = n.sugarG > 30 || n.caffeineMg > 300;
  const x = useSharedValue(0);
  const gesture = Gesture.Pan()
    .activeOffsetX([-15, 15])
    .onUpdate((event) => {
      x.value = Math.max(-135, Math.min(0, event.translationX));
    })
    .onEnd(() => {
      if (x.value < -76) {
        x.value = withTiming(-420, { duration: 180 });
        runOnJS(onDelete)();
      } else x.value = withSpring(0, springs.snappy);
    });
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
  }));
  return (
    <View style={styles.logClip}>
      <View style={styles.deleteUnderlay}>
        <Text style={styles.deleteText}>Delete</Text>
      </View>
      <GestureDetector gesture={gesture}>
        <Animated.View
          style={[
            styles.logRow,
            { backgroundColor: theme.surface, borderColor: theme.line },
            animatedStyle,
          ]}
        >
          <DrinkIcon type={log.drinkType} size={32} />
          <View style={styles.logInfo}>
            <Text style={{ fontSize: 16, fontWeight: '700' }}>
              {drink.label}
            </Text>
            <Text
              style={{
                fontSize: 12,
                color: theme.inkMuted,
                fontVariant: ['tabular-nums'],
              }}
            >
              {new Date(log.loggedAt).toLocaleTimeString([], {
                hour: 'numeric',
                minute: '2-digit',
              })}
            </Text>
            <Text
              style={[
                styles.metric,
                {
                  backgroundColor: warn ? matte.action[0] : drink.badge,
                  color: warn ? matte.action[1] : matte.slate,
                },
              ]}
            >
              {highlight(log.drinkType, log.amountMl)}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 5 }}>
            <Text
              style={{
                fontWeight: '700',
                fontSize: 16,
                fontVariant: ['tabular-nums'],
              }}
            >
              {log.amountMl.toLocaleString()} ml
            </Text>
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}
function Bar({
  mix,
  x,
  w,
  scale,
  index,
}: {
  mix: Mix;
  x: number;
  w: number;
  scale: number;
  index: number;
}) {
  const grow = useSharedValue(0);
  useEffect(() => {
    grow.value = withDelay(index * 24, withSpring(1, springs.snappy));
  }, [grow, index]);
  const transform = useDerivedValue(() => [
    { translateY: 162 },
    { scaleY: Math.min(1, grow.value) },
    { translateY: -162 },
  ]);
  const total = mix.reduce((v, m) => v + m.net, 0) * scale;
  return (
    <Group
      transform={transform}
      clip={{
        rect: { x, y: 162 - total, width: w, height: total },
        rx: 4,
        ry: 4,
      }}
    >
      {mix.map((m, i) => (
        <Rect
          key={m.type}
          x={x}
          width={w}
          y={162 - scale * mix.slice(0, i + 1).reduce((n, r) => n + r.net, 0)}
          height={m.net * scale}
          color={DRINK_CATALOG[m.type].color}
        />
      ))}
    </Group>
  );
}
function bestStreak(
  logs: HydrationLog[],
  goals: Record<string, number>,
  base: number,
) {
  const days = new Map<string, number>();
  for (const l of logs) {
    const k = getLocalDateKey(new Date(l.loggedAt));
    days.set(k, (days.get(k) ?? 0) + l.hydrationMl);
  }
  let best = 0,
    last = 0,
    run = 0;
  for (const [day, n] of [...days].sort()) {
    if (n < (goals[day] ?? base)) continue;
    const d = Date.parse(day);
    run = d - last === 86400000 ? run + 1 : 1;
    best = Math.max(best, run);
    last = d;
  }
  return best;
}
export function AnalyticsScreen() {
  const state = useHydrationStore(),
    { logs, dayKey, dailyGoalMl: goal } = state,
    theme = useSippTheme(),
    top = useSafeAreaInsets().top;
  const [period, periodTo] = useState<7 | 30>(7),
    [selected, select] = useState(''),
    [width, measure] = useState(280),
    [show, setShow] = useState(false),
    [error, E] = useState(false);
  const card = useRef<React.ElementRef<typeof View>>(null),
    streak = state.getStreak();
  const history = useMemo(
    () =>
      aggregateHistory(logs, goal, new Date(dayKey + 'T12:00:00'), period * 2),
    [logs, goal, dayKey, period],
  );
  const days = history.slice(-period),
    date = days.some((d) => d.date === selected) ? selected : dayKey;
  const mixes = useMemo(
    () =>
      getDrinkBreakdowns(
        logs,
        history.slice(-period).map((d) => d.date),
      ),
    [history, period, logs],
  );
  const best = useMemo(
    () => bestStreak(logs, state.goals, state.baseGoal),
    [logs, state.goals, state.baseGoal],
  );
  const totals = mixes[days.findIndex((d) => d.date === date)];
  const { rows, mix, rawMl, effectiveMl } = totals;
  const metrics = [
    {
      label: 'Caffeine',
      value: totals.caffeineMg,
      unit: 'mg',
      warn: totals.highCaffeine,
    },
    {
      label: 'Added sugar',
      value: totals.sugarG,
      unit: 'g',
      warn: totals.highSugar,
    },
    { label: 'Protein', value: totals.proteinG, unit: 'g', warn: false },
    { label: 'Sodium', value: totals.sodiumMg, unit: 'mg', warn: false },
  ];
  const target = state.goals[date] ?? (date === dayKey ? goal : state.baseGoal);
  const avg = Math.round(days.reduce((n, d) => n + d.intakeMl, 0) / period),
    before =
      history.slice(0, period).reduce((n, d) => n + d.intakeMl, 0) / period;
  const delta = before ? Math.round((avg / before - 1) * 100) : null;
  const cell = width / period,
    scale = 142 / Math.max(goal, ...days.map((d) => d.intakeMl)),
    hits = days.filter(
      (d) => d.intakeMl >= (state.goals[d.date] ?? state.baseGoal),
    ).length;
  const feedback = useSelectionSound();
  const chooseDate = (key: string) => {
    select(key);
    feedback();
  };
  const cursor = useSharedValue(-1);
  const highlight = useDerivedValue(() => cursor.value * cell);
  const gesture = Gesture.Pan()
    .minDistance(0)
    .onBegin((e) => {
      cursor.value = Math.min(period - 1, Math.max(0, Math.floor(e.x / cell)));
    })
    .onUpdate((e) => {
      cursor.value = Math.min(period - 1, Math.max(0, Math.floor(e.x / cell)));
    })
    .onFinalize((_, success) => {
      if (success && cursor.value >= 0)
        runOnJS(chooseDate)(days[cursor.value].date);
      cursor.value = -1;
    });
  const thumb = useAnimatedStyle(() => ({
    transform: [
      { translateX: withSpring(period === 7 ? 0 : 45, springs.snappy) },
    ],
  }));
  const label = { fontSize: 13, fontWeight: '600' } as const;
  return (
    <ScrollView
      style={{ marginTop: top, backgroundColor: theme.background }}
      contentContainerStyle={{
        paddingHorizontal: 24,
        paddingTop: Math.max(55 - top, 10),
        paddingBottom: 36,
        gap: 14,
        width: '100%',
        maxWidth: 610,
        alignSelf: 'center',
      }}
    >
      <Header title="INSIGHTS">
        <View style={{ ...row, gap: 10 }}>
          <View
            style={{
              ...row,
              backgroundColor: theme.surfaceRaised,
              borderRadius: 22,
              padding: 3,
            }}
          >
            <Animated.View
              style={[
                {
                  position: 'absolute',
                  left: 3,
                  width: 45,
                  height: 30,
                  borderRadius: 22,
                  backgroundColor: '#4A8BAE',
                },
                thumb,
              ]}
            />
            {([7, 30] as const).map((n) => (
              <Pressable
                key={n}
                style={{ width: 45, height: 30, justifyContent: 'center' }}
                onPress={() => {
                  periodTo(n);
                  select('');
                }}
              >
                <Text
                  style={{
                    ...label,
                    color: n === period ? 'white' : theme.inkMuted,
                    textAlign: 'center',
                  }}
                >
                  {n}D
                </Text>
              </Pressable>
            ))}
          </View>
          <Pressable
            accessibilityLabel="Share recap"
            onPress={() => {
              E(false);
              if (card.current) void send(card.current).catch(() => E(true));
            }}
            style={{
              padding: 8,
              borderWidth: 1,
              borderColor: theme.line,
              borderRadius: 24,
            }}
          >
            <Icon name="share" size={18} color={theme.ink} />
          </Pressable>
        </View>
      </Header>
      {error && <Text>Could not share this recap.</Text>}
      <GlassCard>
        <View style={row}>
          <Text style={label}>{period === 7 ? 'WEEKLY' : '30-DAY'} RHYTHM</Text>
          <Text style={{ ...label, color: theme.accent }}>
            {hits}/{period} goals hit
          </Text>
        </View>
        <GestureDetector gesture={gesture}>
          <View
            collapsable={false}
            onLayout={(e) => measure(e.nativeEvent.layout.width)}
          >
            <Canvas
              style={{
                height: 164,
                marginTop: 8,
                borderBottomWidth: 1,
                borderColor: theme.line,
              }}
            >
              <Rect
                x={highlight}
                y={0}
                height={162}
                width={cell}
                color={theme.accentSoft}
              />
              <Line
                p1={vec(0, 162 - goal * scale)}
                p2={vec(width, 162 - goal * scale)}
                color={theme.inkFaint}
                strokeWidth={1}
              >
                <DashPathEffect intervals={[3, 3]} />
              </Line>
              {days.map((d, i) => (
                <Bar
                  key={period + d.date}
                  mix={mixes[i].mix}
                  x={cell * (i + 0.22)}
                  w={cell * 0.56}
                  index={i}
                  scale={scale}
                />
              ))}
            </Canvas>
            <Text
              style={{
                position: 'absolute',
                backgroundColor: theme.surface,
                paddingLeft: 6,
                right: 0,
                top: Math.max(0, 148 - goal * scale),
                fontSize: 12,
                color: theme.inkMuted,
              }}
            >
              {goal.toLocaleString('en-US')} ml Goal
            </Text>
            <View style={{ ...row, marginBottom: 14 }}>
              {days.map((d, i) => (
                <Text
                  key={d.date}
                  style={{
                    width: cell,
                    textAlign: 'center',
                    fontSize: 13,
                    color: d.date === date ? theme.accent : theme.inkMuted,
                  }}
                >
                  {period === 7
                    ? 'SMTWTFS'[new Date(d.date + 'T12:00:00').getDay()]
                    : i % 5 === 0
                      ? Number(d.date.slice(-2))
                      : ''}
                </Text>
              ))}
            </View>
            {days.map((d, i) => (
              <Tooltip
                key={d.date}
                {...{ i, cursor, cell, width }}
                text={d.date.slice(5) + ' · ' + d.intakeMl + ' ml'}
              />
            ))}
          </View>
        </GestureDetector>
        <Legend
          chart
          mix={mix.map((m, i) => ({
            ...m,
            ml: mixes.some((d) => d.mix[i].ml) ? 1 : 0,
          }))}
        />
      </GlassCard>
      <View style={{ ...row, gap: 10 }}>
        <GlassCard style={{ flex: 1 }}>
          <Icon name="fire" color={theme.accent} fill />
          <Text style={{ marginTop: 6, fontSize: 22, fontWeight: '700' }}>
            {streak} DAYS
          </Text>
          <Text style={{ color: theme.inkMuted, fontSize: 12 }}>
            STREAK · Best {best}d
          </Text>
        </GlassCard>
        <GlassCard style={{ flex: 1 }}>
          <View style={{ height: 28 }} />
          <RollingOdometer value={avg} fontSize={21} suffix=" ml" />
          <Text style={{ color: theme.inkMuted, fontSize: 12 }}>
            DAILY AVG{' '}
            {delta !== null ? '· ' + (delta > 0 ? '+' : '') + delta + '%' : ''}
          </Text>
        </GlassCard>
      </View>
      <View
        ref={card}
        collapsable={false}
        style={{
          backgroundColor: theme.surface,
          borderRadius: 18,
          borderColor: theme.line,
          borderWidth: 1,
          padding: 14,
          gap: 8,
        }}
      >
        <View style={row}>
          <Text style={label}>{date === dayKey ? 'TODAY’S MIX' : date}</Text>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontSize: 18, fontWeight: '700' }}>
              {rawMl.toLocaleString('en-US')} ml
            </Text>
            <Text style={{ color: theme.inkMuted, fontSize: 12 }}>
              {completion(rawMl, effectiveMl, target)}% of goal
            </Text>
          </View>
        </View>
        <View
          style={{
            flexDirection: 'row',
            height: 9,
            borderRadius: 5,
            overflow: 'hidden',
            gap: 2,
            backgroundColor: theme.surface,
          }}
        >
          {mix
            .filter((m) => m.ml)
            .map((m) => (
              <View
                key={m.type}
                style={{
                  backgroundColor: DRINK_CATALOG[m.type].color,
                  flex: m.ml,
                }}
              />
            ))}
        </View>
        {!rows.length && <Text>No drinks logged on this date.</Text>}
        {mix
          .filter((m) => m.ml)
          .map((m) => (
            <View key={m.type} style={row}>
              <Text>
                <Text style={{ color: DRINK_CATALOG[m.type].color }}>● </Text>
                {DRINK_CATALOG[m.type].label} · {m.ml.toLocaleString('en-US')}{' '}
                ml
              </Text>
              <Text
                style={{
                  backgroundColor: DRINK_CATALOG[m.type].badge,
                  color: matte.slate,
                  borderRadius: 14,
                  overflow: 'hidden',
                  paddingHorizontal: 9,
                  paddingVertical: 3,
                  fontSize: 12,
                }}
              >
                {m.percent}%
              </Text>
            </View>
          ))}
        <View
          style={{
            ...row,
            flexWrap: 'wrap',
            gap: 6,
            borderTopWidth: 1,
            borderColor: theme.line,
            paddingTop: 10,
          }}
        >
          <Text style={{ fontSize: 13, fontWeight: '500' }}>
            Total {effectiveMl.toLocaleString('en-US')} ml
          </Text>
          {metrics
            .filter((m) => m.value > 0)
            .map((m) => (
              <Text
                key={m.label}
                style={[
                  styles.metric,
                  {
                    backgroundColor: m.warn
                      ? matte.action[0]
                      : theme.surfaceRaised,
                    color: m.warn ? matte.action[1] : theme.ink,
                  },
                ]}
              >
                {m.label} ~{displayAmount(m.value)} {m.unit}
              </Text>
            ))}
          <Pressable
            style={{ marginLeft: 'auto', paddingVertical: 6 }}
            hitSlop={6}
            onPress={() => setShow(true)}
          >
            <Text style={{ fontSize: 13 }}>Logs ({rows.length}) ›</Text>
          </Pressable>
        </View>
      </View>
      {show && (
        <Sheet
          title={
            date === dayKey
              ? 'Today’s logs'
              : new Date(date + 'T12:00:00').toLocaleDateString('en-US', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                })
          }
          close={() => setShow(false)}
        >
          <View
            style={{
              flexDirection: 'row',
              backgroundColor: theme.accentSoft,
              padding: 14,
              borderRadius: 16,
              gap: 10,
            }}
          >
            {[
              ['Consumed', rawMl],
              ['Fluid intake', effectiveMl],
            ].map(([label, value]) => (
              <View key={label} style={{ flex: 1, gap: 4 }}>
                <Text style={{ color: theme.inkMuted, fontSize: 12 }}>
                  {label}
                </Text>
                <Text style={{ fontSize: 18, fontWeight: '700' }}>
                  {value.toLocaleString()} ml
                </Text>
              </View>
            ))}
          </View>
          {!rows.length && <Text>No drinks logged on this date.</Text>}
          {!!rows.length && (
            <View
              style={{
                borderColor: theme.line,
                borderWidth: 1,
                borderRadius: 15,
                overflow: 'hidden',
              }}
            >
              {rows
                .slice()
                .sort((a, b) => Date.parse(b.loggedAt) - Date.parse(a.loggedAt))
                .map((l) => (
                  <Animated.View
                    key={l.id}
                    layout={LinearTransition.duration(190)}
                    exiting={FadeOut}
                  >
                    <LogRow
                      log={l}
                      onDelete={() => {
                        state.deleteLog(l.id);
                        feedback();
                      }}
                    />
                  </Animated.View>
                ))}
            </View>
          )}
          <Text style={{ color: theme.inkMuted, fontSize: 13 }}>
            {rows.length > 0 &&
              rows.length +
                ' ' +
                (rows.length === 1 ? 'entry' : 'entries') +
                ' · Swipe left to delete'}
          </Text>
        </Sheet>
      )}
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  logClip: { overflow: 'hidden' },
  deleteUnderlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#D85252',
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingRight: 18,
  },
  deleteText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  logInfo: { flex: 1, marginLeft: 12, gap: 5 },
  metric: {
    fontSize: 12,
    borderRadius: 13,
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
});

function Tooltip({
  i,
  cursor,
  cell,
  width,
  text,
}: {
  i: number;
  cursor: import('react-native-reanimated').SharedValue<number>;
  cell: number;
  width: number;
  text: string;
}) {
  const style = useAnimatedStyle(() => ({
    opacity: cursor.value === i ? 1 : 0,
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        style,
        {
          position: 'absolute',
          top: 5,
          left: Math.max(0, Math.min(width - 126, cell * (i + 0.5) - 63)),
          backgroundColor: matte.slate,
          padding: 6,
          borderRadius: 10,
        },
      ]}
    >
      <Text style={{ color: 'white', fontSize: 12 }}>{text}</Text>
    </Animated.View>
  );
}
