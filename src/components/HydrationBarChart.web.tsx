import { StyleSheet, View } from 'react-native';
import type { DailyHistory } from '../store/hydrationMath';

interface HydrationBarChartProps {
  history: DailyHistory[];
  maxValue: number;
  width: number;
  height: number;
  color: string;
  muted: string;
}

export function HydrationBarChart({ history, maxValue, height, color, muted }: HydrationBarChartProps) {
  return <View style={[styles.chart, { height: height + 18 }]}>
    {history.map((item) => <View key={item.date} style={styles.slot}>
      <View style={{ height: Math.max(item.intakeMl > 0 ? 5 : 2, height * Math.min(1, item.intakeMl / maxValue)), backgroundColor: item.intakeMl === 0 ? `${muted}44` : item.goalMet ? '#54D6B5' : color, borderRadius: 5 }} />
    </View>)}
  </View>;
}

const styles = StyleSheet.create({ chart: { width: '100%', flexDirection: 'row', alignItems: 'flex-end', gap: 7 }, slot: { flex: 1, height: '100%', justifyContent: 'flex-end' } });
