import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Canvas, RoundedRect } from '@shopify/react-native-skia';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { GlassCard } from '../components/GlassCard';
import { useHydrationStore } from '../store/hydrationStore';
import type { DailyHistory, HydrationLog } from '../store/hydrationMath';
import { useSippTheme } from '../theme/colors';

function ChartBar({ item, index, count, maxValue, goal, width, height, color, muted }: {
  item: DailyHistory; index: number; count: number; maxValue: number; goal: number; width: number; height: number; color: string; muted: string;
}) {
  const fraction = Math.min(1, item.intakeMl / maxValue);
  const barWidth = Math.max(4, (width - (count - 1) * 7) / count);
  const x = index * (barWidth + 7);
  const barHeight = Math.max(item.intakeMl > 0 ? 5 : 2, height * fraction);
  const top = height - barHeight;
  const animatedTop = useSharedValue(height);
  const animatedHeight = useSharedValue(0);
  const value = useMemo(() => ({ x, barWidth, top, barHeight, height }), [barHeight, barWidth, height, top, x]);
  useEffect(() => {
    animatedTop.value = withTiming(value.top, { duration: 540 });
    animatedHeight.value = withTiming(value.barHeight, { duration: 540 });
  }, [animatedHeight, animatedTop, value]);
  return <RoundedRect x={x} y={animatedTop} width={barWidth} height={animatedHeight} r={Math.min(5, barWidth / 2)} color={item.intakeMl === 0 ? `${muted}44` : item.goalMet ? '#54D6B5' : color} />;
}

function LogRow({ log, onDelete }: { log: HydrationLog; onDelete: () => void }) {
  const theme = useSippTheme();
  const x = useSharedValue(0);
  const gesture = Gesture.Pan().activeOffsetX([-15, 15]).onUpdate((event) => { x.value = Math.max(-135, Math.min(0, event.translationX)); }).onEnd(() => {
    if (x.value < -76) { x.value = withTiming(-420, { duration: 180 }); runOnJS(onDelete)(); }
    else x.value = withSpring(0, { damping: 18 });
  });
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return <View style={styles.logClip}>
    <View style={styles.deleteUnderlay}><Text style={styles.deleteText}>Delete</Text></View>
    <GestureDetector gesture={gesture}>
      <Animated.View style={[styles.logRow, { backgroundColor: theme.surface, borderColor: theme.line }, animatedStyle]}>
        <View style={[styles.logIcon, { backgroundColor: theme.accentSoft }]}><Text style={{ color: theme.accent, fontSize: 16 }}>◒</Text></View>
        <View style={styles.logInfo}><Text style={[styles.logTitle, { color: theme.ink }]}>{log.drinkType}</Text><Text style={[styles.logTime, { color: theme.inkMuted }]}>{new Date(log.loggedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</Text></View>
        <Text style={[styles.logAmount, { color: theme.ink }]}>{log.amountMl} ml</Text>
      </Animated.View>
    </GestureDetector>
  </View>;
}

export function AnalyticsScreen() {
  const theme = useSippTheme();
  const [period, setPeriod] = useState<7 | 30>(7);
  const goal = useHydrationStore((state) => state.dailyGoalMl);
  const logs = useHydrationStore((state) => state.logs);
  const deleteLog = useHydrationStore((state) => state.deleteLog);
  const streak = useHydrationStore((state) => state.getStreak());
  const history = useHydrationStore((state) => state.getHistory()).slice(-period);
  const [chartWidth, setChartWidth] = useState(310);
  const avg = Math.round(history.reduce((sum, item) => sum + item.intakeMl, 0) / Math.max(1, history.length));
  const peak = Math.max(goal, ...history.map((item) => item.intakeMl));
  const todayLogs = useMemo(() => logs.filter((log) => new Date(log.loggedAt).toDateString() === new Date().toDateString()).slice().reverse(), [logs]);

  return <ScrollView style={[styles.page, { backgroundColor: theme.background }]} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
    <View style={styles.header}><Text style={[styles.eyebrow, { color: theme.accent }]}>YOUR RHYTHM</Text><Text style={[styles.title, { color: theme.ink }]}>Insights</Text></View>
    <View style={styles.statRow}>
      <GlassCard style={styles.statCard}><Text style={[styles.statIcon, { color: '#F1AA50' }]}>✦</Text><Text style={[styles.statValue, { color: theme.ink }]}>{streak}</Text><Text style={[styles.statLabel, { color: theme.inkMuted }]}>day streak</Text></GlassCard>
      <GlassCard style={styles.statCard}><Text style={[styles.statIcon, { color: theme.accent }]}>↗</Text><Text style={[styles.statValue, { color: theme.ink }]}>{avg.toLocaleString()}</Text><Text style={[styles.statLabel, { color: theme.inkMuted }]}>ml daily avg</Text></GlassCard>
    </View>
    <GlassCard style={styles.chartCard}>
      <View style={styles.chartHeader}><View><Text style={[styles.cardTitle, { color: theme.ink }]}>Hydration</Text><Text style={[styles.cardSub, { color: theme.inkMuted }]}>Your daily intake</Text></View>
        <View style={[styles.segment, { backgroundColor: theme.surfaceRaised }]}>{([7, 30] as const).map((value) => <Pressable key={value} onPress={() => setPeriod(value)} style={[styles.segmentButton, period === value && { backgroundColor: theme.accent }]}><Text style={[styles.segmentText, { color: period === value ? '#fff' : theme.inkMuted }]}>{value}d</Text></Pressable>)}</View>
      </View>
      <View onLayout={(event) => setChartWidth(event.nativeEvent.layout.width)} style={styles.chartArea}>
        <View style={[styles.goalMarker, { top: 132 * (1 - goal / (peak * 1.1)) + 9 }]}><View style={[styles.goalRule, { borderColor: theme.inkFaint }]} /><Text style={[styles.goalText, { color: theme.inkMuted }]}>{goal / 1000}L goal</Text></View>
        <Canvas style={{ width: chartWidth, height: 150 }}>
          {history.map((item, index) => <ChartBar key={item.date} item={item} index={index} count={history.length} maxValue={peak * 1.1} goal={goal} width={chartWidth} height={132} color={theme.accent} muted={theme.inkFaint} />)}
        </Canvas>
      </View>
      <View style={styles.chartLabels}>{history.filter((_, index) => period === 7 || index % 5 === 0 || index === history.length - 1).map((item) => <Text key={item.date} style={[styles.chartLabel, { color: theme.inkMuted }]}>{new Date(`${item.date}T12:00:00`).toLocaleDateString(undefined, { weekday: period === 7 ? 'short' : undefined, day: period === 30 ? 'numeric' : undefined })}</Text>)}</View>
      <View style={[styles.chartLegend, { borderTopColor: theme.line }]}><View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: theme.accent }]} /><Text style={[styles.legendText, { color: theme.inkMuted }]}>Intake</Text></View><View style={styles.legendItem}><View style={[styles.legendDash, { borderColor: theme.inkFaint }]} /><Text style={[styles.legendText, { color: theme.inkMuted }]}>Daily goal</Text></View><Text style={[styles.average, { color: theme.ink }]}>Avg <Text style={{ color: theme.accent }}>{avg.toLocaleString()} ml</Text></Text></View>
    </GlassCard>
    <View style={styles.logHeading}><Text style={[styles.cardTitle, { color: theme.ink }]}>Today’s sips</Text><Text style={[styles.cardSub, { color: theme.inkMuted }]}>{todayLogs.length} {todayLogs.length === 1 ? 'entry' : 'entries'} · swipe to delete</Text></View>
    {todayLogs.length ? todayLogs.map((log) => <LogRow key={log.id} log={log} onDelete={() => deleteLog(log.id)} />) : <GlassCard style={styles.emptyCard}><Text style={[styles.emptyText, { color: theme.inkMuted }]}>Your first sip will show up here.</Text></GlassCard>}
  </ScrollView>;
}

