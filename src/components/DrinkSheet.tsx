import { useState } from 'react';
import { View, TextInput, useWindowDimensions } from 'react-native';
import { DRINK_CATALOG, drinks, matte } from '../theme/tokens';
import { useSippTheme } from '../theme/colors';
import { calculateHydration, type DrinkType } from '../store/hydrationMath';
import { highlight, nutrition } from '../store/nutrition';
import { useHydrationStore } from '../store/hydrationStore';
import type { Vessel } from '../store/vessels';
import { Text, Sheet, row, Icon } from './Matte';
import { Choice, Action, Strip, VesselEditor } from './Controls';
import { DrinkIcon, VesselIcon } from './CatalogIcons';
import { tick } from '../motion/feedback';

export function Boosts() {
  const s = useHydrationStore();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {(['workoutBoost', 'heatBoost'] as const).map((k, i) => (
        <Choice
          key={k}
          active={s[k]}
          action={() => {
            tick();
            if (s[k]) {
              s.configure({ [k]: false });
              s.setDailyGoal(s.baseGoal);
            } else s.boost(k);
          }}
          style={{ paddingHorizontal: 10 }}
        >
          <DrinkIcon type={k} size={21} />
          <Text style={{ fontSize: 13, fontWeight: '500' }}>
            {i ? 'Heat +400' : 'Workout +500'}
          </Text>
        </Choice>
      ))}
    </View>
  );
}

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
  const vessels = useHydrationStore((s) => s.vessels),
    t = useSippTheme();
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 370;
  const [drink, choose] = useState<DrinkType>('Water'),
    [editing, edit] = useState(false);
  const [selected, setSelected] = useState<Vessel>();
  const [amount, setAmount] = useState('');
  const defaultMl = drink === 'soft_drink' ? 330 : 250;
  const entered = custom && amount !== '';
  const valid =
    !custom ||
    (/^\d{1,4}$/.test(amount) && +amount >= 1 && +amount <= 3000) ||
    (!entered && !!selected);
  const active =
    selected && vessels.includes(selected)
      ? selected
      : vessels.find((v) => v.ml === defaultMl);
  const ml = entered && valid ? Number(amount) : (active?.ml ?? defaultMl);
  const catalog = DRINK_CATALOG[drink],
    warning = nutrition(drink, ml).sugarG > 30;
  const ordered =
    drink === 'soft_drink'
      ? [...vessels].sort(
          (a, b) => Number(b.icon === 'can') - Number(a.icon === 'can'),
        )
      : vessels;
  if (editing)
    return (
      <VesselEditor
        close={() => edit(false)}
        saved={(v) => {
          setAmount('');
          setSelected(v);
        }}
      />
    );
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
              atGoal
                ? 'Goal reached'
                : !valid
                  ? 'Enter 1–3,000 ml'
                  : 'Log ' + ml + ' ml ' + catalog.label
            }
            disabled={atGoal || !valid}
            onPress={() => log(ml, drink)}
          />
        </View>
      }
    >
      {custom && (
        <TextInput
          accessibilityLabel="Custom amount in ml"
          placeholder="Amount in ml · 1–3,000"
          placeholderTextColor={t.inkMuted}
          autoFocus
          keyboardType="number-pad"
          value={amount}
          maxLength={4}
          onChangeText={(v) => {
            setSelected(undefined);
            setAmount(v);
          }}
          style={{
            color: t.ink,
            backgroundColor: t.background,
            borderColor: t.accent,
            borderWidth: 1,
            padding: 12,
            borderRadius: 12,
            fontSize: 18,
          }}
        />
      )}
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          rowGap: 7,
        }}
      >
        {drinks.map((type) => {
          const d = DRINK_CATALOG[type],
            on = drink === type;
          return (
            <View
              key={type}
              style={{ width: fontScale > 1.28 ? '100%' : '49%' }}
            >
              <Choice
                label={d.label + ' ' + d.factor.toFixed(1) + 'x'}
                active={on}
                action={() => {
                  setSelected(undefined);
                  tick();
                  choose(type);
                }}
                style={{
                  paddingHorizontal: compact ? 5 : 9,
                  minHeight: compact ? 49 : 54,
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
                    {d.factor.toFixed(1)}x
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
                    <Icon
                      name="check"
                      size={14}
                      color={type === 'Milk' ? matte.slate : 'white'}
                    />
                  )}
                </View>
              </Choice>
            </View>
          );
        })}
      </View>
      {valid && (
        <View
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
              lineHeight: 17,
              fontWeight: '500',
              color: warning ? matte.action[1] : matte.slate,
            }}
          >
            {catalog.label} · {ml} ml → Net {calculateHydration(ml, drink)} ml
            {drink === 'soft_drink' && width / fontScale < 375 ? '\n' : ' · '}
            {highlight(drink, ml, true)}
          </Text>
        </View>
      )}
      <View style={{ ...row, gap: 6 }}>
        <Text
          style={{ flex: 1, fontWeight: '600', fontSize: compact ? 13 : 15 }}
        >
          My vessels · {catalog.label}
        </Text>
        <Choice
          action={() => edit(true)}
          style={{
            borderStyle: 'dashed',
            borderRadius: 12,
            minHeight: 35,
            paddingHorizontal: 10,
          }}
        >
          <Icon name="plus" size={15} color={t.ink} />
          <Text style={{ fontSize: 13, fontWeight: '600' }}>Add / Edit</Text>
        </Choice>
      </View>
      <Strip key={drink}>
        {ordered.map((v, i) => (
          <Choice
            key={i}
            active={!entered && v === active}
            action={() => {
              tick();
              setAmount('');
              setSelected(v);
            }}
            style={{
              borderRadius: 12,
              paddingHorizontal: 10,
              minHeight: 54,
              ...(!entered && v === active
                ? { borderColor: t.ink, borderWidth: 1.5 }
                : {}),
            }}
          >
            <VesselIcon
              icon={v.icon}
              active={!entered && v === active}
              size={30}
            />
            <View style={{ gap: 2 }}>
              <Text style={{ fontWeight: '600', fontSize: 13 }}>{v.label}</Text>
              <Text style={{ fontSize: 12, color: t.inkMuted }}>
                {v.ml.toLocaleString('en-US')} ml
              </Text>
            </View>
          </Choice>
        ))}
      </Strip>
      <Boosts />
    </Sheet>
  );
}
