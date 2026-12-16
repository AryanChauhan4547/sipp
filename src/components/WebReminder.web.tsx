import { listenPush, pushActive, syncPush } from '../services/webPush';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Pressable, Text } from 'react-native';
import { useHydrationStore } from '../store/hydrationStore';

export function WebReminder() {
  const remote = useSyncExternalStore(listenPush, pushActive, () => false);
  useEffect(() => {
    const refresh = () => void syncPush(false);
    refresh();
    window.addEventListener('online', refresh);
    window.addEventListener('focus', refresh);
    const stop = useHydrationStore.subscribe((s, prev) => {
      if (
        s.logs !== prev.logs ||
        s.reminders !== prev.reminders ||
        s.dailyGoalMl !== prev.dailyGoalMl ||
        s.dayKey !== prev.dayKey
      )
        void syncPush(s.logs !== prev.logs && s.smartResetOnLog);
    });
    return () => {
      stop();
      window.removeEventListener('online', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  const interval = useHydrationStore((s) => s.reminders.intervalMinutes);
  const enabled = useHydrationStore((s) => s.reminders.enabled);
  const last = useHydrationStore((s) => s.logs.at(-1)?.id);
  return enabled && !remote ? <Timer key={last} interval={interval} /> : null;
}

function Timer({ interval }: { interval: number }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => {
      const state = useHydrationStore.getState();
      if (document.hidden || !state.shouldSendReminder()) return;
      setVisible(true);
      if (state.soundEnabled) {
        const audio = new Audio(require('../../assets/drop.wav'));
        void audio.play().catch(() => {});
      }
    }, interval * 60000);
    return () => clearInterval(timer);
  }, [interval]);
  if (!visible) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLiveRegion="polite"
      onPress={() => setVisible(false)}
      style={{
        position: 'absolute',
        top: 62,
        alignSelf: 'center',
        padding: 16,
        backgroundColor: '#183D51',
        borderRadius: 20,
      }}
    >
      <Text style={{ color: 'white', fontWeight: '600' }}>
        Time for a sip · Dismiss
      </Text>
    </Pressable>
  );
}
