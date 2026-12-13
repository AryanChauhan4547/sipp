import { useCallback, useEffect, useMemo } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import {
  Canvas,
  Circle,
  LinearGradient,
  Path,
  Skia,
  vec,
  usePathValue,
} from '@shopify/react-native-skia';
import { Gyroscope } from 'expo-sensors';
import {
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

interface LiquidHeroCanvasProps {
  progress: number;
  colors: [string, string, string];
  bubbleKey: number;
  celebrationKey: number;
}

export function LiquidHeroCanvas({
  progress,
  colors,
  bubbleKey,
  celebrationKey,
}: LiquidHeroCanvasProps) {
  const clock = useSharedValue(0);
  const frames = useFrameCallback(
    useCallback(
      ({
        timeSincePreviousFrame,
      }: {
        timeSincePreviousFrame: number | null;
      }) => {
        'worklet';
        clock.set(clock.get() + Math.min(50, timeSincePreviousFrame ?? 0));
      },
      [clock],
    ),
    false,
  );
  const fill = useSharedValue(Math.max(0, Math.min(1, progress)));
  const tiltX = useSharedValue(0);
  const tiltY = useSharedValue(0);
  const width = useSharedValue(400);
  const height = useSharedValue(760);
  const bubbleStart = useSharedValue(-100_000);
  const celebrationStart = useSharedValue(-100_000);

  useEffect(() => {
    fill.value = withSpring(Math.max(0, Math.min(1, progress)), {
      damping: 19,
      stiffness: 62,
      mass: 1.1,
    });
  }, [fill, progress]);
  useEffect(() => {
    if (bubbleKey > 0) bubbleStart.value = clock.value;
  }, [bubbleKey, bubbleStart, clock]);
  useEffect(() => {
    if (celebrationKey > 0) celebrationStart.value = clock.value;
  }, [celebrationKey, celebrationStart, clock]);
  useEffect(() => {
    let generation = 0;
    let subscription: ReturnType<typeof Gyroscope.addListener> | undefined;
    function activate(active: boolean) {
      const token = ++generation;
      frames.setActive(active);
      subscription?.remove();
      subscription = undefined;
      tiltX.value = 0;
      tiltY.value = 0;
      if (!active) return;
      let filtered = 0;
      let lift = 0;
      const spring = {
        damping: 18,
        stiffness: 120,
        mass: 0.9,
        overshootClamping: true,
      };
      void Gyroscope.isAvailableAsync()
        .then((available) => {
          if (!available || token !== generation) return;
          Gyroscope.setUpdateInterval(32);
          subscription = Gyroscope.addListener(({ x, y }) => {
            if (token !== generation || !Number.isFinite(x + y)) return;
            filtered += 0.2 * (Math.max(-18, Math.min(18, y * 12)) - filtered);
            lift += 0.2 * (Math.max(-12, Math.min(12, x * 6)) - lift);
            tiltX.value = withSpring(filtered, spring);
            tiltY.value = withSpring(lift, spring);
          });
        })
        .catch(() => {
          if (token === generation) {
            tiltX.value = withTiming(0, { duration: 250 });
            tiltY.value = withTiming(0, { duration: 250 });
          }
        });
    }
    const listener = AppState.addEventListener('change', (state) =>
      activate(state === 'active'),
    );
    activate(AppState.currentState === 'active');
    return () => {
      listener.remove();
      activate(false);
    };
  }, [frames, tiltX, tiltY]);

  const slope = useDerivedValue(() =>
    Math.tan((Math.max(-18, Math.min(18, tiltX.value)) * Math.PI) / 180),
  );
  const waveOne = usePathValue((path) => {
    'worklet';
    const w = width.value;
    const h = height.value;
    const wetness = Math.min(1, fill.value * 4);
    const level = h * (1 - fill.value) + tiltY.value * wetness;
    path.moveTo(0, h);
    path.lineTo(0, level);
    for (let x = 0; x <= w + 8; x += 8) {
      const y =
        level +
        (Math.sin(x / 47 + clock.value / 850) * 11 +
          Math.sin(x / 101 - clock.value / 1300) * 5 +
          slope.value * (x - w / 2)) *
          wetness;
      path.lineTo(x, y);
    }
    path.lineTo(w, h);
    path.close();
  }, Skia.Path.Make());
  const waveTwo = usePathValue((path) => {
    'worklet';
    const w = width.value;
    const h = height.value;
    const wetness = Math.min(1, fill.value * 4);
    const level = h * (1 - fill.value) + 16 + tiltY.value * 0.72 * wetness;
    path.moveTo(0, h);
    path.lineTo(0, level);
    for (let x = 0; x <= w + 8; x += 8) {
      const y =
        level +
        (Math.sin(x / 55 - clock.value / 970 + 1.2) * 9 +
          Math.sin(x / 127 + clock.value / 1500) * 5 +
          slope.value * (x - w / 2)) *
          wetness;
      path.lineTo(x, y);
    }
    path.lineTo(w, h);
    path.close();
  }, Skia.Path.Make());

  const bubbleProgress = useDerivedValue(() => {
    'worklet';
    return Math.max(0, Math.min(1, (clock.value - bubbleStart.value) / 1250));
  });
  const celebrationProgress = useDerivedValue(() => {
    'worklet';
    return Math.max(
      0,
      Math.min(1, (clock.value - celebrationStart.value) / 1500),
    );
  });
  const ringX = useDerivedValue(() => width.value / 2);
  const ringY = useDerivedValue(() => height.value / 2);
  const ringRadius = useDerivedValue(
    () => celebrationProgress.value * width.value * 0.65,
  );
  const ringOpacity = useDerivedValue(() => 1 - celebrationProgress.value);
  const bubbles = useMemo(
    () => Array.from({ length: 9 }, (_, index) => index),
    [],
  );
  const particles = useMemo(
    () => Array.from({ length: 18 }, (_, index) => index),
    [],
  );

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      onLayout={(event) => {
        width.value = event.nativeEvent.layout.width;
        height.value = event.nativeEvent.layout.height;
      }}
    >
      <Canvas style={StyleSheet.absoluteFill}>
        <Path path={waveOne}>
          <LinearGradient
            start={vec(0, 0)}
            end={vec(0, 800)}
            colors={[colors[0], colors[1], colors[2]]}
            positions={[0, 0.48, 1]}
          />
        </Path>
        <Path path={waveTwo} color={`${colors[0]}66`} />
        {bubbles.map((index) => (
          <Bubble
            key={index}
            index={index}
            width={width}
            height={height}
            progress={bubbleProgress}
            clock={clock}
          />
        ))}
        <Circle
          cx={ringX}
          cy={ringY}
          r={ringRadius}
          opacity={ringOpacity}
          style="stroke"
          strokeWidth={2}
          color="#ffffff"
        />
        {particles.map((index) => (
          <CelebrationParticle
            key={index}
            index={index}
            count={particles.length}
            width={width}
            height={height}
            progress={celebrationProgress}
          />
        ))}
      </Canvas>
    </View>
  );
}

