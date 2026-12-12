import { useEffect, useMemo } from 'react';
import { Canvas, RoundedRect } from '@shopify/react-native-skia';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import type { DailyHistory } from '../store/hydrationMath';

interface HydrationBarChartProps {
  history: DailyHistory[];
  maxValue: number;
  width: number;
  height: number;
  color: string;
  muted: string;
}

function ChartBar({ item, index, count, maxValue, width, height, color, muted }: HydrationBarChartProps & { item: DailyHistory; index: number; count: number }) {
  const fraction = Math.min(1, item.intakeMl / maxValue);
  const barWidth = Math.max(4, (width - (count - 1) * 7) / count);
  const x = index * (barWidth + 7);
  const barHeight = Math.max(item.intakeMl > 0 ? 5 : 2, height * fraction);
  const top = height - barHeight;
  const animatedTop = useSharedValue(height);
  const animatedHeight = useSharedValue(0);
  const value = useMemo(() => ({ top, barHeight }), [barHeight, top]);
  useEffect(() => {
    animatedTop.value = withTiming(value.top, { duration: 540 });
    animatedHeight.value = withTiming(value.barHeight, { duration: 540 });
  }, [animatedHeight, animatedTop, value]);
  return <RoundedRect x={x} y={animatedTop} width={barWidth} height={animatedHeight} r={Math.min(5, barWidth / 2)} color={item.intakeMl === 0 ? `${muted}44` : item.goalMet ? '#54D6B5' : color} />;
}

export function HydrationBarChart(props: HydrationBarChartProps) {
  return <Canvas style={{ width: props.width, height: props.height + 18 }}>
    {props.history.map((item, index) => <ChartBar key={item.date} {...props} item={item} index={index} count={props.history.length} />)}
  </Canvas>;
}
