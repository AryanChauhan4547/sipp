import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SectionHeading } from '../components/SectionHeading';
import { useHydrationStore } from '../store/hydrationStore';
import { colors } from '../theme/colors';

const QUICK_AMOUNTS = [150, 250, 350, 500] as const;

export function HomeScreen() {
  const [selectedAmount, setSelectedAmount] = useState<number>(250);
  const logs = useHydrationStore((state) => state.logs);
  const addDrink = useHydrationStore((state) => state.addDrink);
  const deleteLog = useHydrationStore((state) => state.deleteLog);
  const dailyGoalMl = useHydrationStore((state) => state.dailyGoalMl);
  const todayIntake = useHydrationStore((state) => state.getTodayIntake());
  const streak = useHydrationStore((state) => state.getStreak());
  const progress = Math.min(todayIntake / dailyGoalMl, 1);
  const todayLogs = useMemo(() => {
    const today = new Date().toDateString();
    return logs.filter((log) => new Date(log.loggedAt).toDateString() === today).slice(-4).reverse();
  }, [logs]);

  return (
    <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>YOUR DAILY RITUAL</Text>
          <Text style={styles.title}>A little better,{'\n'}sip by sip.</Text>
        </View>
        <View style={styles.streakPill}>
          <Text style={styles.streakIcon}>✦</Text>
          <Text style={styles.streakText}>{streak} day streak</Text>
        </View>
      </View>

      <View style={styles.progressCard}>
        <View style={styles.progressHeader}>
          <View>
            <Text style={styles.cardLabel}>TODAY'S HYDRATION</Text>
            <Text style={styles.amount}>{todayIntake.toLocaleString()}<Text style={styles.unit}> ml</Text></Text>
          </View>
          <View style={styles.goalBadge}><Text style={styles.goalText}>GOAL {dailyGoalMl.toLocaleString()}</Text></View>
        </View>
        <View style={styles.track}><View style={[styles.fill, { width: `${Math.max(progress * 100, 2)}%` }]} /></View>
        <View style={styles.progressFooter}>
          <Text style={styles.mutedText}>{Math.round(progress * 100)}% of your daily goal</Text>
          <Text style={styles.mutedText}>{Math.max(dailyGoalMl - todayIntake, 0).toLocaleString()} ml to go</Text>
        </View>
        <View style={styles.wave}><Text style={styles.waveText}>⌁</Text></View>
      </View>

      <SectionHeading title="Log a drink" aside="Choose your pour" />
      <View style={styles.amountChoices}>
        {QUICK_AMOUNTS.map((amount) => (
          <Pressable
            key={amount}
            accessibilityRole="button"
            accessibilityState={{ selected: selectedAmount === amount }}
            onPress={() => setSelectedAmount(amount)}
            style={[styles.amountChoice, selectedAmount === amount && styles.amountChoiceSelected]}
          >
            <Text style={[styles.amountChoiceText, selectedAmount === amount && styles.amountChoiceTextSelected]}>{amount}</Text>
            <Text style={[styles.choiceUnit, selectedAmount === amount && styles.amountChoiceTextSelected]}>ml</Text>
          </Pressable>
        ))}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => addDrink('Water', selectedAmount)}
        style={({ pressed }) => [styles.addButton, pressed && styles.buttonPressed]}
      >
        <Text style={styles.addButtonIcon}>＋</Text>
        <Text style={styles.addButtonText}>Add {selectedAmount} ml water</Text>
      </Pressable>

      <SectionHeading title="Recent sips" aside="Today" />
      {todayLogs.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Your glass is waiting</Text>
          <Text style={styles.emptyText}>Log your first drink and your daily progress will show up here.</Text>
        </View>
      ) : (
        todayLogs.map((log) => (
          <View style={styles.logRow} key={log.id}>
            <View style={styles.logIcon}><Text style={styles.drop}>◉</Text></View>
            <View style={styles.logDetails}>
              <Text style={styles.logTitle}>{log.drinkType}</Text>
              <Text style={styles.logTime}>{new Date(log.loggedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</Text>
            </View>
            <Text style={styles.logAmount}>+{log.hydrationMl} ml</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${log.amountMl} ml ${log.drinkType} log`} onPress={() => deleteLog(log.id)} hitSlop={12}>
              <Text style={styles.deleteIcon}>×</Text>
            </Pressable>
          </View>
        ))
      )}
      <Text style={styles.footer}>SMALL SIPS ADD UP</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 22, paddingTop: 22, paddingBottom: 42, backgroundColor: colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 },
  eyebrow: { color: colors.inkMuted, fontSize: 10, fontWeight: '700', letterSpacing: 1.3, marginBottom: 9 },
  title: { color: colors.ink, fontSize: 30, fontWeight: '700', lineHeight: 35, letterSpacing: -0.6 },
  streakPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF4DC', paddingHorizontal: 11, paddingVertical: 9, borderRadius: 18, marginTop: 5 },
  streakIcon: { color: '#C18A28', fontSize: 14, marginRight: 5 },
  streakText: { color: '#815C20', fontSize: 11, fontWeight: '700' },
  progressCard: { backgroundColor: colors.surface, borderRadius: 25, padding: 21, overflow: 'hidden', marginBottom: 29, borderWidth: 1, borderColor: colors.border },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardLabel: { color: colors.inkMuted, fontSize: 10, fontWeight: '700', letterSpacing: 1.05, marginBottom: 8 },
  amount: { color: colors.ink, fontSize: 39, fontWeight: '700', letterSpacing: -1.2 },
  unit: { color: colors.inkMuted, fontSize: 16, fontWeight: '500', letterSpacing: 0 },
  goalBadge: { backgroundColor: colors.surfaceMuted, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 12 },
  goalText: { color: colors.accentDark, fontSize: 9, fontWeight: '800', letterSpacing: 0.6 },
  track: { height: 9, backgroundColor: colors.surfaceMuted, borderRadius: 8, marginTop: 19, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.accent, borderRadius: 8 },
  progressFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  mutedText: { color: colors.inkMuted, fontSize: 11, fontWeight: '500' },
  wave: { position: 'absolute', right: 8, bottom: -53, opacity: 0.06 },
  waveText: { color: colors.accent, fontSize: 160, fontWeight: '700' },
  amountChoices: { flexDirection: 'row', gap: 9, marginBottom: 12 },
  amountChoice: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderRadius: 15, borderWidth: 1, borderColor: colors.border, height: 59 },
  amountChoiceSelected: { backgroundColor: colors.ink, borderColor: colors.ink },
  amountChoiceText: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  choiceUnit: { color: colors.inkMuted, fontSize: 9, marginTop: 1 },
  amountChoiceTextSelected: { color: colors.surface },
  addButton: { height: 56, borderRadius: 17, backgroundColor: colors.accent, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: 29 },
  buttonPressed: { opacity: 0.82 },
  addButtonIcon: { color: colors.surface, fontSize: 20, fontWeight: '500', marginRight: 9 },
  addButtonText: { color: colors.surface, fontSize: 14, fontWeight: '700' },
  emptyCard: { paddingHorizontal: 18, paddingVertical: 20, borderRadius: 17, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  emptyTitle: { color: colors.ink, fontSize: 14, fontWeight: '700', marginBottom: 5 },
  emptyText: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 },
  logRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 15, paddingHorizontal: 12, paddingVertical: 11, marginBottom: 8, borderWidth: 1, borderColor: colors.border },
  logIcon: { width: 34, height: 34, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  drop: { color: colors.accentDark, fontSize: 15 },
  logDetails: { flex: 1 },
  logTitle: { color: colors.ink, fontSize: 12, fontWeight: '700' },
  logTime: { color: colors.inkMuted, fontSize: 10, marginTop: 3 },
  logAmount: { color: colors.accentDark, fontSize: 12, fontWeight: '700', marginRight: 12 },
  deleteIcon: { color: colors.inkMuted, fontSize: 21, paddingHorizontal: 3 },
  footer: { color: colors.inkMuted, fontSize: 9, fontWeight: '700', letterSpacing: 1.7, textAlign: 'center', marginTop: 24 },
});
