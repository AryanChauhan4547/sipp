import {
  exportBackup,
  pickBackup,
  BackupTooLarge,
} from '../services/backupFiles';
import { restoredState, type HydrationBackup } from '../utils/hydrationBackup';
import { DeveloperSupport } from '../components/DeveloperSupport';
import { version } from '../../package.json';
import {
  isOffline,
  observeNetworkLabel,
  type NetworkLabel,
} from '../utils/network';
import { useState, useCallback, type ReactNode } from 'react';
import {
  Alert,
  AppState,
  Linking,
  Platform,
  Pressable,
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
import notifee, { AuthorizationStatus } from '@notifee/react-native';
import { liveActivityBridge } from '../native/liveActivity';
import {
  getExactAlarmPermissionState,
  openExactAlarmSettings,
  requestReminderPermission,
  hasWidgetBridge,
} from '../services/notifications';
import { permissionLabel } from '../store/summary';
import { Chip, Vessels } from '../components/Controls';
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
          {hint && (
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
  background: null as boolean | null,
  exact: null as boolean | null,
  gyro: false,
  live: false,
};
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
    const [settings, gyro, exact, background, live] = await Promise.all([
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
    ]);
    update({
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
  async function notify() {
    if (device.notify || !(await requestReminderPermission()))
      await (android
        ? notifee.openNotificationSettings()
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
  async function openPage(url: string) {
    setNotice('');
    if (await isOffline()) {
      setNotice(
        'You’re offline. Connect to Wi-Fi or mobile data to open this link.',
      );
      if (url === PRIVACY_POLICY_URL) show('Privacy Policy');
      return;
    }
    if (url === CONTACT_URL) {
      try {
        await Linking.openURL(CONTACT_URL);
      } catch {
        setNotice('No email app available. Write to ' + SUPPORT_EMAIL + '.');
      }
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
      if (url === PRIVACY_POLICY_URL) show('Privacy Policy');
      else setNotice('Support page unavailable. You can email us below.');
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
        <Item
          title="Notifications"
          icon="bell"
          status={device.notify}
          value={permissionLabel(device.notify, 'Allowed', 'Turn On')}
          allow={ios || android}
          onPress={() => perform(notify)}
        />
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
        <Item
          title="Motion & Gyroscope"
          hint="Liquid wave tilt"
          icon="motion"
          toggle={(v) => state.configure({ gyroEnabled: v })}
          allow={device.gyro}
          checked={device.gyro && state.gyroEnabled}
        />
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
        <Item
          title="Haptics & Sound"
          icon="sound"
          last
          checked={state.hapticsEnabled || state.soundEnabled}
          toggle={(v) =>
            state.configure({ hapticsEnabled: v, soundEnabled: v })
          }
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
          title="Smart Reset Reminders"
          value={'Every ' + duration(r.intervalMinutes)}
          checked={r.enabled && state.smartResetOnLog}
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
        <Vessels
          trigger={(open) => (
            <Item
              title="My Vessels"
              value={state.vessels.length + ' saved'}
              last
              onPress={open}
            />
          )}
        />
      </Group>
      <BackupSection />
      <Group name="DATA & PRIVACY">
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
          {modal === 'Privacy Policy & Support' && (
            <>
              <Chip
                label="Privacy Policy"
                action={() => void openPage(PRIVACY_POLICY_URL)}
              />
              <Chip label="Support" action={() => void openPage(SUPPORT_URL)} />
            </>
          )}
          {modal === 'Privacy Policy' && (
            <Text>
              Sipp stores your drinks, settings and goals on this device. Shared
              widgets and Live Activities can show your progress. We do not
              collect, track or sell personal data. Export or reset your records
              in Settings. Backups and exported files are separate.
            </Text>
          )}
          {(modal === 'Privacy Policy & Support' ||
            modal === 'Privacy Policy') && (
            <>
              {!!notice && (
                <Text
                  accessibilityLiveRegion="polite"
                  style={{ color: theme.inkMuted }}
                >
                  {notice}
                </Text>
              )}
              <Pressable
                accessibilityRole="link"
                style={{ paddingVertical: 12 }}
                onPress={() => void openPage(CONTACT_URL)}
              >
                <Text
                  selectable
                  style={{ textAlign: 'center', color: theme.accent }}
                >
                  {SUPPORT_EMAIL}
                </Text>
              </Pressable>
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