function Bubble({
  index,
  width,
  height,
  progress,
  clock,
}: {
  index: number;
  width: { value: number };
  height: { value: number };
  progress: { value: number };
  clock: { value: number };
}) {
  const x = useDerivedValue(() =>
    progress.value >= 1
      ? 0
      : width.value * ((index * 0.173 + 0.11) % 0.88) +
        Math.sin(clock.value / 280 + index) * 9,
  );
  const y = useDerivedValue(
    () =>
      height.value * (0.78 - progress.value * 0.62) +
      Math.sin(index * 2.4) * 20,
  );
  const radius = useDerivedValue(() =>
    progress.value > 0
      ? (3 + (index % 4)) * Math.sin(Math.PI * progress.value)
      : 0,
  );
  return <Circle cx={x} cy={y} r={radius} color="rgba(255,255,255,0.62)" />;
}

function CelebrationParticle({
  index,
  count,
  width,
  height,
  progress,
}: {
  index: number;
  count: number;
  width: { value: number };
  height: { value: number };
  progress: { value: number };
}) {
  const angle = (Math.PI * 2 * index) / count;
  const radius = useDerivedValue(
    () => progress.value * (38 + (index % 4) * 13),
  );
  const opacity = useDerivedValue(() => 1 - progress.value);
  const cx = useDerivedValue(
    () => width.value * 0.5 + Math.cos(angle) * radius.value,
  );
  const cy = useDerivedValue(
    () => height.value * 0.27 + Math.sin(angle) * radius.value,
  );
  const particleRadius = useDerivedValue(() =>
    progress.value > 0 ? (index % 3) + 1.5 : 0,
  );
  const color = useDerivedValue(
    () => `rgba(255,255,255,${opacity.value * 0.85})`,
  );
  return <Circle cx={cx} cy={cy} r={particleRadius} color={color} />;
}
