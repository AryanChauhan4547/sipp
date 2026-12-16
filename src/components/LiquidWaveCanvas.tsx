import { useCue } from '../motion/useCue';
import {
  Canvas,
  Group,
  Path,
  Circle,
  LinearGradient,
  vec,
  Skia,
  usePathValue,
} from '@shopify/react-native-skia';
import { useEffect, useCallback } from 'react';
import { View, AppState, StyleSheet, Platform, PixelRatio } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Gyroscope } from 'expo-sensors';
import { useFocusEffect } from 'expo-router';
import {
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  useDerivedValue,
  withSpring,
  runOnJS,
  type SharedValue,
} from 'react-native-reanimated';
import { DropletMascot } from './DropletMascot';
import { waterGradient } from '../theme/tokens';
import { springs } from '../motion/springs';
import { light } from '../motion/feedback';
type N = SharedValue<number>;
export function LiquidWaveCanvas({
  width: w,
  height: h,
  progress,
  faceProgress,
  gyro,
  paused,
  event,
  celebrate,
}: {
  width: number;
  height: number;
  progress: N;
  faceProgress: N;
  gyro: boolean;
  paused: boolean;
  event: number;
  celebrate: number;
}) {
  const reduced = useReducedMotion();
  const time = useSharedValue(0),
    tilt = useSharedValue(0),
    impact = useSharedValue(-5000),
    play = useSharedValue(-5000),
    source = useSharedValue(0),
    party = useSharedValue(-5000);
  const frames = useFrameCallback(
    useCallback(
      ({
        timeSincePreviousFrame: dt,
      }: {
        timeSincePreviousFrame: number | null;
      }) => {
        'worklet';
        time.set(time.get() + Math.min(dt ?? 0, 50));
      },
      [time],
    ),
    false,
  );
  useFocusEffect(
    useCallback(() => {
      let generation = 0,
        sub: ReturnType<typeof Gyroscope.addListener> | undefined;
      function activate(active: boolean) {
        const token = ++generation;
        frames.setActive(active && !reduced && !paused);
        sub?.remove();
        tilt.set(0);
        if (reduced || !gyro || !active || Platform.OS === 'web') return;
        let f = 0;
        void Gyroscope.isAvailableAsync()
          .then((ok) => {
            if (!ok || token !== generation) return;
            Gyroscope.setUpdateInterval(32);
            sub = Gyroscope.addListener(({ y }) => {
              if (token !== generation || !Number.isFinite(y)) return;
              f += 0.2 * (Math.min(18, Math.max(-18, y * 12)) - f);
              tilt.set(withSpring(f, springs.gentle));
            });
          })
          .catch(() => {});
      }
      activate(AppState.currentState === 'active');
      const l = AppState.addEventListener('change', (a) =>
        activate(a === 'active'),
      );
      return () => {
        l.remove();
        activate(false);
      };
    }, [frames, gyro, tilt, reduced, paused]),
  );
  useEffect(() => {
    if (event && !reduced) {
      source.set(w * 0.72);
      impact.set(time.value);
      play.set(time.value);
    }
  }, [event, source, w, time, impact, play, reduced]);
  useEffect(() => {
    if (celebrate && !reduced) party.set(time.value);
  }, [celebrate, time, party, reduced]);
  const slide = useDerivedValue(() =>
    withSpring(tilt.value * w * 0.005, springs.buoyant),
  );
  const x = useDerivedValue(
    () => w * (0.72 + 0.014 * Math.sin(time.value * 0.00135)) + slide.value,
  );
  const scale = Math.min(1.18, w / 366, h / 690);
  function surface(px: number, back = false) {
    'worklet';
    const t = time.value,
      age = (t - impact.value) / 1000,
      dx = Math.abs(px - source.value),
      a = (t - party.value) / 1000;
    const ripple =
      age < 2
        ? Math.sin(dx * 0.071 - age * 12) *
          12 *
          Math.exp(-age * 2 - Math.abs(dx - age * 170) / 95)
        : 0;
    const slope = Math.tan(
      (Math.max(-18, Math.min(18, tilt.value)) * Math.PI) / 180,
    );
    return (
      h * (0.525 - progress.value * 0.047) +
      slope * (px - w * 0.5) +
      scale *
        (Math.sin(
          (px * 6.3) / w +
            0.78 * Math.sin(t * 0.00145) +
            (back ? 1.6 + 0.36 * Math.sin(t * 0.001) : 0),
        ) *
          22 +
          Math.sin((px * 11) / w - t * 0.001) * 4 +
          (back ? -8 : 0) +
          ripple -
          (a < 1 ? 20 * Math.sin(a * Math.PI) : 0))
    );
  }
  const y = useDerivedValue(
    () =>
      surface(x.value) +
      Math.min(
        h * (h < 580 ? 0.15 : 0.21),
        Math.max(0, Math.min(h * 0.709, h - 176) - surface(x.value)),
      ),
  );
  const angle = useDerivedValue(
    () => Math.atan2(surface(x.value + 3) - surface(x.value - 3), 6) * 0.55,
  );
  function draw(
    path: ReturnType<typeof Skia.PathBuilder.Make>,
    back: boolean,
    stroke = false,
  ) {
    'worklet';
    path.moveTo(0, surface(0, back));
    for (let i = 5; i < w; i += 5) path.lineTo(i, surface(i, back));
    path.lineTo(w, surface(w, back));
    if (!stroke) {
      path.lineTo(w, h);
      path.lineTo(0, h);
      path.close();
    }
  }
  const front = usePathValue((p) => {
    'worklet';
    draw(p, false);
  });
  const rear = usePathValue((p) => {
    'worklet';
    draw(p, true);
  });
  const glint = usePathValue((p) => {
    'worklet';
    // A narrow reflection follows the moving crest and tap ripples.
    const phase = time.value * 0.00145;
    const center = 0.73 - 0.12 * Math.sin(phase);
    const span = 0.27 + 0.05 * Math.cos(phase);
    const start = w * (center - span / 2);
    const step = (w * span) / 36;
    const depth = 6 + 2 * Math.sin(phase + 1);
    p.moveTo(start, surface(start) + 8);
    for (let i = 1; i <= 36; i++) {
      const px = start + i * step;
      p.lineTo(px, surface(px) + 8);
    }
    for (let i = 36; i >= 0; i--) {
      const px = start + i * step;
      p.lineTo(px, surface(px) + 8 + Math.sin((i / 36) * Math.PI) * depth);
    }
    p.close();
  });
  const line = usePathValue((p) => {
    'worklet';
    draw(p, false, true);
  });
  const pip = useCue('pip');
  const water = useCue('water');
  const touch = Gesture.Pan()
    .minDistance(0)
    .onBegin((e) => {
      if (
        Math.abs(e.x - x.value) < 54 * scale &&
        Math.abs(e.y - y.value + 45 * scale) < 64 * scale
      ) {
        if (!reduced) play.set(time.value);
        runOnJS(light)();
        runOnJS(pip)();
      } else if (e.y >= surface(e.x)) {
        runOnJS(water)();
      }
      if (reduced) return;
      source.set(e.x);
      impact.set(time.value);
    })
    .onUpdate((e) => {
      if (!reduced && time.value - impact.value > 100) {
        source.set(e.x);
        impact.set(time.value);
      }
    });
  // Limit only the animated backing surface. Keep gestures and overlay text
  // in layout coordinates, independent of the display pixel density.
  const ratio = Platform.OS === 'web' ? Math.min(1, 1.5 / PixelRatio.get()) : 1;
  const canvasStyle = ratio === 1 ? StyleSheet.absoluteFill : {
    width: w * ratio,
    height: h * ratio,
    transformOrigin: 'top left',
    transform: [{ scale: 1 / ratio }],
  };
  return (
    <GestureDetector gesture={touch}>
      <View style={StyleSheet.absoluteFill} collapsable={false}>
        <View pointerEvents="none" style={canvasStyle}>
          <Canvas style={StyleSheet.absoluteFill}>
            <Group transform={[{ scale: ratio }]}>
              <Path path={rear} color="#86B8D466" />
              <Path path={front}>
                <LinearGradient
                  start={vec(0, h * 0.49)}
                  end={vec(0, h * 0.94)}
                  colors={['#C5E1EE', ...waterGradient]}
                />
              </Path>
              <Path path={glint} color="#FFFFFF77" />
              {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                <Bubble key={i} w={w} h={h} i={i} time={time} />
              ))}
              <Path path={line} style="stroke" strokeWidth={4} color="#467F9E" />
              <DropletMascot
                {...{ time, x, y, angle, scale, play, progress: faceProgress }}
              />
              {Array.from({ length: 24 }, (_, i) => (
                <Particle key={i} {...{ i, time, source, y, impact, w, party }} />
              ))}
            </Group>
          </Canvas>
        </View>
      </View>
    </GestureDetector>
  );
}
function Particle({
  i,
  time,
  source,
  y,
  impact,
  w,
  party,
}: {
  i: number;
  time: N;
  source: N;
  y: N;
  impact: N;
  w: number;
  party: N;
}) {
  const burst = i >= 10,
    bubble = i >= 6 && !burst;
  // Stagger the drops and use a short ballistic arc above the contact point.
  const delay = burst ? (i % 5) * 0.045 : bubble ? (i - 6) * 0.07 : 0;
  const life = burst ? 1.25 : bubble ? 1.05 : 0.72;
  const speed = burst ? 340 + ((i * 47) % 145) : 190 + i * 21;
  const t = useDerivedValue(() =>
    Math.max(
      0,
      Math.min(
        life,
        (time.value - (burst ? party.value : impact.value)) / 1000 - delay,
      ),
    ),
  );
  const transform = useDerivedValue(() => [
    {
      translateX: burst
        ? ((i * 79) % w) + Math.sin(i * 8) * 48 * t.value
        : source.value +
          (i % 2 ? 1 : -1) *
            (bubble
              ? 29 + (i - 6) * 9 + 7 * Math.sin(t.value * 6 + i)
              : 20 + t.value * (78 + i * 13)),
    },
    {
      translateY:
        y.value +
        (bubble ? 65 - t.value * 166 : -speed * t.value + 350 * t.value ** 2),
    },
    { scale: 0.7 + 0.45 * Math.sin((Math.PI * t.value) / life) },
  ]);
  const opacity = useDerivedValue(
    () => Math.min(1, t.value * 18) * (1 - (t.value / life) ** 2),
  );
  return (
    <Group transform={transform} opacity={opacity}>
      <Circle
        cx={0}
        cy={0}
        r={2 + (i % 4)}
        color={
          burst
            ? ['#D6A566', '#74A892', '#F4EDE3'][i % 3]
            : bubble
              ? '#EFFAFF'
              : '#70B0D1'
        }
      />
    </Group>
  );
}

function Bubble({
  w,
  h,
  time,
  i,
}: {
  w: number;
  h: number;
  time: N;
  i: number;
}) {
  const p = useDerivedValue(
    () => (time.value / (7700 + (i % 4) * 900) + i * 0.297) % 1,
  );
  const x = useDerivedValue(
    () => w * ((i * 0.237 + 0.085) % 1) + Math.sin(p.value * 8) * 6,
  );
  const y = useDerivedValue(() => h * (1 - p.value * 0.415));
  const opacity = useDerivedValue(() => Math.sin(p.value * Math.PI) * 0.56);
  return (
    <Group opacity={opacity}>
      <Circle
        cx={x}
        cy={y}
        r={(i % 4) + 1.5}
        style="stroke"
        strokeWidth={1}
        color="white"
      />
      <Circle cx={x} cy={y} r={(i % 4) + 1.5} color="#FFFFFF55" />
    </Group>
  );
}
