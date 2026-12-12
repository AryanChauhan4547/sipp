import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSippTheme } from '../theme/colors';

interface RollingOdometerProps {
  value: number;
  suffix?: string;
  fontSize?: number;
  color?: string;
}

function RollingDigit({ digit, height, color }: { digit: number; height: number; color: string }) {
  const offset = useSharedValue(digit * height);
  useEffect(() => {
    offset.value = withSpring(digit * height, { damping: 16, stiffness: 135, mass: 0.7 });
  }, [digit, height, offset]);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -offset.value }] }));
  return (
    <View style={{ height, overflow: 'hidden' }}>
      <Animated.View style={animatedStyle}>
        {Array.from({ length: 10 }, (_, number) => (
          <Text key={number} style={{ height, color, fontSize: height * 0.82, lineHeight: height, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{number}</Text>
        ))}
      </Animated.View>
    </View>
  );
}

export function RollingOdometer({ value, suffix = '', fontSize = 42, color }: RollingOdometerProps) {
  const theme = useSippTheme();
  const lineHeight = fontSize * 1.12;
  const digits = Math.max(0, Math.round(value)).toLocaleString('en-US');
  return (
    <View style={styles.row} accessibilityLabel={`${digits}${suffix}`}>
      {digits.split('').map((character, index) => character === ',' ? (
        <Text key={`comma-${index}`} style={{ color: color ?? theme.ink, fontSize: fontSize * 0.72, lineHeight, fontWeight: '600' }}>,</Text>
      ) : (
        <RollingDigit key={`digit-${index}`} digit={Number(character)} height={lineHeight} color={color ?? theme.ink} />
      ))}
      {suffix ? <Text style={{ color: color ?? theme.ink, fontSize: fontSize * 0.45, lineHeight, fontWeight: '600' }}>{suffix}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center' } });
