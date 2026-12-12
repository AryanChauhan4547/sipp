import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { DRINK_TYPES, getLocalDateKey, type DrinkType } from '../store/hydrationMath';
import { useHydrationStore } from '../store/hydrationStore';
import { DRINK_GRADIENTS, useSippTheme } from '../theme/colors';
import { LiquidHeroCanvas } from '../components/LiquidHeroCanvas';
import { RollingOdometer } from '../components/RollingOdometer';

const DRINKS = Object.keys(DRINK_TYPES) as DrinkType[];

export function HomeScreen() {
  const theme = useSippTheme();
  const intake = useHydrationStore((state) => state.getTodayIntake());
  const dayKey = useHydrationStore((state) => state.dayKey);
  const goal = useHydrationStore((state) => state.dailyGoalMl);
  const streak = useHydrationStore((state) => state.getStreak());
  const earnedMilestones = useHydrationStore((state) => state.earnedMilestones);
  const addDrink = useHydrationStore((state) => state.addDrink);
  const reminders = useHydrationStore((state) => state.reminders);
  const [drink, setDrink] = useState<DrinkType>('Water');
  const [customVisible, setCustomVisible] = useState(false);
  const [bubbleKey, setBubbleKey] = useState(0);
  const [celebrationKey, setCelebrationKey] = useState(0);
  const [newReward, setNewReward] = useState<number | null>(null);
  const previousIntake = useRef(intake);
  const announcedMilestone = useRef(earnedMilestones.at(-1) ?? 0);
  const latestMilestone = earnedMilestones.at(-1) ?? 0;
  const percentage = Math.round((intake / goal) * 100);
  const colors = DRINK_GRADIENTS[drink];

  useEffect(() => {
    if (intake > previousIntake.current && drink === 'Water') setBubbleKey((key) => key + 1);
    if (previousIntake.current < goal && intake >= goal) {
      setCelebrationKey((key) => key + 1);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    previousIntake.current = intake;
  }, [drink, goal, intake]);

  useEffect(() => {
    if (latestMilestone <= announcedMilestone.current) return undefined;
    announcedMilestone.current = latestMilestone;
    setNewReward(latestMilestone);
    const timeout = setTimeout(() => setNewReward(null), 7000);
    return () => clearTimeout(timeout);
  }, [latestMilestone]);

  const add = (amount: number) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    addDrink(drink, amount);
  };

  const bottomLogs = useHydrationStore((state) => state.logs);
  const latest = useMemo(() => bottomLogs.filter((log) => getLocalDateKey(new Date(log.loggedAt)) === dayKey).slice(-2).reverse(), [bottomLogs, dayKey]);

  return (
    <View style={[styles.page, { backgroundColor: theme.background }]}>
      <LiquidHeroCanvas progress={intake / goal} colors={colors} bubbleKey={bubbleKey} celebrationKey={celebrationKey} />
      <View style={styles.top}>
        <View>
          <Text style={[styles.eyebrow, { color: theme.mode === 'dark' ? '#C4E3DC' : '#58736E' }]}>TODAY · {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }).toUpperCase()}</Text>
          <Text style={[styles.greeting, { color: theme.ink }]}>Stay in your flow.</Text>
        </View>
        <View style={[styles.streakPill, { borderColor: theme.glassBorder, backgroundColor: theme.glass }]}>
          <Text style={styles.streakEmoji}>✦</Text><Text style={[styles.streakText, { color: theme.ink }]}>{streak} day streak</Text>
        </View>
      </View>

      <View style={styles.heroMetric}>
        <RollingOdometer value={intake} suffix=" ml" fontSize={58} color={theme.mode === 'dark' ? '#F1FFFC' : '#123B37'} />
        <View style={styles.goalLine}>
          <Text style={{ color: theme.mode === 'dark' ? '#D3ECE6' : '#365E59' }}>of </Text>
          <RollingOdometer value={goal} suffix=" ml" fontSize={14} color={theme.mode === 'dark' ? '#D3ECE6' : '#365E59'} />
          <Text style={{ color: theme.mode === 'dark' ? '#D3ECE6' : '#365E59' }}> daily goal</Text>
        </View>
        <View style={[styles.percentPill, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}>
          <RollingOdometer value={percentage} suffix="%" fontSize={22} color={theme.ink} />
          <Text style={[styles.percentCaption, { color: theme.inkMuted }]}>{percentage >= 100 ? 'goal reached' : 'of your goal'}</Text>
        </View>
      </View>

      <View style={styles.dock}>
        {newReward !== null ? <View style={[styles.rewardToast, { backgroundColor: theme.surface, borderColor: theme.accent }]}>
          <Text style={styles.rewardGlyph}>🎁</Text>
          <View style={styles.rewardCopy}><Text style={[styles.rewardTitle, { color: theme.ink }]}>{newReward}-day gift unlocked</Text><Text style={[styles.rewardSubtitle, { color: theme.inkMuted }]}>Your Sipp streak badge is ready.</Text></View>
          <Pressable onPress={() => setNewReward(null)} accessibilityRole="button" accessibilityLabel="Dismiss streak reward"><Text style={[styles.rewardDismiss, { color: theme.inkMuted }]}>✕</Text></Pressable>
        </View> : null}
        <View style={[styles.recentStatus, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}>
          <Text numberOfLines={1} style={[styles.recent, { color: theme.ink }]}>{reminders.autoPauseAtGoal && percentage >= 100 ? 'You’re all set · reminders paused until tomorrow' : latest.length > 0 ? latest.map((item) => `${item.drinkType} ${item.amountMl} ml`).join('   ·   ') : 'A little sip goes a long way'}</Text>
        </View>
        <View style={styles.quickRow}>
          <Pressable onPress={() => add(250)} style={({ pressed }) => [styles.quickButton, styles.quickSecondary, { borderColor: theme.glassBorder, backgroundColor: theme.glass, transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
            <Text style={[styles.quickLabel, { color: theme.ink }]}>+250<Text style={[styles.quickUnit, { color: theme.inkMuted }]}> ml</Text></Text>
          </Pressable>
          <Pressable onPress={() => add(500)} style={({ pressed }) => [styles.quickButton, styles.quickPrimary, { backgroundColor: theme.mode === 'dark' ? '#DDF9F0' : '#123F39', transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
            <Text style={[styles.quickLabel, { color: theme.mode === 'dark' ? '#0A3029' : '#FFFFFF' }]}>+500<Text style={[styles.quickUnit, { color: theme.mode === 'dark' ? '#40776B' : '#BDE6DA' }]}> ml</Text></Text>
          </Pressable>
          <Pressable onPress={() => setCustomVisible(true)} style={({ pressed }) => [styles.customButton, { borderColor: theme.glassBorder, backgroundColor: theme.glass, transform: [{ scale: pressed ? 0.96 : 1 }] }]} accessibilityLabel="Choose custom drink amount">
            <Text style={[styles.customPlus, { color: theme.ink }]}>＋</Text>
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.drinkRow}>
          {DRINKS.map((type) => {
            const selected = drink === type;
            return <Pressable key={type} onPress={() => { setDrink(type); void Haptics.selectionAsync(); }} style={[styles.drinkChip, { borderColor: selected ? colors[0] : theme.glassBorder, backgroundColor: selected ? `${colors[0]}25` : theme.glass }]}>
              <View style={[styles.drinkDot, { backgroundColor: DRINK_GRADIENTS[type][0] }]} />
              <Text style={[styles.drinkName, { color: theme.ink }]}>{type}</Text>
            </Pressable>;
          })}
        </ScrollView>
      </View>
      <CustomAmountSheet visible={customVisible} onClose={() => setCustomVisible(false)} onAdd={(amount) => { add(amount); setCustomVisible(false); }} />
    </View>
  );
}

function CustomAmountSheet({ visible, onClose, onAdd }: { visible: boolean; onClose: () => void; onAdd: (amount: number) => void }) {
  const theme = useSippTheme();
  const [amount, setAmount] = useState(350);
  const position = useSharedValue(350);
  const trackWidth = useSharedValue(252);
  const previousStep = useSharedValue(3);
  const tick = (step: number) => { if (step !== previousStep.value) { previousStep.value = step; void Haptics.selectionAsync(); } };
  const gesture = Gesture.Pan().onChange((event) => {
    const next = Math.max(100, Math.min(1000, position.value + event.changeX * (900 / trackWidth.value)));
    position.value = next;
    const step = Math.round(next / 50);
    runOnJS(setAmount)(step * 50);
    runOnJS(tick)(step);
  }).onEnd(() => {
    const snapped = Math.round(position.value / 50) * 50;
    position.value = withSpring(snapped);
    runOnJS(setAmount)(snapped);
  });
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: ((position.value - 100) / 900) * trackWidth.value }] }));
  const setSteppedAmount = (next: number) => { setAmount(next); position.value = withSpring(next); };

  return <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
    <View style={styles.modalRoot}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.line }]}>
        <View style={[styles.sheetHandle, { backgroundColor: theme.inkFaint }]} />
        <View style={styles.sheetHeader}><Text style={[styles.sheetTitle, { color: theme.ink }]}>Make it yours</Text><Pressable onPress={onClose}><Text style={[styles.close, { color: theme.inkMuted }]}>✕</Text></Pressable></View>
        <Text style={[styles.sheetSubtitle, { color: theme.inkMuted }]}>Drag to choose your pour</Text>
        <View style={styles.amountCenter}><Text style={[styles.amountValue, { color: theme.ink }]}>{amount}</Text><Text style={[styles.amountUnit, { color: theme.inkMuted }]}> ml</Text></View>
        <GestureDetector gesture={gesture}>
          <View onLayout={(event) => { trackWidth.value = event.nativeEvent.layout.width; }} style={[styles.sliderTrack, { backgroundColor: theme.line }]}>
            <View style={[styles.sliderProgress, { width: `${((amount - 100) / 900) * 100}%`, backgroundColor: theme.accent }]} />
            <Animated.View style={[styles.sliderThumb, { backgroundColor: theme.surface, borderColor: theme.accent }, thumbStyle]} />
          </View>
        </GestureDetector>
        <View style={styles.sliderLabels}><Text style={[styles.sliderLabel, { color: theme.inkMuted }]}>100 ml</Text><Text style={[styles.sliderLabel, { color: theme.inkMuted }]}>1,000 ml</Text></View>
        <View style={styles.sheetButtons}>
          <Pressable onPress={() => { setSteppedAmount(Math.max(100, amount - 50)); void Haptics.selectionAsync(); }} style={[styles.stepper, { backgroundColor: theme.surfaceRaised, borderColor: theme.line }]}><Text style={[styles.stepperText, { color: theme.ink }]}>−</Text></Pressable>
          <Pressable onPress={() => { setSteppedAmount(Math.min(1000, amount + 50)); void Haptics.selectionAsync(); }} style={[styles.stepper, { backgroundColor: theme.surfaceRaised, borderColor: theme.line }]}><Text style={[styles.stepperText, { color: theme.ink }]}>＋</Text></Pressable>
          <Pressable onPress={() => onAdd(amount)} style={[styles.addCustom, { backgroundColor: theme.accent }]}><Text style={styles.addCustomText}>Log {amount} ml</Text></Pressable>
        </View>
      </View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: 22, paddingTop: 18, justifyContent: 'space-between' },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  eyebrow: { fontSize: 10, letterSpacing: 1.6, fontWeight: '700', marginBottom: 8 },
  greeting: { fontSize: 22, fontWeight: '700', letterSpacing: -0.5 },
  streakPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1 },
  streakEmoji: { color: '#E9A94D', fontSize: 14 }, streakText: { fontSize: 11, fontWeight: '600' },
  heroMetric: { alignItems: 'center', marginTop: 5 },
  goalLine: { flexDirection: 'row', alignItems: 'center', marginTop: 3, letterSpacing: 0.2 },
  percentPill: { marginTop: 18, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  percentCaption: { fontSize: 11, marginLeft: 2 },
  dock: { paddingBottom: 12, gap: 13 },
  recent: { fontSize: 11, textAlign: 'center', minHeight: 15 },
  recentStatus: { alignSelf: 'center', maxWidth: '100%', minHeight: 27, paddingHorizontal: 11, paddingVertical: 5, borderWidth: 1, borderRadius: 14, justifyContent: 'center' },
  rewardToast: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 15, paddingVertical: 9, paddingHorizontal: 11 },
  rewardGlyph: { fontSize: 20 }, rewardCopy: { flex: 1 }, rewardTitle: { fontSize: 12, fontWeight: '700' }, rewardSubtitle: { fontSize: 10, marginTop: 2 }, rewardDismiss: { fontSize: 14, paddingHorizontal: 4 },
  quickRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  quickButton: { height: 58, borderRadius: 19, flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  quickSecondary: {}, quickPrimary: {},
  quickLabel: { fontWeight: '700', fontSize: 20, letterSpacing: -0.6 }, quickUnit: { fontSize: 13, fontWeight: '500' },
  customButton: { width: 58, height: 58, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center' }, customPlus: { fontSize: 27, fontWeight: '300' },
  drinkRow: { gap: 7, alignItems: 'center', paddingRight: 8 },
  drinkChip: { height: 38, borderRadius: 20, borderWidth: 1, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 6 },
  drinkDot: { width: 8, height: 8, borderRadius: 4 }, drinkName: { fontSize: 11, fontWeight: '600' },
  modalRoot: { flex: 1, justifyContent: 'flex-end' }, scrim: { ...StyleSheet.absoluteFill, backgroundColor: '#0009' },
  sheet: { borderTopLeftRadius: 30, borderTopRightRadius: 30, borderWidth: 1, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 38 },
  sheetHandle: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 18, opacity: 0.55 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, sheetTitle: { fontSize: 23, fontWeight: '700' }, close: { fontSize: 19, padding: 6 },
  sheetSubtitle: { marginTop: 5, fontSize: 13 }, amountCenter: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', marginTop: 28, marginBottom: 22 },
  amountValue: { fontSize: 54, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -2 }, amountUnit: { fontSize: 17 },
  sliderTrack: { height: 7, borderRadius: 4, justifyContent: 'center', marginHorizontal: 5 }, sliderProgress: { height: 7, borderRadius: 4 },
  sliderThumb: { position: 'absolute', left: -12, width: 25, height: 25, borderRadius: 13, borderWidth: 3, elevation: 3 },
  sliderLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 13, marginHorizontal: 4 }, sliderLabel: { fontSize: 11 },
  sheetButtons: { flexDirection: 'row', gap: 10, marginTop: 29 }, stepper: { width: 52, height: 52, borderWidth: 1, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  stepperText: { fontSize: 23 }, addCustom: { flex: 1, borderRadius: 18, height: 52, alignItems: 'center', justifyContent: 'center' }, addCustomText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
