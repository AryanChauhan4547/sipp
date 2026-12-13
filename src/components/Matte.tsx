import {
  Text as RNText,
  type TextProps,
  View,
  Pressable,
  Modal,
  ScrollView,
} from 'react-native';
import {
  GestureHandlerRootView,
  GestureDetector,
  Gesture,
} from 'react-native-gesture-handler';
import Animated, {
  SlideInDown,
  runOnJS,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useSippTheme } from '../theme/colors';
import { DRINK_CATALOG } from '../theme/tokens';
import type { Mix } from '../store/summary';
import { springs } from '../motion/springs';
import type { ReactNode } from 'react';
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
            key={r.type}
            style={{ fontSize: chart ? 12 : 11, color: t.inkMuted }}
          >
            <Text style={{ color: DRINK_CATALOG[r.type].color }}>● </Text>
            {r.type}
          </Text>
        ))}
    </View>
  );
}
export function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const t = useSippTheme(),
    y = useSharedValue(0);
  const drag = Gesture.Pan()
    .onUpdate((e) => {
      y.value = Math.max(0, e.translationY);
    })
    .onEnd((e) => {
      if (y.value > 80 || e.velocityY > 650) runOnJS(close)();
      else y.value = withSpring(0, springs.snappy);
    });
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }],
  }));
  return (
    <Modal transparent visible onRequestClose={close}>
      <GestureHandlerRootView
        style={{
          flex: 1,
          backgroundColor: '#16232B55',
          justifyContent: 'flex-end',
        }}
      >
        <Pressable
          accessibilityLabel="Dismiss"
          style={{ flex: 1 }}
          onPress={close}
        />
        <Animated.View
          entering={SlideInDown.springify().damping(22)}
          style={{ maxHeight: '83%' }}
        >
          <Animated.View
            style={[
              {
                maxHeight: '100%',
                backgroundColor: t.surface,
                borderTopLeftRadius: 26,
                borderTopRightRadius: 26,
                padding: 22,
                paddingBottom: 36,
              },
              style,
            ]}
          >
            <GestureDetector gesture={drag}>
              <View style={{ ...row, paddingBottom: 18 }}>
                <Text style={{ fontWeight: '700', fontSize: 21 }}>{title}</Text>
                <Pressable hitSlop={12} onPress={close}>
                  <Text style={{ fontSize: 23 }}>×</Text>
                </Pressable>
              </View>
            </GestureDetector>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 14 }}
            >
              {children}
            </ScrollView>
          </Animated.View>
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}
