import { Chip, Vessels } from '../components/Controls';
import { send } from '../services/export';
import {
  Alert,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PRIVACY_POLICY_URL, SUPPORT_URL, CONTACT_URL } from '../config/links';

import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { GlassCard } from '../components/GlassCard';
import { useHydrationStore } from '../store/hydrationStore';
import { useSippTheme } from '../theme/colors';
import type { HydrationState } from '../store/hydrationStore';
import {
  getExactAlarmPermissionState,
  openExactAlarmSettings,
  requestReminderPermission,
} from '../services/notifications';

const INTERVALS = [30, 45, 60, 90, 120] as const;
type TimeKey = 'quietHoursStart' | 'quietHoursEnd';

export function SettingsScreen() {
  const theme = useSippTheme();
  const goal = useHydrationStore((state) => state.baseGoal);
  const reminders = useHydrationStore((state) => state.reminders);
  const setGoal = useHydrationStore((state) => state.setDailyGoal);
  const setReminders = useHydrationStore((state) => state.setReminderSettings);
  const setTheme = useHydrationStore((state) => state.setTheme);
  const preference = useHydrationStore((state) => state.theme);
  const [goalDraft, setGoalDraft] = useState(String(goal));
  const [timeTarget, setTimeTarget] = useState<TimeKey | null>(null);
  const [exactAlarmEnabled, setExactAlarmEnabled] = useState<boolean | null>(
    null,
  );
  const state = useHydrationStore();
  const [modal, show] = useState(''),
    [error, E] = useState('');
  const message =
    'Erase all local drinks, badges, vessels and settings? Shared copies and backups are separate.';
  function reset() {
    show('');
    void state
      .resetAllData()
      .catch(() =>
        Alert.alert(
          'Cleanup incomplete',
          'Check system notifications and widgets.',
        ),
      );
  }
  async function openPage(url: string) {
    E('');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(url, {
        method: 'HEAD',
        signal: controller.signal,
      });
      if (!response.ok) throw new Error('Page unavailable');
      await Linking.openURL(url);
    } catch {
      if (url === PRIVACY_POLICY_URL) return show('Privacy Policy');
      await Linking.openURL(CONTACT_URL).catch(() =>
        E('Email netflixmotapaisa@gmail.com for support.'),
      );
    } finally {
      clearTimeout(timeout);
    }
  }
  const goalValue = Number(goalDraft);
  const saveGoal = () => {
    if (Number.isFinite(goalValue) && goalValue >= 500 && goalValue <= 10000) {
      const nextGoal = Math.round(goalValue / 100) * 100;
      setGoal(nextGoal);
      setGoalDraft(String(nextGoal));
    } else {
      setGoalDraft(String(goal));
    }
  };
  const refreshExactAlarmPermission = useCallback(() => {
    if (Platform.OS === 'android') {
      void getExactAlarmPermissionState()
        .then(setExactAlarmEnabled)
        .catch(() => setExactAlarmEnabled(false));
    }
  }, []);
  useFocusEffect(refreshExactAlarmPermission);
  const changeRemindersEnabled = async (enabled: boolean) => {
    if (!enabled) {
      setReminders({ enabled: false });
      return;
    }
    const granted = await requestReminderPermission();
    setReminders({ enabled: granted });
  };

  return (
    <ScrollView
      style={[styles.page, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <Text style={[styles.eyebrow, { color: theme.accent }]}>
          MAKE IT YOURS
        </Text>
        <Text style={[styles.title, { color: theme.ink }]}>Settings</Text>
      </View>

      <Text style={[styles.section, { color: theme.inkMuted }]}>
        YOUR DAILY GOAL
      </Text>
      <GlassCard style={styles.card}>
        <View style={styles.goalHeader}>
          <View>
            <Text style={[styles.itemTitle, { color: theme.ink }]}>
              Daily hydration
            </Text>
            <Text style={[styles.itemHint, { color: theme.inkMuted }]}>
              A personal target that feels right
            </Text>
          </View>
          <Text style={[styles.goalUnit, { color: theme.accent }]}>ml</Text>
        </View>
        <View style={styles.goalInputRow}>
          <Pressable
            onPress={() => {
              const next = Math.max(500, goal - 250);
              setGoal(next);
              setGoalDraft(String(next));
            }}
            style={[
              styles.step,
              { backgroundColor: theme.surfaceRaised, borderColor: theme.line },
            ]}
          >
            <Text style={[styles.stepText, { color: theme.ink }]}>−</Text>
          </Pressable>
          <TextInput
            value={goalDraft}
            onChangeText={setGoalDraft}
            onBlur={saveGoal}
            onSubmitEditing={saveGoal}
            keyboardType="number-pad"
            returnKeyType="done"
            selectTextOnFocus
            style={[
              styles.goalInput,
              {
                color: theme.ink,
                backgroundColor: theme.surfaceRaised,
                borderColor: theme.line,
              },
            ]}
            accessibilityLabel="Daily goal in milliliters"
          />
          <Pressable
            onPress={() => {
              const next = Math.min(10000, goal + 250);
              setGoal(next);
              setGoalDraft(String(next));
            }}
            style={[
              styles.step,
              { backgroundColor: theme.surfaceRaised, borderColor: theme.line },
            ]}
          >
            <Text style={[styles.stepText, { color: theme.ink }]}>＋</Text>
          </Pressable>
        </View>
        <View style={styles.goalPresets}>
          {[2000, 2500, 3000, 3500].map((amount) => (
            <Pressable
              key={amount}
              onPress={() => {
                setGoal(amount);
                setGoalDraft(String(amount));
              }}
              style={[
                styles.preset,
                {
                  borderColor: goal === amount ? theme.accent : theme.line,
                  backgroundColor:
                    goal === amount ? theme.accentSoft : theme.surfaceRaised,
                },
              ]}
            >
              <Text
                style={[
                  styles.presetText,
                  { color: goal === amount ? theme.accent : theme.inkMuted },
                ]}
              >
                {amount / 1000}L
              </Text>
            </Pressable>
          ))}
        </View>
      </GlassCard>

      <Text style={[styles.section, { color: theme.inkMuted }]}>REMINDERS</Text>
      <GlassCard style={styles.card}>
        <SettingToggle
          title="Gentle reminders"
          hint="A little nudge through the day"
          value={reminders.enabled}
          onValueChange={(value) => {
            void changeRemindersEnabled(value);
          }}
        />
        {Platform.OS === 'android' && exactAlarmEnabled === false ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              void openExactAlarmSettings()
                .then(refreshExactAlarmPermission)
                .catch(() => E('Could not open alarm settings.'));
            }}
            style={[
              styles.exactAlarmPrompt,
              { backgroundColor: theme.accentSoft, borderColor: theme.line },
            ]}
          >
            <Text style={[styles.exactAlarmTitle, { color: theme.ink }]}>
              Allow precise reminders
            </Text>
            <Text style={[styles.itemHint, { color: theme.inkMuted }]}>
              Exact alarms are off. Sipp can still schedule approximate
              reminders; open Android settings to enable precise timing.
            </Text>
          </Pressable>
        ) : null}
        <View style={[styles.separator, { backgroundColor: theme.line }]} />
        <Text
          style={[styles.itemTitle, { color: theme.ink, marginBottom: 12 }]}
        >
          Remind me every
        </Text>
        <View style={styles.intervalRow}>
          {INTERVALS.map((minutes) => (
            <Pressable
              key={minutes}
              onPress={() => setReminders({ intervalMinutes: minutes })}
              style={[
                styles.interval,
                {
                  borderColor:
                    reminders.intervalMinutes === minutes
                      ? theme.accent
                      : theme.line,
                  backgroundColor:
                    reminders.intervalMinutes === minutes
                      ? theme.accentSoft
                      : theme.surfaceRaised,
                },
              ]}
            >
              <Text
                style={[
                  styles.intervalText,
                  {
                    color:
                      reminders.intervalMinutes === minutes
                        ? theme.accent
                        : theme.inkMuted,
                  },
                ]}
              >
                {minutes < 60 ? `${minutes}m` : `${minutes / 60}h`}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={[styles.separator, { backgroundColor: theme.line }]} />
        <SettingToggle
          title="Quiet hours"
          hint="Keep your evenings peaceful"
          value={reminders.quietHoursEnabled}
          onValueChange={(value) => setReminders({ quietHoursEnabled: value })}
        />
        <View style={styles.timeRow}>
          <TimeButton
            label="SLEEP"
            value={reminders.quietHoursStart}
            onPress={() => setTimeTarget('quietHoursStart')}
            disabled={false}
          />
          <Text style={[styles.timeDash, { color: theme.inkFaint }]}>—</Text>
          <TimeButton
            label="WAKE"
            value={reminders.quietHoursEnd}
            onPress={() => setTimeTarget('quietHoursEnd')}
            disabled={false}
          />
        </View>
        <View style={[styles.separator, { backgroundColor: theme.line }]} />
        <SettingToggle
          title="Pause at your goal"
          hint="Resume reminders tomorrow"
          value={reminders.autoPauseAtGoal}
          onValueChange={(value) => setReminders({ autoPauseAtGoal: value })}
        />
      </GlassCard>

      <Text style={[styles.section, { color: theme.inkMuted }]}>
        APPEARANCE
      </Text>
      <GlassCard style={styles.card}>
        <Text style={[styles.itemTitle, { color: theme.ink }]}>
          Choose your look
        </Text>
        <Text
          style={[styles.itemHint, { color: theme.inkMuted, marginTop: 4 }]}
        >
          Dark mode uses true OLED black
        </Text>
        <View
          style={[styles.themeRow, { backgroundColor: theme.surfaceRaised }]}
        >
          {(['light', 'dark', 'system'] as const).map((option) => (
            <Pressable
              key={option}
              onPress={() => setTheme(option)}
              style={[
                styles.themeOption,
                preference === option && { backgroundColor: theme.accent },
              ]}
            >
              <Text
                style={[
                  styles.themeIcon,
                  { color: preference === option ? '#FFFFFF' : theme.inkMuted },
                ]}
              >
                {option === 'light' ? '☼' : option === 'dark' ? '◐' : '◌'}
              </Text>
              <Text
                style={[
                  styles.themeText,
                  { color: preference === option ? '#FFFFFF' : theme.inkMuted },
                ]}
              >
                {option[0].toUpperCase() + option.slice(1)}
              </Text>
            </Pressable>
          ))}
        </View>
      </GlassCard>
      <GlassCard style={styles.card}>
        {(['smartResetOnLog', 'hapticsEnabled', 'soundEnabled'] as const).map(
          (k, i) => (
            <SettingToggle
              key={k}
              title={['Smart reset', 'Haptics', 'Water drop sound'][i]}
              hint={
                [
                  'Restart the reminder timer after logging',
                  'Feel each pour',
                  'Play when adding a drink',
                ][i]
              }
              value={state[k]}
              onValueChange={(value) => state.configure({ [k]: value })}
            />
          ),
        )}
        <Text style={{ color: theme.ink }}>
          Caffeine alert · hours before sleep
        </Text>
        <View style={{ flexDirection: 'row', gap: 4, marginVertical: 12 }}>
          {[4, 6, 7, 8, 10].map((n) => (
            <Chip
              key={n}
              active={state.caffeineHours === n}
              label={n + 'h'}
              action={() => state.configure({ caffeineHours: n })}
            />
          ))}
        </View>
        <Vessels />
      </GlassCard>
      <Text style={[styles.section, { color: theme.inkMuted }]}>
        DATA & PRIVACY
      </Text>
      <View style={{ gap: 8 }}>
        <Chip
          label="Export data · CSV"
          action={() => {
            E('');
            void send().catch(() => E('Unable to export on this device.'));
          }}
        />
        <Chip
          label="Privacy Policy"
          action={() => void openPage(PRIVACY_POLICY_URL)}
        />
        <Chip
          label="Support / Contact"
          action={() => void openPage(SUPPORT_URL)}
        />
        <Pressable
          accessibilityRole="button"
          style={{ padding: 15 }}
          onPress={() =>
            Platform.OS === 'web'
              ? show('Reset / Delete All Data')
              : Alert.alert('Reset / Delete All Data?', message, [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Delete all data',
                    style: 'destructive',
                    onPress: reset,
                  },
                ])
          }
        >
          <Text
            style={{
              color: theme.danger,
              textAlign: 'center',
              fontWeight: '700',
            }}
          >
            Reset / Delete All Data
          </Text>
        </Pressable>
        <Text style={{ color: theme.danger }}>{error}</Text>
      </View>
      <Modal
        transparent
        animationType="fade"
        visible={!!modal}
        onRequestClose={() => show('')}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: '#00132288',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <View
            style={{
              padding: 24,
              borderRadius: 24,
              backgroundColor: theme.surface,
              gap: 18,
            }}
          >
            <Text style={{ fontSize: 22, fontWeight: '700', color: theme.ink }}>
              {modal}
            </Text>
            {modal === 'Privacy Policy' ? (
              <Text style={{ color: theme.ink, lineHeight: 22 }}>
                Sipp stores your routine, weight, drinks and goals locally using
                MMKV. Widgets and Live Activities use local snapshots and iOS
                App Groups. Lock screens can show progress. Motion readings are
                not stored. Sipp collects, tracks and sells no personal data.
                You control CSV export and sharing. Reset removes local tracking
                data. Backups and exported copies are separate.
              </Text>
            ) : (
              <>
                <Text style={{ color: theme.ink }}>{message}</Text>
                <Chip label="Permanently delete" active action={reset} />
              </>
            )}
            <Chip label="Close" action={() => show('')} />
          </View>
        </View>
      </Modal>
      <Text style={[styles.footer, { color: theme.inkFaint }]}>
        SIPP · A BETTER WAY TO FEEL GOOD
      </Text>
      <TimePicker
        visible={timeTarget !== null}
        selected={timeTarget ? reminders[timeTarget] : '22:00'}
        onClose={() => setTimeTarget(null)}
        onSelect={(value) => {
          if (timeTarget)
            setReminders({ [timeTarget]: value } as Partial<
              HydrationState['reminders']
            >);
          setTimeTarget(null);
        }}
      />
    </ScrollView>
  );
}

