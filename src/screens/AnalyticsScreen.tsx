import { Chip } from '../components/Controls';
import { breakdown, challenges, caffeine } from '../store/smart';
import { DRINK_GRADIENTS, useSippTheme } from '../theme/colors';
import { send } from '../services/export';
import { useRef, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { GlassCard } from '../components/GlassCard';
import { HydrationBarChart } from '../components/HydrationBarChart';
import { useHydrationStore } from '../store/hydrationStore';
import {
  aggregateHistory,
  getLocalDateKey,
  type HydrationLog,
} from '../store/hydrationMath';

function LogRow({
  log,
  onDelete,
}: {
  log: HydrationLog;
  onDelete: () => void;
}) {
  const theme = useSippTheme();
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
      } else x.value = withSpring(0, { damping: 18 });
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
          <View style={[styles.logIcon, { backgroundColor: theme.accentSoft }]}>
            <Text style={{ color: theme.accent, fontSize: 16 }}>◒</Text>
          </View>
          <View style={styles.logInfo}>
            <Text style={[styles.logTitle, { color: theme.ink }]}>
              {log.drinkType}
            </Text>
            <Text style={[styles.logTime, { color: theme.inkMuted }]}>
              {new Date(log.loggedAt).toLocaleTimeString([], {
                hour: 'numeric',
                minute: '2-digit',
              })}
            </Text>
          </View>
          <Text style={[styles.logAmount, { color: theme.ink }]}>
            {log.amountMl} ml
          </Text>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

export function AnalyticsScreen() {
  const theme = useSippTheme();
  const [period, setPeriod] = useState<7 | 30>(7);
  const goal = useHydrationStore((state) => state.dailyGoalMl);
  const logs = useHydrationStore((state) => state.logs);
  const dayKey = useHydrationStore((state) => state.dayKey);
  const earnedMilestones = useHydrationStore((state) => state.earnedMilestones);
  const today = useMemo(() => new Date(`${dayKey}T12:00:00`), [dayKey]);
  const deleteLog = useHydrationStore((state) => state.deleteLog);
  const streak = useHydrationStore((s) => s.getStreak());
  const history = useMemo(
    () => aggregateHistory(logs, goal, today, 30).slice(-period),
    [goal, logs, period, today],
  );
  const [chartWidth, setChartWidth] = useState(310);
  const avg = Math.round(
    history.reduce((sum, item) => sum + item.intakeMl, 0) /
      Math.max(1, history.length),
  );
  const peak = Math.max(goal, ...history.map((item) => item.intakeMl));
  const [selected, select] = useState('');
  const date = history.some((h) => h.date === selected) ? selected : dayKey;
  const todayLogs = logs
    .filter((l) => getLocalDateKey(new Date(l.loggedAt)) === date)
    .reverse();
  const totals = breakdown(todayLogs);
  const card = useRef<React.ElementRef<typeof View>>(null);
  const state = useHydrationStore();
  const [error, E] = useState(false);
  const total = totals.reduce((n, r) => n + r.ml, 0);
  const net = totals.reduce((n, r) => n + r.net, 0);
  const target = state.goals[date] ?? state.baseGoal;
  return (
    <ScrollView
      style={[styles.page, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={[styles.eyebrow, { color: theme.accent }]}>
          YOUR RHYTHM
        </Text>
        <Text style={[styles.title, { color: theme.ink }]}>Insights</Text>
      </View>
      <View style={styles.statRow}>
        <GlassCard style={styles.statCard}>
          <Text style={[styles.statIcon, { color: '#F1AA50' }]}>✦</Text>
          <Text style={[styles.statValue, { color: theme.ink }]}>{streak}</Text>
          <Text style={[styles.statLabel, { color: theme.inkMuted }]}>
            day streak
          </Text>
        </GlassCard>
        <GlassCard style={styles.statCard}>
          <Text style={[styles.statIcon, { color: theme.accent }]}>↗</Text>
          <Text style={[styles.statValue, { color: theme.ink }]}>
            {avg.toLocaleString()}
          </Text>
          <Text style={[styles.statLabel, { color: theme.inkMuted }]}>
            ml daily avg
          </Text>
        </GlassCard>
      </View>
      {[...earnedMilestones].reverse().map((milestone) => (
        <GlassCard key={milestone} style={styles.rewardCard}>
          <Text style={styles.rewardGlyph}>🎁</Text>
          <View style={styles.rewardCopy}>
            <Text style={[styles.rewardTitle, { color: theme.ink }]}>
              {milestone}-day gift unlocked
            </Text>
            <Text style={[styles.rewardSubtitle, { color: theme.inkMuted }]}>
              Your Sipp streak badge is yours.
            </Text>
          </View>
          <Text style={[styles.rewardStatus, { color: theme.accent }]}>
            UNLOCKED
          </Text>
        </GlassCard>
      ))}
      <GlassCard style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <View>
            <Text style={[styles.cardTitle, { color: theme.ink }]}>
              Hydration
            </Text>
            <Text style={[styles.cardSub, { color: theme.inkMuted }]}>
              Your daily intake
            </Text>
          </View>
          <View
            style={[styles.segment, { backgroundColor: theme.surfaceRaised }]}
          >
            {([7, 30] as const).map((value) => (
              <Pressable
                key={value}
                onPress={() => setPeriod(value)}
                style={[
                  styles.segmentButton,
                  period === value && { backgroundColor: theme.accent },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: period === value ? '#fff' : theme.inkMuted },
                  ]}
                >
                  {value}d
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View
          onLayout={(event) => setChartWidth(event.nativeEvent.layout.width)}
          style={styles.chartArea}
        >
          <View
            style={[
              styles.goalMarker,
              { top: 132 * (1 - goal / (peak * 1.1)) + 9 },
            ]}
          >
            <View style={[styles.goalRule, { borderColor: theme.inkFaint }]} />
            <Text style={[styles.goalText, { color: theme.inkMuted }]}>
              {goal / 1000}L goal
            </Text>
          </View>
          <HydrationBarChart
            history={history}
            maxValue={peak * 1.1}
            width={chartWidth}
            height={132}
            color={theme.accent}
            muted={theme.inkFaint}
          />
        </View>
        <View style={styles.chartLabels}>
          {history
            .filter(
              (_, index) =>
                period === 7 || index % 5 === 0 || index === history.length - 1,
            )
            .map((item) => (
              <Text
                key={item.date}
                style={[styles.chartLabel, { color: theme.inkMuted }]}
              >
                {new Date(`${item.date}T12:00:00`).toLocaleDateString(
                  undefined,
                  {
                    weekday: period === 7 ? 'short' : undefined,
                    day: period === 30 ? 'numeric' : undefined,
                  },
                )}
              </Text>
            ))}
        </View>
        <View style={[styles.chartLegend, { borderTopColor: theme.line }]}>
          <View style={styles.legendItem}>
            <View
              style={[styles.legendDot, { backgroundColor: theme.accent }]}
            />
            <Text style={[styles.legendText, { color: theme.inkMuted }]}>
              Intake
            </Text>
          </View>
          <View style={styles.legendItem}>
            <View
              style={[styles.legendDash, { borderColor: theme.inkFaint }]}
            />
            <Text style={[styles.legendText, { color: theme.inkMuted }]}>
              Daily goal
            </Text>
          </View>
          <Text style={[styles.average, { color: theme.ink }]}>
            Avg{' '}
            <Text style={{ color: theme.accent }}>
              {avg.toLocaleString()} ml
            </Text>
          </Text>
        </View>
      </GlassCard>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 6 }}
      >
        {history
          .slice()
          .reverse()
          .map((h) => (
            <Chip
              key={h.date}
              label={h.date === dayKey ? 'Today' : h.date.slice(5)}
              active={date === h.date}
              action={() => select(h.date)}
            />
          ))}
      </ScrollView>
      <View
        ref={card}
        collapsable={false}
        style={{
          backgroundColor: '#030b11',
          borderRadius: 24,
          padding: 22,
          gap: 12,
        }}
      >
        <Text style={{ color: '#71e2ff', fontWeight: '700', letterSpacing: 2 }}>
          SIPP / {date}
        </Text>
        <Text style={{ color: 'white', fontSize: 30, fontWeight: '700' }}>
          {net} ml net · {Math.min(100, Math.floor((net * 100) / target))}%
        </Text>
        <Text style={{ color: '#bcdae5' }}>
          {total} ml consumed ·{' '}
          {Math.round(todayLogs.reduce((n, l) => n + caffeine(l), 0))} mg
          caffeine
        </Text>
        <View
          style={{
            height: 9,
            backgroundColor: '#20313b',
            flexDirection: 'row',
            borderRadius: 6,
            overflow: 'hidden',
          }}
        >
          {totals
            .filter((x) => x.ml)
            .map((x) => (
              <View
                key={x.type}
                style={{
                  flex: x.ml,
                  backgroundColor: DRINK_GRADIENTS[x.type][0],
                }}
              />
            ))}
        </View>
        {totals
          .filter((x) => x.ml)
          .map((x) => (
            <Text key={x.type} style={{ color: DRINK_GRADIENTS[x.type][0] }}>
              ● {x.type} {x.ml} ml · {x.net} ml net
            </Text>
          ))}
        <Text style={{ color: '#bcdae5' }}>Current streak ✦ {streak} days</Text>
      </View>
      <Chip
        active
        label="Share recap"
        action={() => {
          E(false);
          if (card.current) void send(card.current).catch(() => E(true));
        }}
      />
      {error && (
        <Text style={{ color: theme.danger }}>Could not share this recap.</Text>
      )}
      <View style={styles.logHeading}>
        <Text style={[styles.cardTitle, { color: theme.ink }]}>
          {date === dayKey ? 'Today’s sips' : date}
        </Text>
        <Text style={[styles.cardSub, { color: theme.inkMuted }]}>
          {todayLogs.length} {todayLogs.length === 1 ? 'entry' : 'entries'} ·
          swipe to delete
        </Text>
      </View>
      {todayLogs.length ? (
        todayLogs.map((log) => (
          <LogRow key={log.id} log={log} onDelete={() => deleteLog(log.id)} />
        ))
      ) : (
        <GlassCard style={styles.emptyCard}>
          <Text style={[styles.emptyText, { color: theme.inkMuted }]}>
            No drinks logged on this date.
          </Text>
        </GlassCard>
      )}
      <Text style={[styles.cardTitle, { color: theme.ink }]}>Challenges</Text>
      {challenges(
        logs,
        streak,
        state.reminders.quietHoursStart,
        state.caffeineHours,
      ).map((c) => (
        <GlassCard key={c.name} style={{ padding: 18 }}>
          <Text style={{ color: theme.ink, fontWeight: '600' }}>
            {c.name} · {c.value}/{c.max} days
          </Text>
          <View
            style={{
              marginTop: 12,
              backgroundColor: theme.line,
              height: 6,
              borderRadius: 3,
            }}
          >
            <View
              style={{
                height: 6,
                borderRadius: 3,
                width: `${(100 * c.value) / c.max}%`,
                backgroundColor: theme.accent,
              }}
            />
          </View>
        </GlassCard>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { paddingHorizontal: 22, paddingTop: 22, paddingBottom: 36 },
  header: { marginBottom: 20 },
  eyebrow: {
    fontSize: 10,
    letterSpacing: 1.7,
    fontWeight: '700',
    marginBottom: 6,
  },
  title: { fontSize: 32, fontWeight: '700', letterSpacing: -1.1 },
  statRow: { flexDirection: 'row', gap: 12, marginBottom: 15 },
  statCard: { flex: 1 },
  statIcon: { fontSize: 16, marginBottom: 9 },
  statValue: { fontSize: 27, fontWeight: '700', fontVariant: ['tabular-nums'] },
  statLabel: { marginTop: 4, fontSize: 11 },
  rewardCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    marginBottom: 15,
  },
  rewardGlyph: { fontSize: 21 },
  rewardCopy: { flex: 1 },
  rewardTitle: { fontSize: 12, fontWeight: '700' },
  rewardSubtitle: { marginTop: 3, fontSize: 10 },
  rewardStatus: { fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  chartCard: { marginBottom: 25 },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: { fontSize: 17, fontWeight: '700' },
  cardSub: { fontSize: 11, marginTop: 3 },
  segment: { flexDirection: 'row', padding: 3, borderRadius: 13 },
  segmentButton: {
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: 10,
  },
  segmentText: { fontSize: 11, fontWeight: '700' },
  chartArea: { height: 150, marginTop: 22, justifyContent: 'flex-end' },
  goalMarker: {
    position: 'absolute',
    top: 16,
    right: 0,
    left: 0,
    zIndex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  goalRule: { flex: 1, borderTopWidth: 1, borderStyle: 'dashed' },
  goalText: { marginLeft: 6, fontSize: 9 },
  chartLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  chartLabel: { fontSize: 9, minWidth: 12, textAlign: 'center' },
  chartLegend: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 18,
    paddingTop: 13,
    gap: 15,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  legendDash: { width: 10, borderTopWidth: 1, borderStyle: 'dashed' },
  legendText: { fontSize: 10 },
  average: { marginLeft: 'auto', fontSize: 10, fontWeight: '600' },
  logHeading: {
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  logClip: { marginBottom: 8, overflow: 'hidden', borderRadius: 17 },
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
    borderWidth: 1,
    borderRadius: 17,
  },
  logIcon: {
    width: 37,
    height: 37,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    marginRight: 11,
  },
  logInfo: { flex: 1 },
  logTitle: { fontSize: 13, fontWeight: '600' },
  logTime: { fontSize: 10, marginTop: 3 },
  logAmount: { fontSize: 13, fontWeight: '700' },
  emptyCard: { paddingVertical: 4 },
  emptyText: { fontSize: 12, textAlign: 'center' },
});
