import {
  Group,
  Path,
  Circle,
  Oval,
  RadialGradient,
  vec,
} from '@shopify/react-native-skia';
import {
  useDerivedValue,
  useSharedValue,
  useAnimatedReaction,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { mood } from '../store/summary';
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
  const face = useDerivedValue(() =>
    mood(progress.value, time.value - play.value < 1200),
  );
  const thirsty = useDerivedValue(() => Number(face.value === 'thirsty')),
    happy = useDerivedValue(() => Number(face.value === 'happy')),
    goal = useDerivedValue(() => Number(face.value === 'goal')),
    playful = useDerivedValue(() => Number(face.value === 'playful'));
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
    { translateX: x.value },
    {
      translateY:
        y.value +
        3 * Math.sin(time.value * 0.004 * (thirsty.value ? 0.7 : 1)) -
        goal.value * 12 * Math.abs(Math.sin(time.value * 0.005)),
    },
    { rotate: angle.value },
    { scaleX: scale * (1 + 0.18 * squish.value) },
    { scaleY: scale * (1 - 0.16 * squish.value) },
  ]);
  const orbit = useDerivedValue(() => [
    { translateY: -55 },
    { rotate: time.value * 0.0007 },
  ]);
  const cheeks = useDerivedValue(() => happy.value + goal.value);
  const grin = useDerivedValue(() => goal.value + playful.value);
  const splash = useDerivedValue(
    () => happy.value * 0.78 + playful.value + goal.value,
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
      {[-24, 24].map((cx) => (
        <Oval
          key={cx}
          x={cx - 6}
          y={-34}
          width={12}
          height={7}
          color="#F2B8BA"
        />
      ))}
      <Group transform={eyes}>
        <Group opacity={thirsty}>
          {[-15, 15].map((cx) => (
            <Group key={cx}>
              <Circle cx={cx} cy={-42} r={7.5} color={ink} />
              <Circle cx={cx - 2} cy={-45} r={3} color="white" />
              <Circle cx={cx + 3} cy={-39} r={1.5} color="white" />
            </Group>
          ))}
          <Path
            path="M-22 -53 Q-16 -53 -13 -57 M22 -53 Q16 -53 13 -57"
            color={ink}
            style="stroke"
            strokeWidth={2.5}
            strokeCap="round"
          />
        </Group>
        <Group opacity={playful}>
          <Circle cx={-16} cy={-42} r={6} color={ink} />
          <Circle cx={-18} cy={-44} r={2} color="white" />
          <Path
            path="M22 -47 L12 -42 L22 -40"
            style="stroke"
            color={ink}
            strokeWidth={3}
            strokeCap="round"
            strokeJoin="round"
          />
        </Group>
        <Group opacity={cheeks}>
          <Path
            path="M-22 -40 Q-17 -52 -11 -40 M11 -40 Q17 -52 22 -40"
            style="stroke"
            strokeWidth={3.3}
            color={ink}
            strokeCap="round"
          />
        </Group>
      </Group>
      <Group opacity={thirsty}>
        <Path
          path="M-6 -26 Q0 -33 6 -26"
          color={ink}
          style="stroke"
          strokeCap="round"
          strokeWidth={3}
        />
        <Path path="M29 -31 Q20 -16 29 -16 Q38 -16 29 -31" color="#6097B9" />
        <Circle cx={29} cy={-21} r={3} color="#DBF5FF" />
      </Group>
      <Path
        opacity={happy}
        path="M-9 -32 Q0 -21 9 -32"
        color={ink}
        style="stroke"
        strokeWidth={3}
        strokeCap="round"
      />
      <Group opacity={grin}>
        <Path
          path="M-11 -34 Q0 -32 11 -34 Q8 -16 0 -21 Q-9 -20 -11 -34"
          color={ink}
        />
        <Oval x={-6} y={-27} width={12} height={5} color="#F0A2A6" />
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
