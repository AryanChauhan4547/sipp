import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  LinearTransition,
  FadeIn,
  FadeOut,
} from 'react-native-reanimated';
import { SoundPressable as Pressable } from './SoundPressable';
import { Text, Icon } from './Matte';
import { DrinkIcon } from './CatalogIcons';
import { highlight, nutrition } from '../store/nutrition';
import type { HydrationLog } from '../store/hydrationMath';
import { completion, type Mix } from '../store/summary';
import { useSippTheme } from '../theme/colors';
import { DRINK_CATALOG } from '../theme/tokens';

function DrinkMark({ type }: { type: HydrationLog['drinkType'] }) {
  const theme = useSippTheme();
  const drink = DRINK_CATALOG[type];
  return (
    <View
      style={[
        styles.mark,
        {
          backgroundColor:
            theme.mode === 'dark' ? theme.surfaceRaised : drink.badge,
        },
      ]}
    >
      <DrinkIcon type={type} size={26} />
    </View>
  );
}

function formatTime(log: HydrationLog) {
  return new Date(log.loggedAt).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function LogRow({
  log,
  onDelete,
}: {
  log: HydrationLog;
  onDelete: () => void;
}) {
  const theme = useSippTheme();
  const n = nutrition(log.drinkType, log.amountMl);
  const warn = n.sugarG > 30 || n.caffeineMg > 300;
  const x = useSharedValue(0);
  const gesture = Gesture.Pan()
    .activeOffsetX([-15, 15])
    .failOffsetY([-10, 10])
    .onUpdate((e) => {
      x.value = Math.max(-135, Math.min(0, e.translationX));
    })
    .onEnd(() => {
      if (x.value < -76) {
        runOnJS(onDelete)();
      }
    })
    .onFinalize(() => {
      x.value = withTiming(0, { duration: 160 });
    });
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
  }));
  return (
    <Animated.View
      style={styles.logClip}
      layout={LinearTransition.duration(190)}
      exiting={FadeOut.duration(150)}
    >
      <Animated.View
        style={[
          styles.deleteUnderlay,
          useAnimatedStyle(() => ({ opacity: Math.min(1, -x.value / 45) })),
        ]}
      >
        <Text style={styles.deleteText}>Delete</Text>
      </Animated.View>
      <GestureDetector gesture={gesture}>
        <Animated.View
          accessible
          accessibilityActions={[{ name: 'delete', label: 'Delete entry' }]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'delete') onDelete();
          }}
          style={[
            styles.logRow,
            { backgroundColor: theme.surface, minHeight: 47 },
            animatedStyle,
          ]}
        >
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ fontSize: 13, fontWeight: '500' }}>
              {formatTime(log)}
            </Text>
            {log.drinkType !== 'Water' && (
              <Text
                style={{
                  fontSize: 12,
                  color: warn ? theme.danger : theme.inkMuted,
                }}
              >
                {highlight(log.drinkType, log.amountMl)}
              </Text>
            )}
          </View>
          <Text style={styles.amount}>
            {log.amountMl.toLocaleString('en-US')} ml
          </Text>
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

