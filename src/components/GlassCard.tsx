import type { PropsWithChildren } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { useSippTheme } from '../theme/colors';

export function GlassCard({ children, style }: PropsWithChildren<{ style?: ViewStyle }>) {
  const theme = useSippTheme();
  return (
    <View style={[styles.shell, { borderColor: theme.glassBorder, backgroundColor: theme.glass }, style]}>
      <BlurView intensity={theme.mode === 'dark' ? 18 : 34} tint={theme.mode} style={StyleSheet.absoluteFill} />
      <View style={[styles.content, { backgroundColor: theme.glass }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { overflow: 'hidden', borderWidth: 1, borderRadius: 26 },
  content: { padding: 18 },
});
