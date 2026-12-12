import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';

export interface SectionHeadingProps {
  title: string;
  aside: string;
}

export function SectionHeading({ title, aside }: SectionHeadingProps) {
  return (
    <View style={styles.row}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.aside}>{aside}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 13 },
  title: { color: colors.ink, fontSize: 18, fontWeight: '700' },
  aside: { color: colors.inkMuted, fontSize: 11, fontWeight: '500' },
});
