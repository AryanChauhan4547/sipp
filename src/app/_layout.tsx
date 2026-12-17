import { SoundProvider } from '../components/SoundPressable';
import { useCue } from '../motion/useCue';
import { WebReminder } from '../components/WebReminder';
import { tick } from '../motion/feedback';
import Animated, {
  FadeIn,
  useReducedMotion,
  withTiming,
  Easing,
  useAnimatedStyle,
  useDerivedValue,
} from 'react-native-reanimated';
import { useEffect, useState } from 'react';
import { setAudioModeAsync } from 'expo-audio';
import { AppState, Platform, type AppStateStatus } from 'react-native';
import { Tabs, usePathname } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { useSippTheme } from '../theme/colors';
import {
  subscribeToForegroundNotificationActions,
  reconcileWidgets,
  initializeReminderAccess,
  subscribeToHydrationNotificationUpdates,
} from '../services/notifications';
import { subscribeToLiveActivityUpdates } from '../services/liveActivitySync';
import { useHydrationStore } from '../store/hydrationStore';

import { Icon, type IconName } from '../components/Matte';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function RootLayout() {
  useEffect(() => {
    if (Platform.OS === 'ios') {
      void setAudioModeAsync({
        playsInSilentMode: true,
        interruptionMode: 'mixWithOthers',
      }).catch(() => {});
    }
  }, []);
  const tabSound = useCue('tab');
  const reduced = useReducedMotion();
  const { bottom } = useSafeAreaInsets();
  const ready = useHydrationStore((s) => s.onboardingCompleted);
  useEffect(() => {
    if (!ready)
      useHydrationStore.getState().configure({ onboardingCompleted: true });
  }, [ready]);
  const theme = useSippTheme();
  useEffect(() => {
    let dayRefreshTimer: ReturnType<typeof setTimeout> | undefined;
    const scheduleDayRefresh = () => {
      if (dayRefreshTimer) clearTimeout(dayRefreshTimer);
      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        0,
        50,
      );
      dayRefreshTimer = setTimeout(
        () => {
          useHydrationStore.getState().refreshDay();
          scheduleDayRefresh();
        },
        Math.max(1, nextMidnight.getTime() - now.getTime()),
      );
    };
    const refreshOnForeground = (state: AppStateStatus) => {
      if (state === 'active') {
        useHydrationStore.getState().refreshDay();
        void initializeReminderAccess().catch(() => undefined);
        void reconcileWidgets(true).catch(() => {});
        scheduleDayRefresh();
      } else if (dayRefreshTimer) {
        clearTimeout(dayRefreshTimer);
        dayRefreshTimer = undefined;
      }
    };

    useHydrationStore.getState().refreshDay();
    scheduleDayRefresh();
    const appStateSubscription = AppState.addEventListener(
      'change',
      refreshOnForeground,
    );
    void reconcileWidgets().catch(() => {});
    const unsubscribeStore = subscribeToHydrationNotificationUpdates();
    const unsubscribeEvents = subscribeToForegroundNotificationActions();
    const unsubscribeLiveActivity = subscribeToLiveActivityUpdates();
    const prompt = setTimeout(
      () => void initializeReminderAccess().catch(() => undefined),
      900,
    );
    return () => {
      clearTimeout(prompt);
      unsubscribeStore();
      unsubscribeEvents();
      unsubscribeLiveActivity();
      appStateSubscription.remove();
      if (dayRefreshTimer) clearTimeout(dayRefreshTimer);
    };
  }, []);
  return (
    <SoundProvider>
      <GestureHandlerRootView
        style={{ flex: 1, backgroundColor: theme.background }}
      >
        <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />

        <Animated.View entering={FadeIn.duration(400)} style={{ flex: 1 }}>
          <Tabs
            screenListeners={({ navigation }) => ({
              tabPress: () => {
                if (!navigation.isFocused()) {
                  tabSound();
                  if (!reduced) tick();
                }
              },
            })}
            screenOptions={{
              headerShown: false,
              sceneStyle: { backgroundColor: theme.background },
              animation: reduced ? 'none' : 'shift',
              tabBarBackground: renderIndicator,
              transitionSpec: {
                animation: 'timing',
                config: { duration: reduced ? 0 : 245 },
              },
              tabBarActiveTintColor: theme.accent,
              tabBarInactiveTintColor: theme.inkFaint,
              tabBarHideOnKeyboard: true,
              tabBarShowLabel: false,
              tabBarStyle: {
                backgroundColor: theme.surface,
                borderTopColor: theme.line,
                borderTopWidth: 1,
                height: Math.max(64, 48 + bottom),
                paddingTop: 5,
                paddingBottom: Math.max(12, bottom),
              },
              tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
            }}
          >
            <Tabs.Screen
              name="index"
              options={{
                title: 'Today',
                tabBarIcon: ({ color, focused }) => (
                  <TabGlyph
                    name="drop"
                    focused={focused}
                    color={String(color)}
                  />
                ),
              }}
            />
            <Tabs.Screen
              name="garden"
              options={{
                title: 'Garden',
                tabBarIcon: ({ color, focused }) => (
                  <TabGlyph
                    name="sprout"
                    focused={focused}
                    color={String(color)}
                  />
                ),
              }}
            />
            <Tabs.Screen
              name="analytics"
              options={{
                title: 'Insights',
                tabBarIcon: ({ color, focused }) => (
                  <TabGlyph
                    name="clock"
                    focused={focused}
                    color={String(color)}
                  />
                ),
              }}
            />
            <Tabs.Screen
              name="settings"
              options={{
                title: 'Settings',
                tabBarIcon: ({ color, focused }) => (
                  <TabGlyph
                    name="gear"
                    focused={focused}
                    color={String(color)}
                  />
                ),
              }}
            />
            <Tabs.Screen name="widget-log" options={{ href: null }} />
          </Tabs>
        </Animated.View>
        <WebReminder />
      </GestureHandlerRootView>
    </SoundProvider>
  );
}
function TabGlyph({
  name,
  focused,
  color,
}: {
  name: IconName;
  focused: boolean;
  color: string;
}) {
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: withTiming(focused ? -1.5 : 0, { duration: 210 }) },
      { scale: withTiming(focused ? 1.09 : 1, { duration: 230 }) },
    ],
  }));
  return (
    <Animated.View style={style}>
      <Icon name={name} size={23} color={color} />
    </Animated.View>
  );
}

