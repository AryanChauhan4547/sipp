import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, ScrollView, View, Text, StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';
import * as Location from 'expo-location';
import {
  conditions,
  gardenSky,
  observedLabel,
  sceneWeather,
} from '../garden/weather';
import { monthly, berries } from '../garden/catalog';
import { gardenEvent } from '../garden/events';
import { growth } from '../garden/growth';
import { Canvas } from '../garden/Canvas';
import { sceneHTML } from '../garden/scene';
import { persistGardenSeed, useHydrationStore } from '../store/hydrationStore';
import { useSippTheme } from '../theme/colors';

function useGardenWeather(enabled: boolean, now: Date) {
  const [sky, setSky] = useState<
    (Awaited<ReturnType<typeof conditions>> & { at: number }) | null
  >(null);
  useEffect(() => {
    if (!enabled) {
      return;
    }
    let closed = false,
      controller: AbortController | undefined;
    async function refresh() {
      controller?.abort();
      const req = (controller = new AbortController());
      const timer = setTimeout(() => {
        req.abort();
        if (!closed) setSky(null);
      }, 18000);
      try {
        const permission = await Location.getForegroundPermissionsAsync();
        if (!permission.granted || closed) {
          if (!closed && !req.signal.aborted) setSky(null);
          return;
        }
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Lowest,
          mayShowUserSettingsDialog: false,
        });
        if (closed || req.signal.aborted) return;
        const current = await conditions(
          pos.coords.latitude,
          pos.coords.longitude,
          req.signal,
        );
        if (!closed && !req.signal.aborted)
          setSky({ ...current, at: Date.now() });
      } catch {
        if (!closed && !req.signal.aborted) setSky(null);
      } finally {
        clearTimeout(timer);
      }
    }
    void refresh();
    const interval = setInterval(refresh, 900000);
    return () => {
      closed = true;
      controller?.abort();
      clearInterval(interval);
    };
  }, [enabled]);
  return enabled && sky && now.getTime() - sky.at < 17 * 60000 ? sky : null;
}
export function GardenScreen() {
  const [active, setActive] = useState(false);
  useEffect(persistGardenSeed, []);
  useFocusEffect(
    useCallback(() => {
      function sync() {
        const visible = AppState.currentState === 'active';
        if (visible) useHydrationStore.getState().refreshDay();
        setActive(visible);
      }
      sync();
      const sub = AppState.addEventListener('change', sync);
      const poll = setInterval(sync, 30000);
      return () => {
        clearInterval(poll);
        sub.remove();
        setActive(false);
      };
    }, []),
  );
  return active ? <VisibleGarden /> : null;
}
function VisibleGarden() {
  const t = useSippTheme(),
    insets = useSafeAreaInsets(),
    reduced = useReducedMotion();
  const {
    gardenSeed,
    gardenWeather,
    dayKey,
    logs,
    goals,
    baseGoal,
    dailyGoalMl,
  } = useHydrationStore();
  const [now, setNow] = useState(() => new Date());
  const sky = useGardenWeather(gardenWeather, now);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function schedule() {
      timer = setTimeout(
        () => {
          setNow(new Date());
          schedule();
        },
        60000 - (Date.now() % 60000) + 30,
      );
    }
    schedule();
    return () => clearTimeout(timer);
  }, []);
  const eventData = gardenEvent(now, gardenSeed);
  const date = useMemo(() => new Date(dayKey + 'T12:00:00'), [dayKey]);
  const data = useMemo(
    () => growth(date, gardenSeed, logs, goals, baseGoal, dailyGoalMl),
    [date, gardenSeed, logs, goals, baseGoal, dailyGoalMl],
  );
  const { month, tree, berryId, target, progress, health } = data;
  const effect = sceneWeather(
    sky?.weather,
    eventData,
    gardenSky(now, gardenSeed),
  );
  const html = sceneHTML({
    dormant: data.dormant,
    thirsty: data.thirsty,
    stage: data.stage,
    reviving: data.reviving,
    eventData,
    month,
    tree,
    berryId,
    target,
    health,
    progress,
    reduced,
    weather: effect,
    forecast: sky?.forecast ?? null,
  });
  const muted = { color: t.inkMuted },
    ink = { color: t.ink };
  return (
    <ScrollView
      contentContainerStyle={{
        paddingTop: insets.top + 18,
        paddingHorizontal: 18,
        paddingBottom: 30,
        width: '100%',
        maxWidth: 510,
        alignSelf: 'center',
        gap: 14,
      }}
    >
      <View>
        <Text style={[styles.kicker, muted]}>
          SIPP /{' '}
          {date
            .toLocaleDateString('en-US', { day: 'numeric', month: 'long' })
            .toUpperCase()}
        </Text>
        <Text style={[styles.title, ink]}>Pip’s garden</Text>
      </View>
      <View
        style={{
          aspectRatio: 1,
          width: '100%',
          borderRadius: 26,
          overflow: 'hidden',
          backgroundColor: t.accentSoft,
        }}
      >
        <Canvas html={html} />
      </View>
      <View style={styles.row}>
        <Text style={[styles.name, ink]}>
          {data.ml.toLocaleString()} / {dailyGoalMl.toLocaleString()} ml
        </Text>
        <Text style={[muted, { flexShrink: 1, textAlign: 'right' }]}>
          {sky
            ? Math.round(sky.forecast.temperature_2m) +
              '°C · ' +
              observedLabel(sky.forecast)
            : 'Simulated · ' + effect}
        </Text>
      </View>
      {eventData && (
        <View
          style={{
            backgroundColor: t.accentSoft,
            borderRadius: 18,
            padding: 14,
            gap: 5,
          }}
        >
          <Text style={[styles.kicker, muted]}>
            {eventData.tier.toUpperCase()} GARDEN EVENT ·{' '}
            {eventData.stage.toUpperCase()}
          </Text>
          <View style={styles.row}>
            <Text style={[styles.name, ink, { flexShrink: 1 }]}>
              {eventData.name}
            </Text>
            <Text style={ink}>
              {data.dormant
                ? 'Wilted'
                : ['Thirsty', 'Hopeful', 'Steady', 'Playful', 'Celebrating'][
                    data.stage
                  ]}{' '}
              Pip
            </Text>
          </View>
        </View>
      )}
      <View style={styles.row}>
        {[
          {
            name: monthly[tree],
            label: 'MONTH',
            day: data.day,
            length: data.days,
            value: target,
            color: t.accent,
          },
          {
            name: berries[berryId],
            label: 'WEEK',
            day: data.weekDay,
            length: 7,
            value: progress,
            color: '#C47454',
          },
        ].map((p) => (
          <View
            key={p.label}
            style={[
              styles.card,
              { backgroundColor: t.surface, borderColor: t.line },
            ]}
          >
            <Text style={[styles.kicker, muted]}>
              {p.label} {p.day}/{p.length}
            </Text>
            <Text style={[styles.name, ink]}>{p.name}</Text>
            <View
              style={{ backgroundColor: t.line, height: 6, borderRadius: 4 }}
            >
              <View
                style={{
                  height: 6,
                  borderRadius: 4,
                  width: `${Math.min(100, p.value * 100)}%`,
                  backgroundColor: p.color,
                }}
              />
            </View>
            <Text style={muted}>{Math.round(p.value * 1000) / 10}% grown</Text>
          </View>
        ))}
      </View>
      <View style={[styles.row, { paddingHorizontal: 10 }]}>
        {data.week.map((value, i) => (
          <Animated.View
            key={i}
            entering={
              reduced ? undefined : FadeInUp.delay(55 * i).duration(380)
            }
            style={{ alignItems: 'center', gap: 5 }}
            accessibilityLabel={
              [
                'Monday',
                'Tuesday',
                'Wednesday',
                'Thursday',
                'Friday',
                'Saturday',
                'Sunday',
              ][i] +
              ' ' +
              Math.round(value * 100) +
              '%'
            }
          >
            <View
              style={{
                width: 28,
                height: 31,
                borderRadius: 15,
                justifyContent: 'flex-end',
                backgroundColor: t.accentSoft,
                overflow: 'hidden',
                borderWidth: i + 1 === data.weekDay ? 1 : 0,
                borderColor: t.accent,
              }}
            >
              <View
                style={{
                  backgroundColor: t.accent,
                  height: value > 0 ? Math.max(3, 31 * value) : 0,
                  borderRadius: 8,
                }}
              />
            </View>
            <Text
              style={{
                fontSize: 11,
                color: i + 1 === data.weekDay ? t.accent : t.inkMuted,
                fontWeight: '600',
              }}
            >
              {'MTWTFSS'[i]}
            </Text>
          </Animated.View>
        ))}
      </View>
      {data.archive.length > 0 && (
        <Text style={[styles.kicker, muted]}>MY ORCHARD</Text>
      )}
      {data.archive.map((a) => (
        <View key={a.month} style={styles.row}>
          <Text style={ink}>{a.name}</Text>
          <Text style={muted}>
            {a.month} · {a.growth}% grown
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  card: {
    flex: 1,
    alignSelf: 'stretch',
    gap: 10,
    padding: 14,
    borderRadius: 19,
    borderWidth: 1,
  },
  name: { fontSize: 17, fontWeight: '700' },
  title: { fontSize: 29, letterSpacing: -1, fontWeight: '700' },
  kicker: { fontSize: 11, fontWeight: '700', letterSpacing: 1.4 },
});