const styles = StyleSheet.create({
  page: { flex: 1 }, content: { paddingHorizontal: 22, paddingTop: 22, paddingBottom: 36 }, header: { marginBottom: 20 }, eyebrow: { fontSize: 10, letterSpacing: 1.7, fontWeight: '700', marginBottom: 6 }, title: { fontSize: 32, fontWeight: '700', letterSpacing: -1.1 },
  statRow: { flexDirection: 'row', gap: 12, marginBottom: 15 }, statCard: { flex: 1 }, statIcon: { fontSize: 16, marginBottom: 9 }, statValue: { fontSize: 27, fontWeight: '700', fontVariant: ['tabular-nums'] }, statLabel: { marginTop: 4, fontSize: 11 },
  chartCard: { marginBottom: 25 }, chartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, cardTitle: { fontSize: 17, fontWeight: '700' }, cardSub: { fontSize: 11, marginTop: 3 },
  segment: { flexDirection: 'row', padding: 3, borderRadius: 13 }, segmentButton: { paddingVertical: 7, paddingHorizontal: 11, borderRadius: 10 }, segmentText: { fontSize: 11, fontWeight: '700' },
  chartArea: { height: 150, marginTop: 22, justifyContent: 'flex-end' }, goalMarker: { position: 'absolute', top: 16, right: 0, left: 0, zIndex: 1, flexDirection: 'row', alignItems: 'center' }, goalRule: { flex: 1, borderTopWidth: 1, borderStyle: 'dashed' }, goalText: { marginLeft: 6, fontSize: 9 },
  chartLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }, chartLabel: { fontSize: 9, minWidth: 12, textAlign: 'center' }, chartLegend: { flexDirection: 'row', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, marginTop: 18, paddingTop: 13, gap: 15 }, legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 }, legendDot: { width: 7, height: 7, borderRadius: 4 }, legendDash: { width: 10, borderTopWidth: 1, borderStyle: 'dashed' }, legendText: { fontSize: 10 }, average: { marginLeft: 'auto', fontSize: 10, fontWeight: '600' },
  logHeading: { marginBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }, logClip: { marginBottom: 8, overflow: 'hidden', borderRadius: 17 }, deleteUnderlay: { ...StyleSheet.absoluteFill, backgroundColor: '#D85252', justifyContent: 'center', alignItems: 'flex-end', paddingRight: 18 }, deleteText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  logRow: { flexDirection: 'row', alignItems: 'center', padding: 12, borderWidth: 1, borderRadius: 17 }, logIcon: { width: 37, height: 37, alignItems: 'center', justifyContent: 'center', borderRadius: 13, marginRight: 11 }, logInfo: { flex: 1 }, logTitle: { fontSize: 13, fontWeight: '600' }, logTime: { fontSize: 10, marginTop: 3 }, logAmount: { fontSize: 13, fontWeight: '700' },
  emptyCard: { paddingVertical: 4 }, emptyText: { fontSize: 12, textAlign: 'center' },
});
