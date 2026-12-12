import { useEffect } from 'react';
import { Tabs } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import type { ColorValue } from 'react-native';
import { Text } from 'react-native';
import { useSippTheme } from '../theme/colors';
import { subscribeToForegroundNotificationActions, subscribeToHydrationNotificationUpdates } from '../services/notifications';
import { subscribeToLiveActivityUpdates } from '../services/liveActivitySync';

export default function RootLayout() {
  const theme = useSippTheme();
  useEffect(() => {
    const unsubscribeStore = subscribeToHydrationNotificationUpdates();
    const unsubscribeEvents = subscribeToForegroundNotificationActions();
    const unsubscribeLiveActivity = subscribeToLiveActivityUpdates();
    return () => {
      unsubscribeStore();
      unsubscribeEvents();
      unsubscribeLiveActivity();
    };
  }, []);
  return <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.background }}>
    <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: theme.accent,
      tabBarInactiveTintColor: theme.inkFaint,
      tabBarHideOnKeyboard: true,
      tabBarStyle: { backgroundColor: theme.mode === 'dark' ? '#080A0A' : '#FFFFFF', borderTopColor: theme.line, borderTopWidth: 1, height: 76, paddingTop: 8, paddingBottom: 14 },
      tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Today', tabBarIcon: ({ color }) => <TabGlyph glyph="◉" color={color} /> }} />
      <Tabs.Screen name="analytics" options={{ title: 'Insights', tabBarIcon: ({ color }) => <TabGlyph glyph="▥" color={color} /> }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: ({ color }) => <TabGlyph glyph="⌘" color={color} /> }} />
    </Tabs>
  </GestureHandlerRootView>;
}

function TabGlyph({ glyph, color }: { glyph: string; color: ColorValue }) {
  return <Text style={{ color, fontSize: 18, lineHeight: 22 }}>{glyph}</Text>;
}
