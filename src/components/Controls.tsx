import { useSelectionSound } from './SoundPressable';
import { type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  type ViewStyle,
  type StyleProp,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Text, Icon } from './Matte';

import { useSippTheme } from '../theme/colors';
import { matte } from '../theme/tokens';
import { springs } from '../motion/springs';
// Short press-in followed by a longer, non-overshooting release.
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
export function MotionPressable({
  style,
  ...props
}: Omit<
  React.ComponentProps<typeof Pressable>,
  'style' | 'onPressIn' | 'onPressOut'
> & { style?: StyleProp<ViewStyle> }) {
  const scale = useSharedValue(1);
  const motion = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  return (
    <AnimatedPressable
      {...props}
      style={[style, motion]}
      onPressIn={() => scale.set(withTiming(0.965, { duration: 90 }))}
      onPressOut={() => scale.set(withTiming(1, { duration: 185 }))}
    />
  );
}

export function Choice({
  active = false,
  action,
  children,
  style,
  label,
}: {
  active?: boolean;
  action: () => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  label?: string;
}) {
  const select = useSelectionSound();
  const theme = useSippTheme();
  const base = StyleSheet.flatten(style);
  const fill =
    base?.backgroundColor ?? (active ? theme.accentSoft : theme.surface);
  const border =
    base?.borderColor ??
    (active ? theme.accent : theme.mode === 'light' ? '#CAD2D5' : theme.line);
  const motion = useAnimatedStyle(() => ({
    backgroundColor: withTiming(String(fill), { duration: 150 }),
    borderColor: withTiming(String(border), { duration: 150 }),
    transform: [{ scale: withSpring(active ? 1 : 0.985, springs.snappy) }],
  }));
  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      onPress={() => {
        action();
        select();
      }}
    >
      <Animated.View style={[styles.choice, style, motion]}>
        {children}
      </Animated.View>
    </MotionPressable>
  );
}
export function Chip({
  label,
  action,
  active = false,
}: {
  label: string;
  action: () => void;
  active?: boolean;
}) {
  return (
    <Choice action={action} active={active}>
      <Text style={styles.label}>{label}</Text>
    </Choice>
  );
}

export function Strip({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0, marginHorizontal: -18 }}
      contentContainerStyle={{
        paddingHorizontal: 18,
        paddingVertical: 2,
        gap: 8,
      }}
    >
      {children}
    </ScrollView>
  );
}

export function Action({
  label,
  onPress,
  primary = false,
  plus = false,
  danger = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  plus?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  const t = useSippTheme();
  return (
    <MotionPressable
      accessibilityRole="button"
      disabled={disabled}
      accessibilityState={{ disabled }}
      onPress={onPress}
      style={[
        styles.action,
        {
          flex: primary ? 1.6 : 1,
          flexDirection: 'row',
          gap: 6,
          opacity: disabled ? 0.48 : 1,
          borderColor: primary ? matte.slate : t.line,
          backgroundColor: primary ? matte.slate : t.surface,
        },
      ]}
    >
      {plus && <Icon name="plus" size={18} color="white" />}
      <Text
        style={{
          flexShrink: 1,
          fontSize: 15,
          fontWeight: '600',
          color: primary ? 'white' : danger ? t.danger : t.ink,
          textAlign: 'center',
        }}
      >
        {label}
      </Text>
    </MotionPressable>
  );
}

const styles = StyleSheet.create({
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 22,
    minHeight: 42,
    paddingHorizontal: 14,
  },
  label: { fontSize: 14, fontWeight: '500', textAlign: 'center' },
  action: {
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
  },
});
