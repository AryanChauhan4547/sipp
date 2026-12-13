import type { PropsWithChildren } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { useSippTheme } from '../theme/colors';

export function GlassCard({
  children,
  style,
}: PropsWithChildren<{ style?: ViewStyle }>) {
  const theme = useSippTheme();
  return (
    <View
      style={[
        styles.shell,
        { borderColor: theme.glassBorder, backgroundColor: theme.glass },
        style,
      ]}
    >
      <View style={[styles.content, { backgroundColor: theme.glass }]}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { overflow: 'hidden', borderWidth: 1, borderRadius: 18 },
  content: { padding: 14 },
});
