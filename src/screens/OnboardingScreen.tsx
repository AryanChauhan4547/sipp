import { useState } from 'react';
import { ScrollView, Text, View, Platform } from 'react-native';
import Slider from '@react-native-community/slider';
import * as Haptics from 'expo-haptics';
import { Chip } from '../components/Controls';
import { useSippTheme } from '../theme/colors';
import { useHydrationStore } from '../store/hydrationStore';
import { estimate } from '../store/smart';
import { requestReminderPermission } from '../services/notifications';
export function OnboardingScreen() {
  const t = useSippTheme(),
    s = useHydrationStore();
  const [kg, K] = useState(70),
    [level, A] = useState(1),
    [wake, W] = useState(7),
    [sleep, S] = useState(22),
    [override, O] = useState<number>();
  const hour = (n: number) => String(n).padStart(2, '0') + ':00';
  const goal = override ?? estimate(kg, level, hour(wake), hour(sleep));
  const slider = (
    v: number,
    min: number,
    max: number,
    step: number,
    set: (n: number) => void,
  ) => (
    <Slider
      style={{ height: 40, width: '100%' }}
      value={v}
      minimumValue={min}
      maximumValue={max}
      step={step}
      minimumTrackTintColor={t.accent}
      thumbTintColor={t.accent}
      onValueChange={(n) => {
        if (set !== O) O(undefined);
        set(n);
        if (s.hapticsEnabled) void Haptics.selectionAsync().catch(() => {});
      }}
    />
  );
  const title = { color: t.ink, fontSize: 16, fontWeight: '600' as const };
  return (
    <ScrollView
      style={{ backgroundColor: t.background }}
      contentContainerStyle={{
        padding: 26,
        paddingTop: 68,
        gap: 14,
        maxWidth: 540,
        width: '100%',
        alignSelf: 'center',
      }}
    >
      <Text style={{ color: t.accent, letterSpacing: 3, fontWeight: '800' }}>
        SIPP / YOUR ROUTINE
      </Text>
      <Text style={{ ...title, fontSize: 34, letterSpacing: -1 }}>
        Find your rhythm.
      </Text>
      <Text style={title}>Weight · {kg} kg</Text>
      {slider(kg, 30, 200, 1, K)}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
        {['Light', 'Moderate', 'Active'].map((a, i) => (
          <Chip
            key={a}
            label={a}
            active={level === i}
            action={() => {
              A(i);
              O(undefined);
            }}
          />
        ))}
      </View>
      <Text style={title}>Wake · {hour(wake)}</Text>
      {slider(wake, 0, 23, 1, W)}
      <Text style={title}>Sleep · {hour(sleep)}</Text>
      {slider(sleep, 0, 23, 1, S)}
      <View
        style={{ backgroundColor: t.accentSoft, padding: 20, borderRadius: 24 }}
      >
        <Text style={{ color: t.accent }}>
          {override ? 'YOUR TARGET' : 'ESTIMATED DAILY TARGET'}
        </Text>
        <Text style={{ ...title, fontSize: 34 }}>{goal} ml</Text>
        {slider(goal, 500, 5000, 100, O)}
        <Text style={{ color: t.ink }}>
          Adjust to your needs. Your routine stays on this device.
        </Text>
      </View>
      {wake === sleep ? (
        <Text style={{ color: t.danger }}>
          Choose different wake and sleep hours.
        </Text>
      ) : (
        <Chip
          active
          label="Start tracking  →"
          action={() => {
            s.setDailyGoal(goal);
            s.setReminderSettings({
              quietHoursStart: hour(sleep),
              quietHoursEnd: hour(wake),
              enabled: false,
            });
            s.configure({
              weightKg: kg,
              activity: level,
              onboardingCompleted: true,
            });
            if (Platform.OS !== 'web')
              void requestReminderPermission()
                .then((enabled) => {
                  if (useHydrationStore.getState().onboardingCompleted)
                    s.setReminderSettings({ enabled });
                })
                .catch(() => {});
          }}
        />
      )}
    </ScrollView>
  );
}
