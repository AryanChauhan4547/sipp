import { useState, type ReactNode } from 'react';
import {
  Pressable,
  View,
  ScrollView,
  TextInput,
  StyleSheet,
  type ViewStyle,
  type StyleProp,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Text, Sheet, row, Icon } from './Matte';
import { VesselIcon } from './CatalogIcons';
import { useSippTheme } from '../theme/colors';
import { matte } from '../theme/tokens';
import { springs } from '../motion/springs';
import { useHydrationStore as useStore } from '../store/hydrationStore';
import {
  vesselNames,
  vesselKeys,
  resolveVesselIcon,
  type VesselIconKey,
  type Vessel,
} from '../store/vessels';

// Short press-in followed by a longer, non-overshooting release.
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
export function MotionPressable({
  style,
  ...props
}: Omit<
  React.ComponentProps<typeof Pressable>,
  'style' | 'onPressIn' | 'onPressOut'
> & { style?: StyleProp<ViewStyle> }) {
  const scale = useSharedValue(1);
  const motion = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  return (
    <AnimatedPressable
      {...props}
      style={[style, motion]}
      onPressIn={() => scale.set(withTiming(0.965, { duration: 90 }))}
      onPressOut={() => scale.set(withTiming(1, { duration: 185 }))}
    />
  );
}

export function Choice({
  active = false,
  action,
  children,
  style,
  label,
}: {
  active?: boolean;
  action: () => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  label?: string;
}) {
  const theme = useSippTheme();
  const base = StyleSheet.flatten(style);
  const fill =
    base?.backgroundColor ?? (active ? theme.accentSoft : theme.surface);
  const border =
    base?.borderColor ??
    (active ? theme.accent : theme.mode === 'light' ? '#CAD2D5' : theme.line);
  const motion = useAnimatedStyle(() => ({
    backgroundColor: withTiming(String(fill), { duration: 150 }),
    borderColor: withTiming(String(border), { duration: 150 }),
    transform: [{ scale: withSpring(active ? 1 : 0.985, springs.snappy) }],
  }));
  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      onPress={action}
    >
      <Animated.View style={[styles.choice, style, motion]}>
        {children}
      </Animated.View>
    </MotionPressable>
  );
}
export function Chip({
  label,
  action,
  active = false,
}: {
  label: string;
  action: () => void;
  active?: boolean;
}) {
  return (
    <Choice action={action} active={active}>
      <Text style={styles.label}>{label}</Text>
    </Choice>
  );
}

export function Strip({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0, marginHorizontal: -18 }}
      contentContainerStyle={{
        paddingHorizontal: 18,
        paddingVertical: 2,
        gap: 8,
      }}
    >
      {children}
    </ScrollView>
  );
}

