import Constants from 'expo-constants';
import { SoundPressable as Pressable } from '../components/SoundPressable';
import {
  disablePush,
  enablePush,
  pushActive,
  testPush,
  unavailable,
  listenPush,
} from '../services/webPush';
import { saveCalendar } from '../utils/reminderCalendar';
import * as Location from 'expo-location';
import {
  exportBackup,
  pickBackup,
  BackupTooLarge,
} from '../services/backupFiles';
import { restoredState, type HydrationBackup } from '../utils/hydrationBackup';
import * as Clipboard from 'expo-clipboard';
import { DeveloperSupport } from '../components/DeveloperSupport';
import { supportReport } from '../utils/supportReport';
import { version } from '../../package.json';
import {
  isOffline,
  observeNetworkLabel,
  type NetworkLabel,
} from '../utils/network';
import { useState, useEffect, useCallback, type ReactNode } from 'react';
import {
  Alert,
  AppState,
  Linking,
  Platform,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { springs } from '../motion/springs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Gyroscope } from 'expo-sensors';
import notifee, {
  AuthorizationStatus,
  AndroidImportance,
  IOSNotificationSetting,
} from '@notifee/react-native';
import { liveActivityBridge } from '../native/liveActivity';
import {
  getExactAlarmPermissionState,
  openExactAlarmSettings,
  requestReminderPermission,
  REMINDER_CHANNEL_ID,
  testReminder,
  hasWidgetBridge,
} from '../services/notifications';
import { permissionLabel } from '../store/summary';
import { Chip } from '../components/Controls';
import {
  Header,
  Text,
  Icon,
  type IconName,
  row,
  Sheet,
} from '../components/Matte';
import { useHydrationStore } from '../store/hydrationStore';
import { matte } from '../theme/tokens';
import { useSippTheme } from '../theme/colors';
import { send } from '../services/export';
import {
  PRIVACY_POLICY_URL,
  SUPPORT_URL,
  SUPPORT_EMAIL,
  CONTACT_URL,
} from '../config/links';
const android = Platform.OS === 'android',
  ios = Platform.OS === 'ios';
const time = (v: string) => {
  const [h, m] = v.split(':');
  return (+h % 12 || 12) + ':' + m + (+h >= 12 ? ' PM' : ' AM');
};
const duration = (m: number) => (m % 60 ? m + 'm' : m / 60 + 'h');
function Group({ name, children }: { name: string; children: ReactNode }) {
  const t = useSippTheme();
  return (
    <View style={{ marginTop: 20 }}>
      <Text
        style={{
          marginLeft: 16,
          marginBottom: 7,
          fontSize: 13,
          color: t.inkMuted,
        }}
      >
        {name}
      </Text>
      <View
        style={{
          borderWidth: 1,
          borderColor: t.line,
          borderRadius: 18,
          paddingHorizontal: 15,
          backgroundColor: t.surface,
        }}
      >
        {children}
      </View>
    </View>
  );
}
function Toggle({
  label,
  active,
  enabled,
  toggle,
}: {
  label: string;
  active: boolean;
  enabled: boolean;
  toggle: (v: boolean) => void;
}) {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: withSpring(active ? 17 : 0, springs.snappy) }],
  }));
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: active, disabled: !enabled }}
      hitSlop={6}
      disabled={!enabled}
      onPress={() => toggle(!active)}
      style={{
        width: 43,
        height: 26,
        padding: 2,
        borderRadius: 16,
        backgroundColor: active ? '#4A8BAE' : '#B7C1C6',
      }}
    >
      <Animated.View
        style={[
          { width: 22, height: 22, borderRadius: 12, backgroundColor: 'white' },
          style,
        ]}
      />
    </Pressable>
  );
}
function Item({
  title,
  icon,
  hint,
  value,
  onPress,
  toggle,
  checked,
  status,
  last,
  danger,
  allow = true,
}: {
  title: string;
  icon?: IconName;
  hint?: string;
  value?: string;
  onPress?: () => void;
  toggle?: (v: boolean) => void;
  checked?: boolean;
  status?: boolean | null;
  last?: boolean;
  danger?: boolean;
  allow?: boolean;
}) {
  const t = useSippTheme();
  const [bg, fg] =
    status === null
      ? [t.surfaceRaised, t.inkMuted]
      : status
        ? matte.allowed
        : matte.action;
  return (
    <View
      style={{
        ...row,
        minHeight: hint ? 53 : 41,
        borderBottomWidth: last ? 0 : 1,
        borderColor: t.line,
        gap: 5,
      }}
    >
      <Pressable
        disabled={(!onPress && !toggle) || !allow}
        onPress={onPress ?? (() => toggle?.(!checked))}
        style={{ ...row, flex: 1, gap: 7, minHeight: 40, paddingVertical: 7 }}
      >
        {icon && <Icon name={icon} size={18} color={t.ink} />}
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 14.5, color: danger ? t.danger : t.ink }}>
            {title}
          </Text>
          {!!hint && (
            <Text style={{ color: t.inkMuted, fontSize: 12 }}>{hint}</Text>
          )}
        </View>
        {value && (
          <Text
            style={
              status === undefined
                ? { color: t.inkMuted, fontSize: 13.5 }
                : {
                    color: fg,
                    backgroundColor: bg,
                    fontSize: 12,
                    borderRadius: 13,
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                    overflow: 'hidden',
                  }
            }
          >
            {value}
          </Text>
        )}
        {!toggle && !danger && status === undefined && (
          <Text style={{ color: t.inkFaint, fontSize: 20 }}>›</Text>
        )}
      </Pressable>
      {toggle && (
        <Toggle
          label={title}
          active={!!checked}
          enabled={allow}
          toggle={toggle}
        />
      )}
    </View>
  );
}
function countLabel(count: number, noun: string) {
  return count + ' ' + noun + (count === 1 ? '' : 's');
}
function BackupSection() {
  const theme = useSippTheme();
  const [pending, setPending] = useState<HydrationBackup | null>(null);
  const [busy, setBusy] = useState<'export' | 'restore' | null>(null);
  const [message, setMessage] = useState('');
  const currentLogs = useHydrationStore((s) => s.logs.length);
  const currentVessels = useHydrationStore((s) => s.vessels.length);
  async function select(action: 'export' | 'restore') {
    if (busy) return;
    setBusy(action);
    setMessage('');
    try {
      if (action === 'export') await exportBackup();
      else setPending(await pickBackup());
    } catch (error) {
      setMessage(
        error instanceof BackupTooLarge
          ? 'Sipp backups must be 16 MB or smaller.'
          : action === 'restore'
            ? 'Unable to read a valid Sipp backup. Your data is unchanged.'
            : 'Unable to export. Check storage and sharing availability.',
      );
    } finally {
      setBusy(null);
    }
  }
  function restore() {
    if (!pending) return;
    try {
      useHydrationStore.setState(restoredState(pending));
      setMessage(
        'Backup restored. ' +
          countLabel(pending.logs.length, 'log') +
          ' and ' +
          countLabel(pending.vessels.length, 'vessel') +
          ' loaded.',
      );
    } catch {
      setMessage('Could not save your backup. Check available storage.');
    } finally {
      setPending(null);
    }
  }
  return (
    <>
      <Group name="DATA & BACKUP">
        <Item
          title="Export Backup (JSON)"
          hint="Save an unencrypted copy of your Sipp data"
          allow={!busy}
          onPress={() => void select('export')}
        />
        <Item
          title="Restore from Backup"
          allow={!busy}
          last
          onPress={() => void select('restore')}
        />
      </Group>
      {(busy || message) && (
        <Text
          style={{
            color: theme.inkMuted,
            fontSize: 13,
            paddingHorizontal: 12,
            marginTop: 8,
          }}
          accessibilityLiveRegion="polite"
        >
          {busy
            ? busy === 'export'
              ? 'Preparing backup…'
              : 'Opening backup…'
            : message}
        </Text>
      )}
      {pending && (
        <Sheet title="Restore from Backup" close={() => setPending(null)}>
          <Text style={{ fontSize: 16, fontWeight: '600' }}>
            Sipp · {pending.dayKey}
          </Text>
          <Text>
            {countLabel(pending.logs.length, 'log')} ·{' '}
            {countLabel(pending.vessels.length, 'vessel')} ·{' '}
            {pending.baseGoal.toLocaleString('en-US')} ml base goal
          </Text>
          <Text style={{ color: theme.inkMuted, lineHeight: 20 }}>
            This replaces your current {countLabel(currentLogs, 'log')},{' '}
            {countLabel(currentVessels, 'vessel')}, daily goals, reminders and
            preferences. Export your current data first to keep a copy.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={restore}
            style={{
              backgroundColor: theme.danger,
              padding: 15,
              borderRadius: 12,
            }}
          >
            <Text
              style={{
                color: theme.background,
                textAlign: 'center',
                fontWeight: '600',
              }}
            >
              Replace Sipp data
            </Text>
          </Pressable>
          <Chip label="Cancel" action={() => setPending(null)} />
        </Sheet>
      )}
    </>
  );
}
const initial = {
  notify: null as boolean | null,
  alertHint: '',
  background: null as boolean | null,
  exact: null as boolean | null,
  gyro: false,
  live: false,
};
function WebPushControls() {
  const t = useSippTheme();
  const [active, setActive] = useState(pushActive);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => listenPush(() => setActive(pushActive())), []);
  const problem = unavailable();
  async function run(action: () => Promise<void>, done: string) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      await action();
      setMessage(done);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={{ gap: 14 }}>
      <Text style={{ color: t.ink, lineHeight: 21 }}>
        Get alerts even when Sipp is closed. Enabling shares your browser push
        subscription, time zone, reminder schedule and pause time with Sipp on
        Cloudflare. No drinks or location are sent. Reopen within 30 days to
        keep alerts active.
      </Text>
      {!!problem && <Text style={{ color: t.inkMuted }}>{problem}</Text>}
      {active && !problem && (
        <Chip
          label="Test on this device"
          action={() =>
            void run(
              testPush,
              'Test sent to this device. Check notification settings and Focus if it did not appear.',
            )
          }
        />
      )}
      {(active || !problem) && (
        <Chip
          label={
            busy
              ? 'Updating…'
              : active
                ? 'Turn off Web Push'
                : 'Enable Web Push'
          }
          action={() =>
            void run(
              active ? disablePush : enablePush,
              active
                ? 'Web Push is off.'
                : 'Web Push is on. Remove duplicate Calendar alerts if needed.',
            )
          }
        />
      )}
      {!!message && (
        <Text accessibilityLiveRegion="polite" style={{ color: t.ink }}>
          {message}
        </Text>
      )}
    </View>
  );
}
export function SettingsScreen() {
  const theme = useSippTheme(),
    state = useHydrationStore(),
    r = state.reminders,
    top = useSafeAreaInsets().top;
  const [network, setNetwork] = useState<NetworkLabel>('Unavailable');
  const [device, update] = useState(initial),
    [modal, show] = useState(''),
    [notice, setNotice] = useState(''),
    [error, E] = useState(''),
    [draft, edit] = useState('');
  const refresh = useCallback(async () => {
    if (!android && !ios) return;
    const [settings, gyro, exact, background, live, channel] =
      await Promise.all([
        notifee.getNotificationSettings().catch(() => null),
        Gyroscope.isAvailableAsync().catch(() => false),
        getExactAlarmPermissionState().catch(() => null),
        android
          ? notifee
              .isBatteryOptimizationEnabled()
              .then((b) => !b)
              .catch(() => null)
          : liveActivityBridge.timeSensitive(),
        ios ? liveActivityBridge.isAvailable() : hasWidgetBridge(),
        android
          ? notifee.getChannel(REMINDER_CHANNEL_ID).catch(() => null)
          : null,
      ]);
    let alertHint = '';
    if (settings?.authorizationStatus === AuthorizationStatus.PROVISIONAL) {
      alertHint = 'Quiet delivery';
    } else if (
      settings?.authorizationStatus === AuthorizationStatus.AUTHORIZED
    ) {
      if (channel?.blocked) alertHint = 'Reminders blocked';
      else if (
        channel &&
        ((channel.importance ?? AndroidImportance.DEFAULT) <
          AndroidImportance.DEFAULT ||
          !(channel.soundURI || channel.sound))
      )
        alertHint = 'Sound off';
      else if (channel?.vibration === false) alertHint = 'Vibration off';
      else if (ios && settings.ios.sound === IOSNotificationSetting.DISABLED)
        alertHint = 'Sound off';
    }
    update({
      alertHint,
      notify: settings
        ? [
            AuthorizationStatus.AUTHORIZED,
            AuthorizationStatus.PROVISIONAL,
          ].includes(settings.authorizationStatus)
        : null,
      exact,
      background: background === null ? null : background && exact !== false,
      gyro,
      live,
    });
  }, []);
  useFocusEffect(
    useCallback(() => {
      let stop: (() => void) | undefined;
      function visible(active: boolean) {
        if (!active) {
          stop?.();
          stop = undefined;
          return;
        }
        stop ??= observeNetworkLabel(setNetwork);
        void refresh();
      }
      visible(!AppState.currentState || AppState.currentState === 'active');
      const sub = AppState.addEventListener('change', (a) =>
        visible(a === 'active'),
      );
      return () => {
        sub.remove();
        stop?.();
      };
    }, [refresh]),
  );
  function perform(task: () => Promise<unknown>) {
    E('');
    void task()
      .then(refresh)
      .catch(() => E('Open Sipp in system settings to change access.'));
  }
  async function preview(delayed = false) {
    setNotice('');
    try {
      if (!device.notify && !(await requestReminderPermission())) {
        setNotice('Allow notifications in system settings to test reminders.');
        return;
      }
      if (!device.notify && state.reminders.enabled)
        state.setReminderSettings({ enabled: true });
      await refresh();
      await testReminder(delayed);
      if (delayed)
        setNotice(
          'Lock your phone now. The test is scheduled for 30 seconds from now. Battery saver or silent mode can delay or mute it.',
        );
    } catch {
      setNotice(
        'Unable to play a test reminder. Check your notification settings.',
      );
    }
  }
  async function notify() {
    if (device.notify || !(await requestReminderPermission()))
      await (android
        ? notifee.openNotificationSettings(
            device.notify ? REMINDER_CHANNEL_ID : undefined,
          )
        : Linking.openSettings());
    else state.setReminderSettings({ enabled: true });
  }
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
  const report = supportReport(
    version,
    Platform.OS,
    device.notify,
    device.alertHint,
  );
  async function emailSupport(body = '') {
    const url = body
      ? CONTACT_URL + '&body=' + encodeURIComponent(body)
      : CONTACT_URL;
    setNotice('');
    try {
      // Keep the original tap gesture and allow composing a draft offline.
      if (Platform.OS === 'web') window.location.assign(url);
      else await Linking.openURL(url);
    } catch {
      setNotice(
        'No mail app opened. Copy the email address and paste it into your mail app.',
      );
    }
  }
  async function copyEmail() {
    const copied = await Clipboard.setStringAsync(SUPPORT_EMAIL).catch(
      () => false,
    );
    setNotice(copied ? 'Email address copied' : SUPPORT_EMAIL);
  }
  async function openPage(url: string) {
    setNotice('');
    const fallback =
      url === PRIVACY_POLICY_URL ? 'Privacy Policy' : 'Help & FAQ';
    if (await isOffline()) {
      show(fallback);
      return;
    }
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
      show(fallback);
    } finally {
      clearTimeout(timeout);
    }
  }
  const close = () => {
    setNotice('');
    show('');
  };
  const wake = modal === 'Wake',
    sleep = modal === 'Sleep';
  const goal = Number(draft);
  return (
    <ScrollView
      style={{ marginTop: top, backgroundColor: theme.background }}
      contentContainerStyle={{
        paddingHorizontal: 22,
        paddingTop: Math.max(55 - top, 10),
        width: '100%',
        maxWidth: 560,
        alignSelf: 'center',
        paddingBottom: 24,
      }}
    >
      <Header title="SETTINGS" />
      <Group name="DEVICE & PERMISSIONS">
        <Item
          title="Network Access"
          icon="network"
          value={network}
          status={network === 'Unavailable' ? null : network !== 'Offline'}
        />
        {Platform.OS !== 'web' && (
          <Item
            title="Notifications"
            icon="bell"
            hint={
              device.alertHint
                ? device.alertHint + ' · tap to change'
                : undefined
            }
            status={device.alertHint ? false : device.notify}
            value={
              device.alertHint
                ? 'Review'
                : permissionLabel(device.notify, 'Allowed', 'Turn On')
            }
            allow={ios || android}
            onPress={() => perform(notify)}
          />
        )}
        {(android || (ios && !Constants.expoConfig?.extra?.personalTeam)) && (
          <Item
            title={ios ? 'Time-Sensitive Alerts' : 'Background & Exact Alarms'}
            icon="battery"
            status={device.background}
            value={permissionLabel(
              device.background,
              ios ? 'Allowed' : 'Unrestricted',
              'Fix Now',
            )}
            allow={ios || android}
            onPress={() =>
              perform(() =>
                ios
                  ? Linking.openSettings()
                  : device.exact === false
                    ? openExactAlarmSettings()
                    : notifee.openBatteryOptimizationSettings(),
              )
            }
          />
        )}
        <Item
          title="Garden weather"
          hint="Share rounded location with Open-Meteo while Garden is open"
          icon="sprout"
          checked={state.gardenWeather}
          toggle={(enabled) => {
            if (!enabled) return state.setGardenWeather(false);
            perform(async () => {
              const result = await Location.requestForegroundPermissionsAsync();
              if (result.granted) state.setGardenWeather(true);
              else if (!result.canAskAgain) await Linking.openSettings();
            });
          }}
        />
        {Platform.OS !== 'web' && (
          <Item
            title="Motion & Gyroscope"
            hint="Liquid wave tilt"
            icon="motion"
            toggle={(v) => state.configure({ gyroEnabled: v })}
            allow={device.gyro}
            checked={device.gyro && state.gyroEnabled}
          />
        )}
        {Platform.OS !== 'web' && (
          <Item
            title="Live Activity & Widgets"
            icon="layers"
            allow={ios || device.live}
            toggle={(v) =>
              device.live
                ? state.configure({ liveEnabled: v })
                : perform(() => Linking.openSettings())
            }
            checked={state.liveEnabled && device.live}
          />
        )}
        {Platform.OS !== 'web' && (
          <Item
            title="Haptics"
            icon="motion"
            checked={state.hapticsEnabled}
            toggle={(v) => state.configure({ hapticsEnabled: v })}
          />
        )}
        <Item
          title="App sounds"
          hint="Water, Pip, garden, tabs and controls"
          icon="sound"
          last
          checked={state.soundEnabled}
          toggle={(v) => state.configure({ soundEnabled: v })}
        />
      </Group>
      <Group name="HYDRATION & SCHEDULE">
        <Item
          title="Daily Goal"
          value={state.baseGoal.toLocaleString('en-US') + ' ml'}
          onPress={() => {
            edit(String(state.baseGoal));
            show('Daily Goal');
          }}
        />
        <Item
          title="Wake & Sleep"
          value={time(r.quietHoursEnd) + ' – ' + time(r.quietHoursStart)}
          onPress={() => show('Wake & Sleep')}
        />
        <Item
          last
          title="Smart Reset Reminders"
          hint={Platform.OS === 'web' ? 'Resets after each drink' : undefined}
          value={
            !r.enabled
              ? 'Off'
              : device.notify === false
                ? 'Allow alerts'
                : 'Every ' + duration(r.intervalMinutes)
          }
          checked={r.enabled && device.notify !== false}
          onPress={() => show('Smart Reset Reminders')}
          toggle={(v) =>
            perform(async () => {
              if (v && !device.notify) {
                if ((android || ios) && !(await requestReminderPermission())) {
                  await Linking.openSettings();
                  return;
                }
              }
              state.configure({ smartResetOnLog: v });
              state.setReminderSettings({ enabled: v });
            })
          }
        />
      </Group>
      {Platform.OS === 'web' && (
        <Group name="WEB APP">
          <Item
            title="Web Push"
            hint="Background reminders & test alert"
            icon="bell"
            onPress={() => show('Web Push')}
          />
          <Item
            title="Install Sipp"
            hint="Home Screen & offline use"
            onPress={() => show('Install Sipp')}
          />
          <Item
            title="Calendar reminders"
            hint="Fixed alerts when Sipp is closed"
            onPress={() => show('Calendar reminders')}
          />
        </Group>
      )}
      <BackupSection />
      <Group name="DATA & PRIVACY">
        <Item
          title="Review diagnostics"
          onPress={() => {
            setNotice('');
            show('Review diagnostics');
          }}
        />
        <Item
          title="Export Data (CSV)"
          onPress={() => {
            E('');
            void send().catch(() => E('Unable to export on this device.'));
          }}
        />
        <Item
          title="Privacy Policy & Support"
          onPress={() => show('Privacy Policy & Support')}
        />
        <Item
          title="Reset All Data"
          danger
          last
          onPress={() =>
            Platform.OS === 'web'
              ? show('Reset All Data')
              : Alert.alert('Reset All Data?', message, [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Reset All Data',
                    style: 'destructive',
                    onPress: reset,
                  },
                ])
          }
        />
      </Group>
      <DeveloperSupport />
      <View
        style={{
          alignItems: 'center',
          gap: 4,
          paddingTop: 26,
          paddingBottom: 10,
        }}
      >
        <Text style={{ fontSize: 13, color: theme.inkMuted }}>
          Developed by Aryan Chauhan
        </Text>
        <Text style={{ fontSize: 12, color: theme.inkMuted }}>
          Sipp {version}
        </Text>
      </View>
      {!!error && <Text style={{ color: theme.danger }}>{error}</Text>}
      {!!modal && (
        <Sheet title={modal} close={close}>
          {modal === 'Web Push' && <WebPushControls />}
          {modal === 'Install Sipp' && (
            <Text style={{ color: theme.ink, lineHeight: 22 }}>
              On iPhone, open this page in Safari, tap Share, then Add to Home
              Screen. Choose Open as Web App if offered. On Android, use Install
              app in Chrome. Open it online once to cache the app. Export a
              backup before switching browsers or clearing site data. Restore it
              inside the installed app.
            </Text>
          )}
          {modal === 'Calendar reminders' && (
            <View style={{ gap: 14 }}>
              <Text style={{ color: theme.ink, lineHeight: 22 }}>
                {r.enabled
                  ? 'Daily from ' +
                    (r.quietHoursEnabled ? r.quietHoursEnd : '00:00') +
                    ' every ' +
                    r.intervalMinutes +
                    ' min outside quiet hours. Import the file into a separate calendar with alerts enabled. These fixed reminders cannot pause after logging or reaching your goal. Remove them in Calendar before importing a changed schedule.'
                  : 'Turn on Smart Reset Reminders to create a schedule.'}
              </Text>
              {r.enabled && (
                <Chip
                  label="Download calendar (.ics)"
                  action={() => saveCalendar(r)}
                />
              )}
            </View>
          )}
          {modal === 'Review diagnostics' && (
            <View style={{ gap: 14 }}>
              <Text style={{ color: theme.ink }}>
                Optional reminder report for {SUPPORT_EMAIL}. Your email address
                is visible to support if you send the draft. No hydration logs
                are included.
              </Text>
              <Text
                selectable
                style={{ color: theme.ink, lineHeight: 24, fontWeight: '600' }}
              >
                {report}
              </Text>
              <Chip
                label="Open email draft"
                action={() => void emailSupport(report)}
              />
              <Chip
                label="Copy report"
                action={() => {
                  void Clipboard.setStringAsync(report)
                    .then((ok) =>
                      setNotice(
                        ok ? 'Report copied' : 'Select the report to copy it.',
                      ),
                    )
                    .catch(() => setNotice('Select the report to copy it.'));
                }}
              />
              {!!notice && <Text style={{ color: theme.ink }}>{notice}</Text>}
            </View>
          )}
          {modal === 'Daily Goal' && (
            <>
              <TextInput
                accessibilityLabel="Daily goal in milliliters"
                style={{
                  fontVariant: ['tabular-nums'],
                  fontSize: 28,
                  color: theme.ink,
                  padding: 12,
                }}
                keyboardType="number-pad"
                value={draft}
                onChangeText={edit}
                selectTextOnFocus
              />
              {Number.isInteger(goal) && goal >= 500 && goal <= 10000 ? (
                <Chip
                  label="Save"
                  active
                  action={() => {
                    state.setDailyGoal(goal);
                    close();
                  }}
                />
              ) : (
                <Text>500 – 10,000 ml</Text>
              )}
            </>
          )}
          {modal === 'Wake & Sleep' && (
            <>
              <Item
                title="Wake"
                value={time(r.quietHoursEnd)}
                onPress={() => show('Wake')}
              />
              <Item
                title="Sleep"
                value={time(r.quietHoursStart)}
                onPress={() => show('Sleep')}
              />
            </>
          )}
          {(wake || sleep) &&
            Array.from(
              { length: 48 },
              (_, i) =>
                String(Math.floor(i / 2)).padStart(2, '0') +
                ':' +
                (i % 2 ? '30' : '00'),
            )
              .filter((v) => v !== (wake ? r.quietHoursStart : r.quietHoursEnd))
              .map((v) => (
                <Chip
                  key={v}
                  label={time(v)}
                  active={v === (wake ? r.quietHoursEnd : r.quietHoursStart)}
                  action={() => {
                    state.setReminderSettings({
                      [wake ? 'quietHoursEnd' : 'quietHoursStart']: v,
                      quietHoursEnabled: true,
                    });
                    show('Wake & Sleep');
                  }}
                />
              ))}
          {modal === 'Smart Reset Reminders' &&
            [30, 45, 60, 90, 120].map((n) => (
              <Chip
                key={n}
                label={'Every ' + duration(n)}
                active={n === r.intervalMinutes}
                action={() => {
                  state.setReminderSettings({ intervalMinutes: n });
                  close();
                }}
              />
            ))}
          {modal === 'Smart Reset Reminders' && (android || ios) && (
            <View style={{ gap: 10, marginTop: 6 }}>
              <Item
                title="Test reminder"
                icon="bell"
                onPress={() => void preview()}
              />
              <Item
                title="Test on lock screen · 30 sec"
                icon="bell"
                last
                onPress={() => void preview(true)}
              />
              <Text
                accessibilityLiveRegion="polite"
                style={{ color: theme.inkMuted, fontSize: 13, lineHeight: 18 }}
              >
                {notice ||
                  (device.alertHint &&
                    device.alertHint + ' · Check Notifications in Settings.') ||
                  'Plays once without changing your schedule. Sound and vibration follow your phone settings.'}
              </Text>
            </View>
          )}
          {modal === 'Privacy Policy & Support' && (
            <View>
              <Item
                title="Privacy Policy"
                onPress={() => void openPage(PRIVACY_POLICY_URL)}
              />
              <Item
                title="Help & FAQ"
                last
                onPress={() => void openPage(SUPPORT_URL)}
              />
            </View>
          )}
          {modal === 'Help & FAQ' && (
            <View style={{ gap: 10 }}>
              <Text style={{ fontWeight: '600' }}>Missing reminders?</Text>
              <Text>
                Allow notifications and check sound, vibration and quiet hours.
                Reminders pause when you reach your goal.
              </Text>
              <Text style={{ fontWeight: '600' }}>Moving to a new phone?</Text>
              <Text>
                Use Export Backup (JSON) in Settings. Choose Restore from Backup
                on your new phone.
              </Text>
            </View>
          )}
          {modal === 'Privacy Policy' && (
            <Text>
              Sipp stores your drinks, settings and goals on this device. Shared
              widgets and Live Activities can show your progress. Optional
              Garden weather sends rounded coordinates to Open-Meteo. Support
              receives your email address and any reviewed diagnostics only if
              you send an email. Optional Web Push shares a browser subscription
              and reminder schedule with Cloudflare. We do not track you or sell
              data. Export or reset your records in Settings. Backups and
              exported files are separate.
            </Text>
          )}
          {[
            'Privacy Policy & Support',
            'Privacy Policy',
            'Help & FAQ',
          ].includes(modal) && (
            <>
              <Pressable
                accessibilityRole="button"
                onPress={() => void emailSupport()}
                style={({ pressed }) => ({
                  ...row,
                  justifyContent: 'center',
                  gap: 9,
                  paddingVertical: 15,
                  borderRadius: 14,
                  backgroundColor: theme.ink,
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <Icon name="mail" size={19} color={theme.surface} />
                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: '600',
                    color: theme.surface,
                  }}
                >
                  Email support
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                style={{
                  ...row,
                  justifyContent: 'center',
                  gap: 7,
                  minHeight: 44,
                }}
                onPress={() => void copyEmail()}
              >
                <Icon name="copy" size={16} color={theme.accent} />
                <Text style={{ color: theme.accent }}>Copy email address</Text>
              </Pressable>
              {!!notice && (
                <Text
                  selectable
                  accessibilityLiveRegion="polite"
                  style={{
                    color: theme.inkMuted,
                    textAlign: 'center',
                    paddingBottom: 10,
                  }}
                >
                  {notice}
                </Text>
              )}
            </>
          )}
          {modal === 'Reset All Data' && (
            <>
              <Text>{message}</Text>
              <Chip label="Permanently delete" active action={reset} />
            </>
          )}
        </Sheet>
      )}
    </ScrollView>
  );
}
