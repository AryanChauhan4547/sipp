import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSippTheme } from '../theme/colors';

import type { SharedValue } from 'react-native-reanimated';
import { springs } from '../motion/springs';

interface RollingOdometerProps {
  value: number;
  suffix?: string;
  fontSize?: number;
  color?: string;
}

function RollingDigit({
  digit,
  height,
  color,
}: {
  digit: number;
  height: number;
  color: string;
}) {
  const offset = useSharedValue(digit * height);
  useEffect(() => {
    offset.value = withSpring(digit * height, {
      damping: 16,
      stiffness: 135,
      mass: 0.7,
    });
  }, [digit, height, offset]);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -offset.value }],
  }));
  return (
    <View style={{ height, overflow: 'hidden' }}>
      <Animated.View style={animatedStyle}>
        {Array.from({ length: 10 }, (_, number) => (
          <Text
            key={number}
            style={{
              height,
              color,
              fontSize: height * 0.82,
              lineHeight: height,
              fontWeight: '700',
              fontVariant: ['tabular-nums'],
            }}
          >
            {number}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

export function RollingOdometer({
  value,
  suffix = '',
  fontSize = 42,
  color,
}: RollingOdometerProps) {
  const theme = useSippTheme();
  const lineHeight = fontSize * 1.12;
  const digits = Math.max(0, Math.round(value)).toLocaleString('en-US');
  return (
    <View style={styles.row} accessibilityLabel={`${digits}${suffix}`}>
      {digits.split('').map((character, index) =>
        character === ',' ? (
          <Text
            key={`comma-${index}`}
            style={{
              color: color ?? theme.ink,
              fontSize: fontSize * 0.72,
              lineHeight,
              fontWeight: '600',
            }}
          >
            ,
          </Text>
        ) : (
          <RollingDigit
            key={`digit-${index}`}
            digit={Number(character)}
            height={lineHeight}
            color={color ?? theme.ink}
          />
        ),
      )}
      {suffix ? (
        <Text
          style={{
            color: color ?? theme.ink,
            fontSize: fontSize * 0.84,
            lineHeight,
            fontWeight: '600',
          }}
        >
          {suffix}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
});
type LiveProps = { value: SharedValue<number>; size: number; color: string };
function Column({ value, size, color, power }: { power: number } & LiveProps) {
  const height = size * 1.2,
    comma = power === -1;
  const box = useAnimatedStyle(() => ({
    width:
      value.value >= (comma ? 1000 : power === 0 ? 0 : 10 ** power)
        ? size * (comma ? 0.29 : 0.61)
        : 0,
  }));
  const motion = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: withSpring(
          -height * (Math.floor(value.value / 10 ** power) % 10),
          springs.tactile,
        ),
      },
    ],
  }));
  return (
    <Animated.View style={[box, { height, overflow: 'hidden' }]}>
      <Animated.View style={comma ? undefined : motion}>
        {Array.from({ length: comma ? 1 : 10 }, (_, i) => (
          <Text
            key={i}
            style={{
              width: size * 0.65,
              fontSize: size,
              lineHeight: height,
              height,
              color,
              fontWeight: '700',
              fontVariant: ['tabular-nums'],
            }}
          >
            {comma ? ',' : i}
          </Text>
        ))}
      </Animated.View>
    </Animated.View>
  );
}
export function LiveNumber(props: LiveProps & { suffix: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {(props.suffix === '%' ? [2, 1, 0] : [4, 3, -1, 2, 1, 0]).map((power) => (
        <Column key={power} power={power} {...props} />
      ))}
      <Text
        style={{
          color: props.color,
          fontWeight: '700',
          fontSize: props.size * 0.93,
        }}
      >
        {props.suffix}
      </Text>
    </View>
  );
}
