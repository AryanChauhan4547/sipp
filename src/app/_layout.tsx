import { OnboardingScreen } from '../screens/OnboardingScreen';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useEffect } from 'react';
import {
  AppState,
  Text,
  type AppStateStatus,
  type ColorValue,
} from 'react-native';
import { Tabs } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { useSippTheme } from '../theme/colors';
import {
  subscribeToForegroundNotificationActions,
  subscribeToHydrationNotificationUpdates,
} from '../services/notifications';
import { subscribeToLiveActivityUpdates } from '../services/liveActivitySync';
import { useHydrationStore } from '../store/hydrationStore';

export default function RootLayout() {
  const ready = useHydrationStore((s) => s.onboardingCompleted);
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
    const unsubscribeStore = subscribeToHydrationNotificationUpdates();
    const unsubscribeEvents = subscribeToForegroundNotificationActions();
    const unsubscribeLiveActivity = subscribeToLiveActivityUpdates();
    return () => {
      unsubscribeStore();
      unsubscribeEvents();
      unsubscribeLiveActivity();
      appStateSubscription.remove();
      if (dayRefreshTimer) clearTimeout(dayRefreshTimer);
    };
  }, []);
  return (
    <GestureHandlerRootView
      style={{ flex: 1, backgroundColor: theme.background }}
    >
      <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
      {ready ? (
        <Animated.View entering={FadeIn.duration(400)} style={{ flex: 1 }}>
          <Tabs
            screenOptions={{
              headerShown: false,
              tabBarActiveTintColor: theme.accent,
              tabBarInactiveTintColor: theme.inkFaint,
              tabBarHideOnKeyboard: true,
              tabBarStyle: {
                backgroundColor: theme.mode === 'dark' ? '#080A0A' : '#FFFFFF',
                borderTopColor: theme.line,
                borderTopWidth: 1,
                height: 76,
                paddingTop: 8,
                paddingBottom: 14,
              },
              tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
            }}
          >
            <Tabs.Screen
              name="index"
              options={{
                title: 'Today',
                tabBarIcon: ({ color }) => <TabGlyph glyph="◉" color={color} />,
              }}
            />
            <Tabs.Screen
              name="analytics"
              options={{
                title: 'Insights',
                tabBarIcon: ({ color }) => <TabGlyph glyph="▥" color={color} />,
              }}
            />
            <Tabs.Screen
              name="settings"
              options={{
                title: 'Settings',
                tabBarIcon: ({ color }) => <TabGlyph glyph="⌘" color={color} />,
              }}
            />
            <Tabs.Screen name="widget-log" options={{ href: null }} />
          </Tabs>
        </Animated.View>
      ) : (
        <OnboardingScreen />
      )}
    </GestureHandlerRootView>
  );
}

function TabGlyph({ glyph, color }: { glyph: string; color: ColorValue }) {
  return <Text style={{ color, fontSize: 18, lineHeight: 22 }}>{glyph}</Text>;
}
