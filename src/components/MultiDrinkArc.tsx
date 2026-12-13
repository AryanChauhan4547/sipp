import { Canvas, Path, usePathValue } from '@shopify/react-native-skia';
import { useDerivedValue, withSpring } from 'react-native-reanimated';
import { springs } from '../motion/springs';
import { DRINK_CATALOG } from '../theme/tokens';
import type { Mix } from '../store/summary';
function Segment({
  radius: r,
  start,
  end,
  color,
}: {
  radius: number;
  start: number;
  end: number;
  color: string;
}) {
  const from = useDerivedValue(() => withSpring(start, springs.snappy)),
    to = useDerivedValue(() => withSpring(end, springs.snappy));
  const path = usePathValue((p) => {
    'worklet';
    const a = from.value,
      b = to.value;
    if (b - a < 0.001) return;
    for (let j = 0; j <= 64; j++) {
      const angle = Math.PI * (a + ((b - a) * j) / 64 - 0.5),
        x = r * 0.82 * Math.cos(angle),
        y = r + r * 0.82 * Math.sin(angle);
      if (j === 0) p.moveTo(x, y);
      else p.lineTo(x, y);
    }
  });
  return (
    <Path
      path={path}
      style="stroke"
      strokeWidth={r * 0.35}
      strokeCap={start === 0 ? 'round' : 'butt'}
      color={color}
    />
  );
}
export function MultiDrinkArc({ radius, mix }: { radius: number; mix: Mix }) {
  return (
    <Canvas style={{ width: radius + 1, height: radius * 2 }}>
      <Segment radius={radius} start={0} end={1} color="#86B8D433" />
      {mix
        .map((m, i) => {
          const a = mix.slice(0, i).reduce((n, v) => n + v.ratio, 0);
          return (
            <Segment
              key={m.type}
              radius={radius}
              start={a}
              end={a + m.ratio}
              color={DRINK_CATALOG[m.type].color}
            />
          );
        })
        .reverse()}
    </Canvas>
  );
}
