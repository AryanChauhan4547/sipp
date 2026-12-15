import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  useReducedMotion,
} from 'react-native-reanimated';
import { DRINK_CATALOG, drinks, matte } from '../theme/tokens';
import { useSippTheme } from '../theme/colors';
import type { DrinkType } from '../store/hydrationMath';
import { highlight, nutrition } from '../store/nutrition';
import { useHydrationStore } from '../store/hydrationStore';
import { drinkVessels } from '../store/vessels';
import { Text, Sheet, row, Icon } from './Matte';
import { Choice, Action } from './Controls';
import { DrinkIcon } from './CatalogIcons';
import { tick } from '../motion/feedback';

export function Boosts() {
  const s = useHydrationStore();
  const t = useSippTheme();
  const { fontScale, width } = useWindowDimensions();
  return (
    <View style={{ gap: 9 }}>
      <Text
        style={{
          fontSize: 12,
          letterSpacing: 1.3,
          fontWeight: '700',
          color: t.inkMuted,
        }}
      >
        DAILY GOAL BOOSTS
      </Text>
      <View style={{ ...row, flexWrap: 'wrap', rowGap: 8 }}>
        {(['workoutBoost', 'heatBoost'] as const).map((k, i) => (
          <View key={k} style={{ width: fontScale > 1.28 ? '100%' : '49%' }}>
            <Choice
              active={s[k]}
              label={i ? 'Heat +400 ml' : 'Workout +500 ml'}
              action={() => {
                tick();
                if (s[k]) {
                  s.configure({ [k]: false });
                  s.setDailyGoal(s.baseGoal);
                } else s.boost(k);
              }}
              style={{
                borderRadius: 13,
                minHeight: width < 370 ? 54 : 68,
                paddingHorizontal: width < 370 ? 6 : 10,
                backgroundColor: s[k] ? t.accentSoft : t.surfaceRaised,
              }}
            >
              <DrinkIcon type={k} size={width < 370 ? 22 : 28} />
              <View style={{ flex: 1, gap: 3 }}>
                <Text
                  style={{ fontWeight: '600', fontSize: width < 370 ? 12 : 15 }}
                >
                  {i ? 'Heat' : 'Workout'}
                </Text>
                <Text style={{ fontSize: 12, color: t.inkMuted }}>
                  {i ? '+400 ml' : '+500 ml'}
                </Text>
              </View>
              <View
                style={{
                  width: 17,
                  height: 17,
                  borderRadius: 5,
                  borderWidth: 1,
                  borderColor: s[k] ? t.accent : t.inkFaint,
                  backgroundColor: s[k] ? t.accent : t.surface,
                }}
              >
                {s[k] && <Icon name="check" color={t.surface} size={15} />}
              </View>
            </Choice>
          </View>
        ))}
      </View>
    </View>
  );
}