function renderIndicator() {
  return <TabIndicator />;
}
function TabIndicator() {
  const t = useSippTheme();
  const path = usePathname();
  const [width, setWidth] = useState(0);
  const index = Math.max(
    0,
    ['/', '/garden', '/analytics', '/settings'].indexOf(path),
  );
  // The leading edge travels faster, then the trailing edge catches up.
  // Both start from their current positions when a tap interrupts a slide.
  const lead = useDerivedValue(() =>
    withTiming(index, {
      duration: 300,
      easing: Easing.bezier(0.2, 0.8, 0.25, 1),
    }),
  );
  const trail = useDerivedValue(() =>
    withTiming(index, {
      duration: 340,
      easing: Easing.bezier(0.36, 0.6, 0.25, 1),
    }),
  );
  const style = useAnimatedStyle(() => {
    const span = Math.min(1, Math.abs(lead.value - trail.value) * 3);
    const center = ((lead.value + trail.value + 1) * width) / 8;
    return {
      transform: [
        { translateX: center - 27 },
        { scaleX: 1 + span * 0.34 },
        { scaleY: 1 - span * 0.09 },
      ],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={{ flex: 1, backgroundColor: t.surface }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {width > 0 && (
        <Animated.View
          style={[
            {
              width: 54,
              height: 36,
              borderRadius: 20,
              marginTop: 10,
              backgroundColor: t.accentSoft,
            },
            style,
          ]}
        />
      )}
    </Animated.View>
  );
}
