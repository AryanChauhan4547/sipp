import { Pressable, View } from 'react-native';
import { Text, row } from './Matte';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  withSpring,
  runOnJS,
  useAnimatedStyle,
  useAnimatedReaction,
  type SharedValue,
} from 'react-native-reanimated';
import { springs } from '../motion/springs';
import { tick } from '../motion/feedback';
const steps = [150, 250, 500];
function NumberCell({
  index,
  pos,
  width,
}: {
  index: number;
  pos: SharedValue<number>;
  width: number;
}) {
  const style = useAnimatedStyle(() => {
    const dx = index - pos.value,
      d = Math.min(1, Math.abs(dx));
    return {
      opacity: Math.max(0, 1 - 0.32 * d - 2 * Math.max(0, Math.abs(dx) - 1)),
      transform: [{ translateX: dx * width }, { scale: 1 - d * 0.22 }],
    };
  });
  return (
    <Animated.Text
      style={[
        {
          position: 'absolute',
          color: 'white',
          fontSize: width * 0.37,
          fontWeight: '700',
          fontVariant: ['tabular-nums'],
          width,
          textAlign: 'center',
        },
        style,
      ]}
    >
      {steps[index]}
    </Animated.Text>
  );
}
export function VolumeDialer({
  width,
  onSelect,
}: {
  width: number;
  onSelect: (n: number) => void;
}) {
  const pos = useSharedValue(1),
    start = useSharedValue(1),
    cell = (width - 80) / 3;
  function snap(value: number) {
    'worklet';
    const n = Math.max(0, Math.min(steps.length - 1, Math.round(value)));
    pos.set(withSpring(n, springs.snappy));
    runOnJS(onSelect)(steps[n]);
  }
  useAnimatedReaction(
    () => Math.round(pos.value),
    (v, p) => {
      if (p !== null && p !== v) runOnJS(tick)();
    },
  );
  const pan = Gesture.Pan()
    .onStart(() => {
      start.value = pos.value;
    })
    .onUpdate((e) => {
      pos.set(
        Math.min(
          steps.length - 1,
          Math.max(0, start.value - e.translationX / cell),
        ),
      );
    })
    .onEnd((e) => snap(pos.value - (e.velocityX * 0.095) / cell));
  const arrow = (n: number) => (
    <Pressable
      accessibilityLabel={n < 0 ? 'Decrease volume' : 'Increase volume'}
      onPress={() => {
        const i = Math.max(
          0,
          Math.min(steps.length - 1, Math.round(pos.value) + n),
        );
        pos.set(withSpring(i, springs.snappy));
        onSelect(steps[i]);
      }}
      style={{ width: 40 }}
    >
      <Text style={{ color: '#DCEBF3', textAlign: 'center', fontSize: 39 }}>
        {n < 0 ? '‹' : '›'}
      </Text>
    </Pressable>
  );
  return (
    <View>
      <View style={row}>
        {arrow(-1)}
        <GestureDetector gesture={pan}>
          <View
            style={{
              flex: 1,
              height: 55,
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}
          >
            {steps.map((n, i) => (
              <NumberCell key={n} index={i} pos={pos} width={cell} />
            ))}
            {[-1, 1].map((d) => (
              <View
                key={d}
                style={{
                  position: 'absolute',
                  backgroundColor: '#FFFFFF66',
                  height: 32,
                  width: 1,
                  transform: [{ translateX: (d * cell) / 2 }],
                }}
              />
            ))}
          </View>
        </GestureDetector>
        {arrow(1)}
      </View>
      <Text style={{ textAlign: 'center', marginTop: 3, color: '#E9F4FA' }}>
        ml
      </Text>
    </View>
  );
}