export function Action({
  label,
  onPress,
  primary = false,
  plus = false,
  danger = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  plus?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  const t = useSippTheme();
  return (
    <MotionPressable
      accessibilityRole="button"
      disabled={disabled}
      accessibilityState={{ disabled }}
      onPress={onPress}
      style={[
        styles.action,
        {
          flex: primary ? 1.6 : 1,
          flexDirection: 'row',
          gap: 6,
          opacity: disabled ? 0.48 : 1,
          borderColor: primary ? matte.slate : t.line,
          backgroundColor: primary ? matte.slate : t.surface,
        },
      ]}
    >
      {plus && <Icon name="plus" size={18} color="white" />}
      <Text
        style={{
          flexShrink: 1,
          fontSize: 15,
          fontWeight: '600',
          color: primary ? 'white' : danger ? t.danger : t.ink,
          textAlign: 'center',
        }}
      >
        {label}
      </Text>
    </MotionPressable>
  );
}

export function Vessels({
  trigger,
}: {
  trigger: (open: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {trigger(() => setOpen(true))}
      {open && <VesselEditor close={() => setOpen(false)} />}
    </>
  );
}
export function VesselEditor({
  close,
  saved,
}: {
  close: () => void;
  saved?: (v: Vessel) => void;
}) {
  const t = useSippTheme(),
    vessels = useStore((s) => s.vessels),
    configure = useStore((s) => s.configure);
  const [index, select] = useState(-1),
    [name, setName] = useState(''),
    [ml, setMl] = useState('250'),
    [icon, setIcon] = useState<VesselIconKey>('glass'),
    [focus, setFocus] = useState('');
  const valid = !!name.trim() && /^\d+$/.test(ml) && +ml >= 1 && +ml <= 3000;
  function edit(i: number) {
    const v = vessels[i];
    select(i);
    setName(v?.label ?? '');
    setMl(String(v?.ml ?? 250));
    setIcon(resolveVesselIcon(v?.icon ?? 'glass'));
  }
  function save() {
    if (!valid) return;
    const v = { label: name.trim(), ml: +ml, icon };
    const copy = vessels.slice();
    copy[index < 0 ? copy.length : index] = v;
    configure({ vessels: copy });
    saved?.(v);
    close();
  }
  const input = (field: string) => ({
    onFocus: () => setFocus(field),
    onBlur: () => setFocus(''),
    placeholderTextColor: t.inkMuted,
    style: [
      styles.input,
      {
        color: t.ink,
        backgroundColor: t.background,
        borderColor:
          focus === field
            ? '#4A8BAE'
            : t.mode === 'dark'
              ? t.inkFaint
              : '#BDC8CD',
      },
    ],
  });
  return (
    <Sheet
      title="My vessels"
      close={close}
      footer={
        <View style={{ ...row, gap: 7 }}>
          {index >= 0 && (
            <Action
              label="Delete"
              danger
              onPress={() => {
                configure({ vessels: vessels.filter((_, i) => i !== index) });
                close();
              }}
            />
          )}
          <Action label="Cancel" onPress={close} />
          <Action
            label="Save Vessel"
            primary
            disabled={!valid}
            onPress={save}
          />
        </View>
      }
    >
      <Strip>
        <Choice
          active={index < 0}
          action={() => edit(-1)}
          style={{ borderStyle: 'dashed' }}
        >
          <Icon name="plus" size={16} color={t.ink} />
          <Text style={styles.label}>New</Text>
        </Choice>
        {vessels.map((v, i) => (
          <Chip
            key={i}
            label={v.label}
            active={i === index}
            action={() => edit(i)}
          />
        ))}
      </Strip>
      <View style={{ gap: 7 }}>
        <Text style={styles.field}>Vessel name</Text>
        <TextInput
          {...input('name')}
          accessibilityLabel="Vessel name"
          placeholder="Vessel name"
          value={name}
          maxLength={24}
          onChangeText={setName}
        />
      </View>
      <View style={{ gap: 7 }}>
        <Text style={styles.field}>Capacity in ml · 1–3,000</Text>
        <TextInput
          {...input('ml')}
          accessibilityLabel="Capacity"
          keyboardType="number-pad"
          maxLength={4}
          placeholder="250"
          value={ml}
          onChangeText={setMl}
        />
        <Strip>
          {[150, 250, 500, 750, 1000, 200, 350].map((n) => (
            <Choice
              key={n}
              active={+ml === n}
              label={n + ' ml'}
              action={() => setMl(String(n))}
              style={{ minHeight: 36, paddingHorizontal: 12 }}
            >
              <Text style={styles.label}>{n}</Text>
            </Choice>
          ))}
        </Strip>
      </View>
      <View style={{ gap: 7 }}>
        <Text style={styles.field}>Icon</Text>
        <Strip>
          {vesselKeys.map((k) => (
            <Choice
              key={k}
              label={vesselNames[k] + ' icon'}
              active={icon === k}
              action={() => setIcon(k)}
              style={{
                width: 45,
                height: 54,
                borderRadius: 11,
                paddingHorizontal: 0,
              }}
            >
              <VesselIcon size={35} icon={k} active={icon === k} />
            </Choice>
          ))}
        </Strip>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 22,
    minHeight: 42,
    paddingHorizontal: 14,
  },
  label: { fontSize: 14, fontWeight: '500', textAlign: 'center' },
  field: { fontSize: 15, fontWeight: '600' },
  input: {
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 16,
    minHeight: 46,
  },
  action: {
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
  },
});