const servingNotes: Record<DrinkType, string> = {
  Water: 'Plain', Milk: 'Whole', Electrolytes: 'Sports drink',
  Coffee: 'Black', Tea: 'Black', soft_drink: 'Regular cola',
};
const portions: Record<DrinkType, number[]> = {
  Water: [150, 200, 250, 500],
  Milk: [150, 200, 250, 300],
  Electrolytes: [200, 250, 300, 500],
  Tea: [90, 125, 150, 170],
  Coffee: [100, 150, 170, 200],
  soft_drink: [200, 250, 330, 500],
};
export function DrinkSheet({
  custom,
  close,
  log,
  atGoal,
}: {
  custom: boolean;
  close: () => void;
  log: (ml: number, type: DrinkType) => void;
  atGoal: boolean;
}) {
  const reduced = useReducedMotion();
  const vessels = useHydrationStore((s) => s.vessels),
    t = useSippTheme();
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 370;
  const [drink, choose] = useState<DrinkType>('Water');
  const [portion, setPortion] = useState<number>();
  const ml = portion ?? drinkVessels(drink, vessels)[0].ml;
  const catalog = DRINK_CATALOG[drink],
    warning = nutrition(drink, ml).sugarG > 30;
  return (
    <Sheet
      title={custom ? 'Custom drink' : 'Drink'}
      close={close}
      footer={
        <View style={row}>
          <Action
            primary
            plus={!atGoal}
            label={
              atGoal ? 'Goal reached' : 'Log ' + ml + ' ml ' + catalog.label
            }
            disabled={atGoal}
            onPress={() => log(ml, drink)}
          />
        </View>
      }
    >
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          rowGap: 9,
        }}
      >
        {drinks.map((type, index) => {
          const d = DRINK_CATALOG[type],
            on = drink === type;
          return (
            <View
              key={type}
              style={{
                width: fontScale > 1.28 ? '100%' : '49%',
                minHeight: compact ? 54 : 68,
              }}
            >
              <Animated.View
                entering={
                  reduced || compact
                    ? undefined
                    : FadeInDown.delay(40 + index * 24).duration(250)
                }
              >
                <Choice
                  label={d.label}
                  active={on}
                  action={() => {
                    tick();
                    if (!on) setPortion(undefined);
                    choose(type);
                  }}
                  style={{
                    paddingHorizontal: compact ? 5 : 9,
                    minHeight: compact ? 54 : 68,
                    gap: compact ? 3 : 6,
                    borderRadius: 11,
                    ...(on
                      ? {
                          backgroundColor: d.badge,
                          borderColor: d.color,
                          borderWidth: 1.6,
                        }
                      : {}),
                  }}
                >
                  <DrinkIcon type={type} size={compact ? 22 : 28} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text
                      style={{
                        color: on ? matte.ink : t.ink,
                        fontWeight: '600',
                        fontSize: compact ? 12 : 15,
                      }}
                      adjustsFontSizeToFit
                      numberOfLines={1}
                    >
                      {d.label}
                    </Text>
                    <Text
                      style={{
                        fontSize: 12,
                        color: on ? matte.slate : t.inkMuted,
                      }}
                    >
                      {servingNotes[type]}
                    </Text>
                  </View>
                  <View
                    style={{
                      width: on ? 17 : 7,
                      height: on ? 17 : 7,
                      borderRadius: 12,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: d.color,
                    }}
                  >
                    {on && (
                      <Animated.View entering={FadeIn.duration(140)}>
                        <Icon
                          name="check"
                          size={14}
                          color={type === 'Milk' ? matte.slate : 'white'}
                        />
                      </Animated.View>
                    )}
                  </View>
                </Choice>
              </Animated.View>
            </View>
          );
        })}
      </View>
      <View style={{ ...row, flexWrap: 'wrap', gap: 6 }}>
        {portions[drink].map((size) => (
          <View
            key={size}
            style={{ flex: 1, minWidth: fontScale > 1.2 ? 108 : 60 }}
          >
            <Choice
              label={size + ' ml'}
              action={() => {
                tick();
                setPortion(size);
              }}
              active={size === ml}
              style={{
                paddingHorizontal: 2,
                minHeight: 44,
                borderRadius: 15,
                backgroundColor: size === ml ? t.accentSoft : t.surface,
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: size === ml ? '700' : '500',
                  color: t.ink,
                }}
              >
                {size} ml
              </Text>
            </Choice>
          </View>
        ))}
      </View>
      <Boosts />
      <Animated.View
        key={drink + ml}
        entering={reduced || compact ? undefined : FadeIn.duration(190)}
        style={{
          borderRadius: 10,
          backgroundColor: warning ? matte.action[0] : catalog.badge,
          paddingHorizontal: 9,
          paddingVertical: 10,
        }}
      >
        <Text
          accessibilityLiveRegion="polite"
          style={{
            fontSize: drink === 'soft_drink' && !compact ? 11 : 12,
            letterSpacing: drink === 'soft_drink' && !compact ? -0.18 : 0,
            textAlign: 'center',
            lineHeight: 17,
            fontWeight: '500',
            color: warning ? matte.action[1] : matte.slate,
          }}
        >
          {ml} ml {catalog.label}
          {drink === 'soft_drink' && width / fontScale < 375 ? '\n' : ' · '}
          {highlight(drink, ml, true)}
        </Text>
      </Animated.View>
    </Sheet>
  );
}