function SettingToggle({
  title,
  hint,
  value,
  onValueChange,
}: {
  title: string;
  hint: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  const theme = useSippTheme();
  return (
    <View style={styles.toggleRow}>
      <View style={styles.toggleText}>
        <Text style={[styles.itemTitle, { color: theme.ink }]}>{title}</Text>
        <Text style={[styles.itemHint, { color: theme.inkMuted }]}>{hint}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: theme.line, true: theme.accent }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

function TimeButton({
  label,
  value,
  onPress,
  disabled,
}: {
  label: string;
  value: string;
  onPress: () => void;
  disabled: boolean;
}) {
  const theme = useSippTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.timeButton,
        {
          backgroundColor: theme.surfaceRaised,
          borderColor: theme.line,
          opacity: disabled ? 0.45 : 1,
        },
      ]}
    >
      <Text style={[styles.timeLabel, { color: theme.inkMuted }]}>{label}</Text>
      <Text style={[styles.timeValue, { color: theme.ink }]}>
        {formatTime(value)}
      </Text>
    </Pressable>
  );
}

function TimePicker({
  visible,
  selected,
  onClose,
  onSelect,
}: {
  visible: boolean;
  selected: string;
  onClose: () => void;
  onSelect: (value: string) => void;
}) {
  const theme = useSippTheme();
  const times = Array.from(
    { length: 48 },
    (_, index) =>
      `${String(Math.floor(index / 2)).padStart(2, '0')}:${index % 2 ? '30' : '00'}`,
  );
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalRoot}>
        <Pressable onPress={onClose} style={styles.scrim} />
        <View style={[styles.timeSheet, { backgroundColor: theme.surface }]}>
          <View style={styles.timeSheetTop}>
            <Text style={[styles.sheetTitle, { color: theme.ink }]}>
              Choose a time
            </Text>
            <Pressable onPress={onClose}>
              <Text style={[styles.sheetDone, { color: theme.accent }]}>
                Done
              </Text>
            </Pressable>
          </View>
          <ScrollView
            style={styles.timeOptions}
            showsVerticalScrollIndicator={false}
          >
            {times.map((time) => (
              <Pressable
                key={time}
                onPress={() => onSelect(time)}
                style={[
                  styles.timeOption,
                  selected === time && { backgroundColor: theme.accentSoft },
                ]}
              >
                <Text
                  style={[
                    styles.timeOptionText,
                    { color: selected === time ? theme.accent : theme.ink },
                  ]}
                >
                  {formatTime(time)}
                </Text>
                {selected === time ? (
                  <Text style={{ color: theme.accent }}>✓</Text>
                ) : null}
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function formatTime(time: string): string {
  const [rawHours, rawMinutes] = time.split(':').map(Number);
  const hour = rawHours % 12 || 12;
  return `${hour}:${String(rawMinutes).padStart(2, '0')} ${rawHours < 12 ? 'AM' : 'PM'}`;
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { paddingHorizontal: 22, paddingTop: 22, paddingBottom: 36 },
  header: { marginBottom: 23 },
  eyebrow: {
    fontSize: 10,
    letterSpacing: 1.7,
    fontWeight: '700',
    marginBottom: 6,
  },
  title: { fontSize: 32, fontWeight: '700', letterSpacing: -1.1 },
  section: {
    fontSize: 10,
    letterSpacing: 1.2,
    fontWeight: '700',
    marginLeft: 4,
    marginBottom: 9,
    marginTop: 7,
  },
  card: { marginBottom: 16 },
  goalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemTitle: { fontSize: 14, fontWeight: '600' },
  itemHint: { fontSize: 11, marginTop: 4 },
  goalUnit: { fontSize: 12, fontWeight: '700' },
  goalInputRow: {
    flexDirection: 'row',
    gap: 9,
    alignItems: 'center',
    marginTop: 17,
  },
  step: {
    width: 46,
    height: 48,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { fontSize: 21 },
  goalInput: {
    height: 48,
    borderRadius: 15,
    borderWidth: 1,
    flex: 1,
    textAlign: 'center',
    fontSize: 19,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  goalPresets: { flexDirection: 'row', gap: 7, marginTop: 12 },
  preset: {
    borderRadius: 11,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  presetText: { fontSize: 11, fontWeight: '600' },
  exactAlarmPrompt: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    marginTop: 12,
  },
  exactAlarmTitle: { fontSize: 12, fontWeight: '700', marginBottom: 4 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 49,
  },
  toggleText: { flex: 1, paddingRight: 8 },
  separator: { height: StyleSheet.hairlineWidth, marginVertical: 14 },
  intervalRow: { flexDirection: 'row', gap: 7 },
  interval: {
    flex: 1,
    height: 38,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  intervalText: { fontSize: 11, fontWeight: '700' },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 11,
  },
  timeButton: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  timeLabel: { fontSize: 9, fontWeight: '700', letterSpacing: 0.8 },
  timeValue: { marginTop: 5, fontSize: 15, fontWeight: '700' },
  timeDash: { fontSize: 16 },
  themeRow: {
    flexDirection: 'row',
    borderRadius: 16,
    padding: 4,
    marginTop: 17,
  },
  themeOption: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    paddingVertical: 10,
  },
  themeIcon: { fontSize: 15, marginBottom: 3 },
  themeText: { fontSize: 10, fontWeight: '600' },
  footer: {
    textAlign: 'center',
    marginTop: 10,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: '#0009' },
  timeSheet: {
    maxHeight: '72%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 23,
    paddingTop: 19,
    paddingBottom: 25,
  },
  timeSheetTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 13,
  },
  sheetTitle: { fontSize: 20, fontWeight: '700' },
  sheetDone: { fontSize: 14, fontWeight: '700', padding: 6 },
  timeOptions: { maxHeight: 470 },
  timeOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
  },
  timeOptionText: { fontSize: 14, fontWeight: '500' },
});
