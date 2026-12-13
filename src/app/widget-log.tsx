import { useEffect, useRef } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useHydrationStore } from '../store/hydrationStore';
import { useSippTheme } from '../theme/colors';

export default function WidgetLogRoute() {
  const { ml, source } = useLocalSearchParams<{
    ml?: string;
    source?: string;
  }>();
  const router = useRouter();
  const theme = useSippTheme();
  const consumed = useRef(false);

  useEffect(() => {
    if (consumed.current) return;
    consumed.current = true;

    const amountMl = Number(ml);
    if (
      useHydrationStore.getState().liveEnabled &&
      (source === 'android-widget' || source === 'live-activity') &&
      amountMl === 250
    ) {
      useHydrationStore.getState().addDrink('Water', amountMl);
    }
    router.replace('/');
  }, [ml, router, source]);

  return (
    <View style={[styles.page, { backgroundColor: theme.background }]}>
      <ActivityIndicator color={theme.accent} />
      <Text style={[styles.label, { color: theme.inkMuted }]}>
        Logging water…
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  label: { fontSize: 14, fontWeight: '600' },
});
