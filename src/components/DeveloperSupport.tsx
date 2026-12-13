import { useState, useEffect } from 'react';
import { View, Pressable } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Icon, Text, row } from './Matte';
import { useSippTheme } from '../theme/colors';
import { tick } from '../motion/feedback';
import { SUPPORT_UPI } from '../config/links';

export function DeveloperSupport() {
  const t = useSippTheme();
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
  return (
    <View
      style={{
        marginTop: 24,
        padding: 16,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: t.line,
        backgroundColor: t.surface,
        gap: 13,
      }}
    >
      <View style={{ ...row, gap: 11 }}>
        <View
          style={{
            backgroundColor: t.accentSoft,
            borderRadius: 16,
            width: 40,
            height: 40,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="heart" size={21} color={t.accent} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text
            accessibilityRole="header"
            style={{ fontWeight: '700', fontSize: 16 }}
          >
            Support the developer
          </Text>
          <Text style={{ color: t.inkMuted, fontSize: 13, lineHeight: 18 }}>
            Leave Aryan a tip via UPI
          </Text>
        </View>
      </View>
      <View
        style={{
          ...row,
          borderRadius: 13,
          paddingLeft: 12,
          paddingRight: 4,
          paddingVertical: 5,
          backgroundColor: t.background,
          borderWidth: 1,
          borderColor: t.line,
          gap: 4,
        }}
      >
        <View style={{ flex: 1, gap: 3 }}>
          <Text
            style={{
              fontSize: 10,
              fontWeight: '700',
              letterSpacing: 1.2,
              color: t.inkMuted,
            }}
          >
            UPI ID
          </Text>
          <Text selectable style={{ fontWeight: '500', fontSize: 14 }}>
            {SUPPORT_UPI}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Copy UPI ID"
          onPress={() => void copy()}
          style={({ pressed }) => ({
            width: 44,
            height: 44,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Icon
            name={status === 'copied' ? 'check' : 'copy'}
            color={t.accent}
            size={21}
          />
        </Pressable>
      </View>
      {status !== 'ready' && (
        <Text
          accessibilityLiveRegion="polite"
          style={{ fontSize: 13, color: t.inkMuted }}
        >
          {status === 'copied'
            ? 'UPI ID copied'
            : 'Select the UPI ID above to copy it manually.'}
        </Text>
      )}
    </View>
  );
}
