import { StyleSheet, Text, View } from 'react-native';
import { useSippTheme } from '../theme/colors';

export interface SectionHeadingProps {
  title: string;
  aside: string;
}

export function SectionHeading({ title, aside }: SectionHeadingProps) {
  const colors = useSippTheme();
  return (
    <View style={styles.row}>
      <Text style={[styles.title, { color: colors.ink }]}>{title}</Text>
      <Text style={[styles.aside, { color: colors.inkMuted }]}>{aside}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 13 },
  title: { fontSize: 18, fontWeight: '700' },
  aside: { fontSize: 11, fontWeight: '500' },
});
