import { useMemo } from 'react';
import { selectedFace } from '../motion/selectedFace';
import { accessory } from '../motion/accessory';
import {
  Group,
  Path,
  Circle,
  Oval,
  RadialGradient,
  Skia,
  ImageSVG,
  vec,
} from '@shopify/react-native-skia';
import {
  useDerivedValue,
  useSharedValue,
  useAnimatedReaction,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { dailyMotion, gesturePose, milestone } from '../motion/daily';
import { useHydrationStore } from '../store/hydrationStore';
import { springs } from '../motion/springs';
type N = SharedValue<number>;
const outline =
  'M-2 -104 Q0 -108 2 -104 C12 -81 39 -64 39 -35 C39 12 -39 12 -39 -35 C-39 -64 -12 -81 -2 -104 Z';
const ink = '#24475D';
export function DropletMascot({
  time,
  progress,
  play,
  x,
  y,
  angle,
  scale,
}: {
  time: N;
  progress: N;
  play: N;
  x: N;
  y: N;
  angle: N;
  scale: number;
}) {
  const blink = useSharedValue(4000),
    squish = useSharedValue(0);
  useAnimatedReaction(
    () => time.value,
    (now) => {
      if (now > blink.value + 150)
        blink.value = now + 3500 + Math.random() * 2500;
    },
  );
  useAnimatedReaction(
    () => play.value,
    (n, p) => {
      if (n >= 0 && n !== p) {
        squish.value = 1;
        squish.value = withSpring(0, springs.celebration);
      }
    },
  );
  const day = useHydrationStore((s) => s.dayKey);
  const seed = useHydrationStore((s) => s.gardenSeed);
  const start = useHydrationStore((s) => s.characterStart);
  const pick = useMemo(
    () => selectedFace(day, seed, start),
    [day, seed, start],
  );
  const { gesture } = dailyMotion(day, seed);
  const { identity, motif, collection, number } = pick;
  const classic = collection === 'C';
  const art = useMemo(() => {
    if (collection !== 'N') return null;
    const pair = accessory(number - 1);
    return {
      back: Skia.SVG.MakeFromString(pair.back),
      front: Skia.SVG.MakeFromString(pair.front),
    };
  }, [collection, number]);
  const pose = useDerivedValue(() => gesturePose(gesture, time.value * 0.002));
  const face = useDerivedValue(() => milestone(progress.value));
  const thirsty = useDerivedValue(() => Number(face.value === 0)),
    happy = useDerivedValue(() => Number(face.value === 1)),
    sunny = useDerivedValue(() => Number(face.value === 2)),
    playful = useDerivedValue(() => Number(face.value === 3)),
    goal = useDerivedValue(() => Number(face.value === 4));
  const accent = useDerivedValue(() => {
    const phase = time.value * 0.002 + motif,
      dx = 4 * Math.sin(phase);
    return [
      { translateX: 34 + dx },
      { translateY: -65 + 6 * Math.cos(phase) },
      { rotate: 0.3 * Math.sin(phase) },
      { scale: 0.9 + 0.14 * Math.sin(phase * 1.5) + squish.value * 0.25 },
    ];
  });
  const sparkle = useDerivedValue(
    () => 0.6 + 0.35 * Math.cos(time.value * 0.004),
  );
  const eyes = useDerivedValue(() => [
    { translateY: -41 },
    {
      scaleY:
        1 -
        0.94 * Math.max(0, 1 - Math.abs(time.value - blink.value - 75) / 75),
    },
    { translateY: 41 },
  ]);
  const body = useDerivedValue(() => [
    { translateX: x.value + pose.value[0] },
    {
      translateY:
        y.value +
        pose.value[1] +
        3 * Math.sin(time.value * 0.004 * (thirsty.value ? 0.7 : 1)) -
        goal.value * 4 * (1 - Math.cos(time.value * 0.004)),
    },
    { rotate: angle.value + pose.value[2] },
    { scaleX: scale * (1 + 0.09 * squish.value) },
    { scaleY: scale * (1 - 0.08 * squish.value) },
  ]);
  const orbit = useDerivedValue(() => [
    { translateY: -55 },
    { rotate: time.value * 0.0007 },
  ]);

  const reveal = useSharedValue(1);
  useAnimatedReaction(
    () => face.value,
    (next, prior) => {
      if (prior !== null && next !== prior) {
        reveal.value = 0;
        reveal.value = withTiming(1, { duration: 320 });
      }
    },
  );
  const expression = useDerivedValue(() => [
    { translateY: -40 + 3 * (1 - reveal.value) },
    { scale: 0.93 + 0.07 * reveal.value },
    { translateY: 40 },
  ]);
  const open = useDerivedValue(
    () => 1 - playful.value - (classic ? 0 : goal.value),
  );
  const left = useDerivedValue(() => 1 - (classic ? 0 : goal.value));
  const { w, d, ry, rx } = identity;
  const gaze = useDerivedValue(() => [
    { translateX: 1.4 * Math.sin(time.value * 0.0018 + gesture) },
    { translateY: -42 + thirsty.value * 1.8 - goal.value * 1.5 },
    { scale: 1 + goal.value * 0.1 + squish.value * 0.09 },
  ]);
  const classicPout = useDerivedValue(() => [
    { translateY: -29 + thirsty.value * 3 },
    { scaleX: 1 + playful.value * 0.16 + goal.value * 0.22 },
    {
      scaleY: thirsty.value ? -0.78 : 1 + 0.3 * sunny.value + 0.4 * goal.value,
    },
  ]);
  const pout = useDerivedValue(() => [
    { translateY: -26 + 0.5 * Math.sin(time.value * 0.006) },
  ]);
  const classicTear = useDerivedValue(() => [
    { translateY: 2 * Math.sin(time.value * 0.004) },
  ]);
  const tear = useDerivedValue(() => [
    { translateX: 21 },
    { translateY: -34 + 12 * Math.pow((time.value % 3200) / 3200, 2) },
    { scale: 0.75 + 0.25 * Math.sin(time.value * 0.002) },
  ]);
  const tearAlpha = useDerivedValue(
    () => 1 - Math.pow((time.value % 3200) / 3200, 6),
  );
  const blush = useDerivedValue(
    () => 0.65 + 0.2 * Math.sin(time.value * 0.004) + 0.15 * goal.value,
  );
  const splash = useDerivedValue(
    () => sunny.value * 0.78 + playful.value + goal.value,
  );
  return (
    <Group transform={body}>
      <Group opacity={splash}>
        {[-1, 1].map((d) => (
          <Group key={d} transform={[{ scaleX: d }]}>
            <Path path="M37 -91 C39 -119 73 -104 37 -91 Z" color="#A9D7EA" />
            <Path
              path="M37 -91 C39 -119 73 -104 37 -91 Z"
              color="#659FBC"
              style="stroke"
              strokeWidth={1.4}
            />
            <Circle cx={44} cy={-101} r={2} color="#FFFFFF" />
            <Circle cx={50} cy={-79} r={3.5} color="#B9E2EE" />
          </Group>
        ))}
      </Group>
      {[0, 1, 2].map((i) => (
        <Ripple key={i} i={i} play={play} time={time} />
      ))}
      {art?.back && (
        <ImageSVG svg={art.back} x={-70} y={-125} width={140} height={150} />
      )}
      <Path path={outline}>
        <RadialGradient
          c={vec(-3, -47)}
          r={55}
          colors={['#F0FBFF', '#B4DEEF', '#72B3D2']}
        />
      </Path>
      <Path
        path={outline}
        style="stroke"
        strokeWidth={2.6}
        color="#427F9E"
        strokeJoin="round"
      />
      <Path path="M-26 -19 Q-2 5 25 -21 Q6 12 -26 -19" color="#DDF6FF" />
      <Path path="M-23 -60 Q-15 -79 -10 -77 Q-13 -63 -23 -60" color="white" />
      <Circle cx={-25} cy={-56} r={2} color="white" />
      {art?.front && (
        <ImageSVG svg={art.front} x={-70} y={-125} width={140} height={150} />
      )}
      <Group transform={expression}>
        {[-24, 24].map((cx) => (
          <Oval
            key={cx}
            opacity={blush}
            x={cx - 6}
            y={-34}
            width={12}
            height={7}
            color="#F2B8BA"
          />
        ))}
        <Group transform={eyes}>
          <Group transform={gaze}>
            {[-1, 1].map((side) => (
              <Group
                key={side}
                transform={[
                  { translateX: side * (art ? 15 + ((number - 1) % 3) : 16) },
                ]}
                opacity={side === 1 ? open : left}
              >
                <Path
                  path={identity.eye}
                  transform={[{ scaleX: -side }]}
                  color={ink}
                />
                <Oval
                  x={-rx * 0.69}
                  y={ry * 0.14}
                  width={rx * 1.38}
                  height={ry * 0.72}
                  color="#407E9A"
                />
                <Circle cx={-2} cy={-2.5} r={2.65} color="white" />
                <Circle
                  cx={2.2}
                  cy={2.2}
                  r={1.45}
                  color="#EDFDFF"
                  opacity={sparkle}
                />
                <Oval
                  opacity={thirsty}
                  x={-rx * 0.7}
                  y={ry * 0.6}
                  width={rx * 1.4}
                  height={2.7}
                  color="#B3EFFF"
                />
              </Group>
            ))}
          </Group>
          <Path
            opacity={playful}
            path="M10 -41 Q15 -50 23 -43"
            style="stroke"
            color={ink}
            strokeWidth={3}
            strokeCap="round"
            strokeJoin="round"
          />
        </Group>
        {classic ? (
          <Group>
            <Group opacity={thirsty}>
              <Path
                path="M-22 -53 Q-16 -53 -12 -57 M22 -53 Q16 -53 12 -57"
                color={ink}
                style="stroke"
                strokeWidth={2.4}
                strokeCap="round"
              />
              <Group transform={classicTear}>
                <Path
                  path="M29 -31 Q20 -16 29 -16 Q38 -16 29 -31"
                  color="#6097B9"
                />
                <Circle cx={29} cy={-21} r={3} color="#DBF5FF" />
              </Group>
            </Group>
            <Group transform={classicPout}>
              <Group opacity={sunny}>
                <Path path="M-6 0 Q0 14 6 0Z" color={ink} />
                <Oval x={-3} y={3} width={6} height={3.5} color="#FFB4B6" />
              </Group>
              <Group opacity={goal}>
                <Path path="M-8 -1 Q0 16 8 -1Z" color={ink} />
                <Oval x={-4} y={4} width={8} height={3.5} color="#FFB4B6" />
              </Group>
              <Path
                path={identity.smile}
                color={ink}
                style="stroke"
                strokeWidth={2.6}
                strokeCap="round"
                strokeJoin="round"
              />
            </Group>
          </Group>
        ) : (
          <Group>
            <Group opacity={thirsty}>
              <Path
                path="M-22 -53 Q-16 -53 -12 -57 M22 -53 Q16 -53 12 -57"
                color={ink}
                style="stroke"
                strokeWidth={2.4}
                strokeCap="round"
              />
              <Group transform={tear} opacity={tearAlpha}>
                <Path path="M0 -3 C-10 8 9 8 0 -3Z" color="#55B5E3" />
                <Circle cx={-1} cy={1.7} r={1.15} color="white" />
              </Group>
              <Group transform={pout}>
                <Path
                  path={`M-${w} 0 Q0 -${d} ${w} 0`}
                  color={ink}
                  style="stroke"
                  strokeWidth={2.8}
                  strokeCap="round"
                />
              </Group>
            </Group>
            <Group opacity={happy} transform={[{ translateY: -30 }]}>
              <Path
                path={identity.smile}
                color={ink}
                style="stroke"
                strokeWidth={2.6}
                strokeCap="round"
              />
            </Group>
            <Group opacity={sunny}>
              <Path
                path={`M-${w + 1} -31 Q0 -29 ${w + 1} -31 Q0 -${21 - d} -${w + 1} -31`}
                color={ink}
              />
              <Oval x={-3.4} y={-26} width={6.8} height={3.2} color="#FF9CA9" />
            </Group>
            <Group opacity={playful}>
              <Path
                path={`M-${w} -30 Q1 -${19 - d / 2} ${w + 2} -33`}
                style="stroke"
                color={ink}
                strokeWidth={3}
                strokeCap="round"
              />
              <Path
                path="M22 -52 Q25 -55 28 -53"
                style="stroke"
                color={ink}
                strokeWidth={2}
                strokeCap="round"
              />
            </Group>
            <Group opacity={goal}>
              {[-1, 1].map((side) => (
                <Group key={side} transform={[{ scaleX: side }]}>
                  <Path
                    path={`M${16 - rx} -41 Q16 -${43 + ry} ${16 + rx} -41`}
                    style="stroke"
                    color={ink}
                    strokeWidth={3.4}
                    strokeCap="round"
                  />
                </Group>
              ))}
              <Path
                path={`M-${w + 4} -34 Q0 -31 ${w + 4} -34 C${w + 3} -16 -${w + 3} -16 -${w + 4} -34`}
                color={ink}
              />
              <Oval x={-5} y={-26} width={10} height={5} color="#FF9CA9" />
            </Group>
          </Group>
        )}
      </Group>
      {!art && (
        <Group transform={accent}>
          <Path path={motifs[motif]} color={colors[motif]} />
          <Circle cx={10} cy={-9} r={2.3} opacity={sparkle} color="#fff" />
          <Circle cx={-9} cy={6} r={1.7} color="#fff" />
        </Group>
      )}
      <Group opacity={goal}>
        <Path
          path="M-14 -79 L-16 -91 L-7 -85 L0 -96 L7 -85 L16 -91 L14 -79Z"
          color="#FFCE58"
        />
        <Circle cx={0} cy={-85} r={2.7} color="white" />
      </Group>
      <Group opacity={goal} transform={orbit}>
        {[0, 2, 4].map((a) => (
          <Path
            key={a}
            transform={[{ rotate: a }]}
            path="M58 -11 Q59 -1 68 0 Q59 1 58 11 Q57 1 48 0 Q57 -1 58 -11"
            color={a === 2 ? '#74A892' : '#EBC15E'}
          />
        ))}
      </Group>
    </Group>
  );
}
function Ripple({ i, time, play }: { i: number; time: N; play: N }) {
  const p = useDerivedValue(
    () => ((time.value - play.value + i * 650) % 1950) / 1950,
  );
  const transform = useDerivedValue(() => [{ scale: 0.62 + p.value * 1.6 }]);
  return (
    <Group
      transform={transform}
      opacity={useDerivedValue(() => (1 - p.value) * 0.6)}
    >
      <Oval
        x={-44}
        y={-9}
        width={88}
        height={18}
        style="stroke"
        strokeWidth={2}
        color="#E2F6FF"
      />
    </Group>
  );
}

const motifs = [
  'M0 8C-18 -4 -6 -13 0 -5C7 -13 17 -4 0 8Z',
  'M0 -12 Q2 -2 10 0 Q2 2 0 12 Q-2 2 -10 0 Q-2 -2 0 -12Z',
  'M-8 7 Q-10 -9 10 -9 Q10 9 -8 7Z',
  'M0 -4C-9 -16 -13 -1 -5 0C-15 8 -2 14 0 5C5 15 14 7 6 0C15 -6 4 -15 0 -4Z',
  'M0 -10 Q-14 7 0 9 Q14 7 0 -10Z',
  'M0 -11 L3 -4 L11 -3 L5 2 L7 10 L0 6 L-7 10 L-5 2 L-11 -3 L-3 -4Z',
  'M-3 -10 Q-7 5 10 5 A10 10 0 1 1 -3 -10Z',
  'M-10 5 Q-14 -3 -6 -4 Q0 -17 6 -4 Q16 -2 10 5Z',
  'M0 0 Q-17 -18 -9 1 Q-13 14 0 3 Q14 14 9 1 Q18 -18 0 0Z',
  'M-9 -3 L0 -10 L9 -3 L0 10Z',
];
const colors = [
  '#FF8799',
  '#FFD269',
  '#80CD9F',
  '#FFABBD',
  '#52BDE3',
  '#FFCB52',
  '#FFE896',
  '#ECFCFF',
  '#C6A2EF',
  '#84E0D8',
];
