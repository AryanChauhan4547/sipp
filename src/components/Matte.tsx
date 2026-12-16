import { SoundPressable as Pressable } from '../components/SoundPressable';
import {
  Text as RNText,
  type TextProps,
  View,
  Modal,
  KeyboardAvoidingView,
  useWindowDimensions,
  Platform,
  ScrollView,
  StyleSheet,
} from 'react-native';
import {
  GestureHandlerRootView,
  GestureDetector,
  Gesture,
} from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useSippTheme } from '../theme/colors';
import { DRINK_CATALOG } from '../theme/tokens';
import type { Mix } from '../store/summary';
import { springs } from '../motion/springs';
import { useEffect, type ReactNode } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
export function Text({ style, ...props }: TextProps) {
  const t = useSippTheme();
  return (
    <RNText
      {...props}
      style={[{ color: t.ink, fontVariant: ['tabular-nums'] }, style]}
    />
  );
}
export const row = {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
} as const;
export function Header({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  const t = useSippTheme();
  return (
    <View style={row}>
      <View>
        <Text style={{ letterSpacing: 1.6, color: t.inkMuted, fontSize: 14 }}>
          SIPP
        </Text>
        <Text style={{ fontSize: 25, fontWeight: '700', letterSpacing: -0.35 }}>
          {title}
        </Text>
      </View>
      {children}
    </View>
  );
}
const icons = {
  sprout:
    'M12 21V14C12 8 16 4 22 4C22 10 18 14 12 14ZM12 17C12 11 8 8 2 8C2 14 6 17 12 17ZM6 21H18',
  glass:
    'M4 4Q12 1 20 4L17.5 20Q12 23 6.5 20ZM4 4Q12 7 20 4M6 11Q9 9 12 11T18 11',
  trash: 'M3 6H21M9 6V3H15V6M6 6L7 21H17L18 6M10 10V17M14 10V17',
  back: 'M15 5L8 12L15 19',
  pen: 'M4 16L16 4Q18 2 20 4T20 8L8 20L3 21ZM14 6L18 10',
  mail: 'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM3 7l9 6 9-6',
  chevron: 'M9 5L16 12L9 19',
  heart: 'M12 21 3.6 12.5A5.6 5.6 0 0 1 12 5.1a5.6 5.6 0 0 1 8.4 7.4Z',
  copy: 'M9 8h10q2 0 2 2v10q0 2-2 2H9q-2 0-2-2V10q0-2 2-2ZM16 5V4q0-2-2-2H5Q3 2 3 4v10q0 2 1 2',
  network:
    'M2 8Q12 0 22 8M5 12Q12 6 19 12M8 16Q12 12 16 16M11 20a1 1 0 1 0 2 0a1 1 0 1 0-2 0',
  close: 'M5 5L19 19M19 5L5 19',
  check: 'M4 12L10 18L21 6',
  plus: 'M12 3V21M3 12H21',
  drop: 'M12 2 C10 6 4 11 4 15 A8 8 0 0 0 20 15 C20 11 14 6 12 2Z',
  clock: 'M12 2a10 10 0 1 0 .01 0 M12 6v6l4 3',
  gear: 'M10 2h4l.6 2.6 2.5 1 2.3-1.2 2.2 3.5-2 1.9v4.4l2 1.9-2.2 3.5-2.3-1.2-2.5 1L14 22h-4l-.6-2.6-2.5-1-2.3 1.2-2.2-3.5 2-1.9V9.8l-2-1.9 2.2-3.5 2.3 1.2 2.5-1Z M12 8a4 4 0 1 0 .01 0',
  share: 'M8 9H4v13h16V9h-4M12 15V2M7 7l5-5 5 5',
  bell: 'M3 18h18l-2-4v-4a7 7 0 0 0-14 0v4ZM9 20q3 5 6 0',
  battery: 'M2 6h17v12H2z M22 10v4M5 9h8v6H5z',
  motion: 'M12 2a10 10 0 1 0 .01 0M16 7l-2 7-7 3 3-7Z',
  layers: 'M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
  sound: 'M8 3h8v18H8ZM5 7v10M2 9v6M19 7v10M22 9v6',
  fire: 'M6 10Q2 19 11 22C25 22 20 9 10 2Q13 10 8 14Z',
};
export type IconName = keyof typeof icons;
export function Icon({
  name,
  size = 21,
  color,
  fill = false,
}: {
  name: IconName;
  size?: number;
  color: string;
  fill?: boolean;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={icons[name]}
        stroke={color}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={fill ? color : 'none'}
      />
    </Svg>
  );
}
export function Legend({ mix, chart = false }: { mix: Mix; chart?: boolean }) {
  const t = useSippTheme();
  return (
    <View
      style={{
        ...row,
        justifyContent: chart ? 'flex-start' : 'flex-end',
        gap: chart ? 13 : 6,
        flexWrap: 'wrap',
      }}
    >
      {mix
        .filter((r) => r.ml)
        .map((r) => (
          <Text
            key={DRINK_CATALOG[r.type].label}
            style={{ fontSize: chart ? 12 : 11, color: t.inkMuted }}
          >
            <Text style={{ color: DRINK_CATALOG[r.type].color }}>● </Text>
            {DRINK_CATALOG[r.type].label}
          </Text>
        ))}
    </View>
  );
}
export function Sheet({
  title,
  close,
  children,
  footer,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const short = useWindowDimensions().height < 620;
  const t = useSippTheme(),
    insets = useSafeAreaInsets(),
    y = useSharedValue(0),
    entered = useSharedValue(0);
  useEffect(() => {
    entered.set(
      withTiming(1, { duration: 320, easing: Easing.bezier(0.22, 1, 0.36, 1) }),
    );
  }, [entered]);
  const drag = Gesture.Pan()
    .onUpdate((e) => {
      y.set(Math.max(0, e.translationY));
    })
    .onFinalize((e, ok) => {
      if (ok && (y.value > 80 || e.velocityY > 650)) runOnJS(close)();
      else y.set(withSpring(0, springs.sheet));
    });
  const backdrop = useAnimatedStyle(() => ({
    opacity: entered.value * Math.max(0, 1 - y.value / 300),
  }));
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, entered.value * 2),
    transform: [{ translateY: y.value + (1 - entered.value) * 116 }],
  }));
  return (
    <Modal transparent visible onRequestClose={close}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: '#16232B55' },
            backdrop,
          ]}
        />
        <KeyboardAvoidingView
          behavior={
            Platform.OS === 'ios'
              ? 'padding'
              : Platform.OS === 'android'
                ? 'height'
                : undefined
          }
          style={{
            flex: 1,
            justifyContent: 'flex-end',
            paddingTop: insets.top + 8,
          }}
        >
          <Pressable
            accessibilityLabel="Dismiss"
            style={{ flex: 1 }}
            onPress={close}
          />
          <Animated.View
            style={[
              {
                maxHeight: '96%',
                width: '100%',
                maxWidth: 560,
                alignSelf: 'center',
                backgroundColor: t.surface,
                borderTopLeftRadius: 22,
                borderTopRightRadius: 22,
                paddingBottom: Math.max(16, insets.bottom),
              },
              style,
            ]}
          >
            <GestureDetector gesture={drag}>
              <View
                style={{
                  paddingHorizontal: 18,
                  paddingTop: 8,
                  paddingBottom: 12,
                }}
              >
                <View
                  style={{
                    alignSelf: 'center',
                    backgroundColor: t.inkFaint,
                    width: 42,
                    height: 5,
                    borderRadius: 4,
                    opacity: 0.45,
                    marginBottom: 9,
                  }}
                />
                <View style={row}>
                  <Text style={{ fontWeight: '700', fontSize: 21, flex: 1 }}>
                    {title}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Close"
                    hitSlop={8}
                    onPress={close}
                    style={{
                      padding: 7,
                      borderRadius: 18,
                      backgroundColor: t.surfaceRaised,
                    }}
                  >
                    <Icon name="close" size={17} color={t.inkMuted} />
                  </Pressable>
                </View>
              </View>
            </GestureDetector>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              style={{ flexShrink: 1, flexGrow: 0 }}
              contentContainerStyle={{
                paddingHorizontal: 18,
                paddingVertical: 4,
                gap: short ? 8 : 13,
              }}
            >
              {children}
            </ScrollView>
            {footer && (
              <View style={{ paddingHorizontal: 18, paddingTop: 12 }}>
                {footer}
              </View>
            )}
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}
