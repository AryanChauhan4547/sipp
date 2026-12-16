import { SoundPressable as Pressable } from '../components/SoundPressable';
import { useState, useEffect } from 'react';
import { Platform, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { Icon, Sheet, Text, row } from './Matte';
import { useSippTheme } from '../theme/colors';
import { tick } from '../motion/feedback';
import { openSupportUpi, payApps } from '../services/supportUpi';
import { SUPPORT_UPI } from '../config/links';

export function DeveloperSupport() {
  const t = useSippTheme();
  const [visible, setVisible] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Support the developer"
        accessibilityHint="Show Aryan’s UPI ID"
        accessibilityState={{ expanded: visible }}
        onPress={() => {
          tick();
          setVisible(true);
        }}
        style={({ pressed }) => ({
          ...row,
          gap: 12,
          marginTop: 24,
          padding: 16,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: t.line,
          backgroundColor: pressed ? t.surfaceRaised : t.surface,
        })}
      >
        <View
          style={{
            backgroundColor: t.accentSoft,
            borderRadius: 15,
            width: 40,
            height: 40,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="heart" size={21} color={t.accent} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ fontWeight: '700', fontSize: 16 }}>
            Support the developer
          </Text>
          <Text style={{ color: t.inkMuted, fontSize: 13, lineHeight: 18 }}>
            Leave Aryan a tip via UPI
          </Text>
        </View>
        <Icon name="chevron" color={t.inkFaint} size={18} />
      </Pressable>
      {visible && <SupportSheet close={() => setVisible(false)} />}
    </>
  );
}

function SupportSheet({ close }: { close: () => void }) {
  const t = useSippTheme();
  const [opening, setOpening] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [next, setNext] = useState(0);
  async function pay() {
    if (opening) return;
    setOpening(true);
    setUnavailable(false);
    tick();
    try {
      await openSupportUpi(next);
      if (Platform.OS === 'web') setNext((next + 1) % payApps.length);
    } catch {
      setUnavailable(true);
    } finally {
      setOpening(false);
    }
  }
  const [status, setStatus] = useState<'ready' | 'copied' | 'manual'>('ready');
  useEffect(() => {
    if (status !== 'copied') return;
    const id = setTimeout(() => setStatus('ready'), 2400);
    return () => clearTimeout(id);
  }, [status]);
  async function copy() {
    try {
      const ok = await Clipboard.setStringAsync(SUPPORT_UPI, {
        android: { isSensitive: true },
      });
      setStatus(ok ? 'copied' : 'manual');
      if (ok) tick();
    } catch {
      setStatus('manual');
    }
  }
  const copied = status === 'copied';
  return (
    <Sheet title="Support the developer" close={close}>
      <Animated.View
        entering={FadeIn.duration(240)}
        style={{
          padding: 18,
          gap: 12,
          alignItems: 'center',
          borderRadius: 18,
          backgroundColor: t.accentSoft,
        }}
      >
        <Icon name="heart" size={28} color={t.accent} fill />
        <Text style={{ color: t.ink, fontWeight: '500', fontSize: 14 }}>
          Aryan Chauhan · UPI ID
        </Text>
        <Text
          selectable
          style={{ fontWeight: '700', fontSize: 17, textAlign: 'center' }}
        >
          {SUPPORT_UPI}
        </Text>
        <View style={{ width: '100%', gap: 7 }}>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Pay via UPI"
            disabled={opening}
            onPress={() => void pay()}
            style={({ pressed }) => ({
              ...row,
              justifyContent: 'space-between',
              backgroundColor: t.surface,
              borderRadius: 14,
              padding: 14,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text style={{ color: t.ink, fontWeight: '600' }}>Pay via UPI</Text>
            <Icon name="chevron" color={t.accent} size={17} />
          </Pressable>
          {Platform.OS === 'web' && !unavailable && (
            <Text
              style={{ textAlign: 'center', fontSize: 13, color: t.inkMuted }}
            >
              Opens {payApps[next].name}. If it doesn’t open, tap again to try{' '}
              {payApps[(next + 1) % payApps.length].name}.
            </Text>
          )}
        </View>
      </Animated.View>
      <Text
        accessibilityLiveRegion="polite"
        style={{
          textAlign: 'center',
          fontSize: 13,
          lineHeight: 18,
          color: t.inkMuted,
        }}
      >
        {unavailable
          ? 'Couldn’t open a UPI app. Copy the ID and paste it into your payment app.'
          : 'Choose an amount and verify the recipient in your UPI app before paying.'}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Copy UPI ID"
        onPress={() => void copy()}
        style={({ pressed }) => ({
          backgroundColor: t.surface,
          borderWidth: 1,
          borderColor: t.line,
          borderRadius: 14,
          paddingVertical: 15,
          opacity: pressed ? 0.8 : 1,
          marginBottom: 6,
        })}
      >
        <Animated.View
          key={status}
          entering={FadeInDown.duration(165)}
          style={{ ...row, justifyContent: 'center', gap: 9 }}
        >
          <Icon name={copied ? 'check' : 'copy'} color={t.ink} size={18} />
          <Text
            accessibilityLiveRegion="polite"
            style={{ color: t.ink, fontSize: 16, fontWeight: '600' }}
          >
            {copied ? 'UPI ID copied' : 'Copy UPI ID'}
          </Text>
        </Animated.View>
      </Pressable>
      {status === 'manual' && (
        <Text
          accessibilityLiveRegion="polite"
          style={{ fontSize: 13, color: t.inkMuted }}
        >
          <Text selectable>{SUPPORT_UPI}</Text>
        </Text>
      )}
    </Sheet>
  );
}