export function DrinkLogs({
  rows,
  mix,
  rawMl,
  effectiveMl,
  target,
  onDelete,
}: {
  rows: HydrationLog[];
  mix: Mix;
  rawMl: number;
  effectiveMl: number;
  target: number;
  onDelete: (id: string) => void;
}) {
  const theme = useSippTheme();
  const [expanded, expand] = useState<HydrationLog['drinkType'] | null>(null);
  const groups = useMemo(() => {
    const byDrink = new Map<HydrationLog['drinkType'], HydrationLog[]>();
    for (const log of [...rows].sort(
      (a, b) => Date.parse(b.loggedAt) - Date.parse(a.loggedAt),
    )) {
      const entries = byDrink.get(log.drinkType);
      if (entries) entries.push(log);
      else byDrink.set(log.drinkType, [log]);
    }
    return Array.from(byDrink, ([type, entries]) => ({
      ...mix.find((m) => m.type === type)!,
      entries,
    }));
  }, [rows, mix]);
  const percent = completion(rawMl, effectiveMl, target);
  const remaining = Math.max(0, target - effectiveMl);
  const muted = { color: theme.inkMuted, fontSize: 13 };
  return (
    <>
      <View style={[styles.summary, { backgroundColor: theme.accentSoft }]}>
        <View style={{ flex: 1, gap: 5 }}>
          <Text style={{ fontWeight: '700', fontSize: 26 }}>
            {rawMl.toLocaleString('en-US')}
            <Text style={muted}> / {target.toLocaleString('en-US')} ml</Text>
          </Text>
          <Text style={muted}>
            {rows.length} {rows.length === 1 ? 'drink' : 'drinks'} ·{' '}
            {remaining
              ? remaining.toLocaleString('en-US') + ' ml to go'
              : 'Goal reached'}
          </Text>
          {effectiveMl !== rawMl && (
            <Text style={muted}>
              Fluid intake · {effectiveMl.toLocaleString('en-US')} ml
            </Text>
          )}
        </View>
        <View style={styles.ring}>
          <Svg width={66} height={66}>
            <Circle
              cx={33}
              cy={33}
              r={29}
              stroke={theme.surface}
              strokeWidth={6}
              fill="none"
            />
            {!!percent && (
              <Circle
                cx={33}
                cy={33}
                r={29}
                stroke={theme.accent}
                strokeWidth={6}
                strokeLinecap="round"
                fill="none"
                strokeDasharray={[Math.PI * 58, Math.PI * 58]}
                strokeDashoffset={Math.PI * 58 * (1 - percent / 100)}
                transform="rotate(-90 33 33)"
              />
            )}
          </Svg>
          <Text style={[styles.amount, { position: 'absolute' }]}>
            {percent}%
          </Text>
        </View>
      </View>
      {!rows.length ? (
        <Text>No drinks logged on this date.</Text>
      ) : (
        <>
          <View>
            {groups.map((g) => {
              const open = expanded === g.type;
              return (
                <Animated.View
                  key={g.type}
                  layout={LinearTransition.duration(180)}
                >
                  <View
                    pointerEvents="none"
                    style={[styles.thread, { backgroundColor: theme.line }]}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                    onPress={() => expand(open ? null : g.type)}
                    style={styles.group}
                  >
                    <Text style={[styles.time, { color: theme.inkMuted }]}>
                      {formatTime(g.entries[0])}
                    </Text>
                    <DrinkMark type={g.type} />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={styles.amount}>
                        {DRINK_CATALOG[g.type].label}
                      </Text>
                      <Text style={muted}>
                        {g.entries.length}{' '}
                        {g.entries.length === 1 ? 'drink' : 'drinks'} ·{' '}
                        {g.percent}%
                      </Text>
                      <Text
                        style={{
                          fontSize: 12,
                          color:
                            g.sugarG > 30 || g.caffeineMg > 300
                              ? theme.danger
                              : theme.inkMuted,
                        }}
                      >
                        {highlight(g.type, g.ml)}
                      </Text>
                    </View>
                    <Text style={styles.amount}>
                      {g.ml.toLocaleString('en-US')} ml
                    </Text>
                    <View
                      style={{
                        transform: [{ rotate: open ? '90deg' : '0deg' }],
                      }}
                    >
                      <Icon name="chevron" size={16} color={theme.accent} />
                    </View>
                  </Pressable>
                  {open && (
                    <Animated.View
                      entering={FadeIn.duration(155)}
                      style={[
                        styles.children,
                        { borderColor: DRINK_CATALOG[g.type].color },
                      ]}
                    >
                      {g.entries.map((log) => (
                        <LogRow
                          key={log.id}
                          log={log}
                          onDelete={() => onDelete(log.id)}
                        />
                      ))}
                    </Animated.View>
                  )}
                </Animated.View>
              );
            })}
          </View>
          <Text style={muted}>
            {expanded && groups.some((g) => g.type === expanded)
              ? 'Swipe left on an entry to delete'
              : 'Tap a drink to see its entries'}
          </Text>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  logClip: { overflow: 'hidden' },
  deleteUnderlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#D85252',
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingRight: 18,
  },
  deleteText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 5,
  },
  time: {
    fontSize: 12,
    width: 62,
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
  },
  // Centre the line under the 38 px icon after the timestamp and gap.
  thread: {
    position: 'absolute',
    left: 62 + 8 + 19,
    width: 1,
    top: 0,
    bottom: 0,
  },
  mark: {
    height: 38,
    width: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amount: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  summary: {
    padding: 16,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ring: { alignItems: 'center', justifyContent: 'center' },
  group: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 13,
  },
  children: {
    marginLeft: 62 + 8 + 19,
    paddingLeft: 12,
    borderLeftWidth: 2,
    marginBottom: 12,
  },
});
