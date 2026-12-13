import { useState, type ReactNode } from 'react';
import { Text } from './Matte';
import { Pressable, View, ScrollView, TextInput, Modal } from 'react-native';
import { useSippTheme } from '../theme/colors';
import { useHydrationStore as useStore } from '../store/hydrationStore';
export function Chip({
  label,
  action,
  active = false,
}: {
  label: string;
  action: () => void;
  active?: boolean;
}) {
  const t = useSippTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={action}
      style={({ pressed }) => ({
        paddingHorizontal: 13,
        paddingVertical: 12,
        borderRadius: 18,
        opacity: pressed ? 0.65 : 1,
        backgroundColor: active ? t.ink : t.glass,
        borderWidth: 1,
        borderColor: t.glassBorder,
      })}
    >
      <Text
        style={{
          textAlign: 'center',
          fontWeight: '600',
          fontSize: 13,
          color: active ? t.background : t.ink,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export function Vessels({
  add,
  trigger,
}: {
  add?: (ml: number) => void;
  trigger?: (open: () => void) => ReactNode;
}) {
  const t = useSippTheme(),
    { vessels, configure } = useStore();
  const [open, set] = useState(false),
    [index, select] = useState(-1),
    [label, L] = useState(''),
    [ml, M] = useState(''),
    [icon, I] = useState('◫');
  function edit(i: number) {
    select(i);
    L(vessels[i]?.label ?? '');
    M(String(vessels[i]?.ml ?? 250));
    I(vessels[i]?.icon ?? '◫');
    set(true);
  }
  const valid = label.trim() && Number.isInteger(+ml) && +ml > 0 && +ml <= 3000;
  return (
    <>
      {add ? (
        <ScrollView
          horizontal
          style={{ flexGrow: 0 }}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6 }}
        >
          {vessels.map((v, i) => (
            <Chip
              key={i}
              label={v.icon + ' ' + v.label + ' · ' + v.ml + ' ml'}
              action={() => add(v.ml)}
            />
          ))}
          <Chip label="+ Add / Edit" action={() => edit(-1)} />
        </ScrollView>
      ) : trigger ? (
        trigger(() => edit(-1))
      ) : (
        <Chip label="Manage my vessels" action={() => edit(-1)} />
      )}
      <Modal
        transparent
        animationType="slide"
        visible={open}
        onRequestClose={() => set(false)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: 'flex-end',
            backgroundColor: '#00152366',
          }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
            style={{
              flexGrow: 0,
              maxHeight: '90%',
              backgroundColor: t.surface,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
            }}
            contentContainerStyle={{ padding: 24, gap: 14, paddingBottom: 46 }}
          >
            <Text style={{ color: t.ink, fontSize: 24, fontWeight: '700' }}>
              My vessels
            </Text>
            <ScrollView horizontal contentContainerStyle={{ gap: 6 }}>
              <Chip label="+ New" active={index < 0} action={() => edit(-1)} />
              {vessels.map((v, i) => (
                <Chip
                  key={i}
                  label={v.label}
                  active={i === index}
                  action={() => edit(i)}
                />
              ))}
            </ScrollView>
            <TextInput
              accessibilityLabel="Vessel name"
              placeholder="Vessel name"
              placeholderTextColor={t.inkMuted}
              style={{
                color: t.ink,
                padding: 14,
                backgroundColor: t.accentSoft,
                borderRadius: 14,
              }}
              maxLength={24}
              value={label}
              onChangeText={L}
            />
            <Text style={{ color: t.inkMuted }}>Capacity in ml · 1–3000</Text>
            <TextInput
              accessibilityLabel="Capacity"
              style={{ color: t.ink, fontSize: 24 }}
              keyboardType="number-pad"
              value={ml}
              onChangeText={M}
            />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {['◫', '▯', '◇', '▥'].map((a) => (
                <Chip
                  key={a}
                  label={a}
                  active={a === icon}
                  action={() => I(a)}
                />
              ))}
            </View>
            {valid ? (
              <Chip
                label="Save vessel"
                active
                action={() => {
                  const copy = vessels.slice();
                  copy[index < 0 ? copy.length : index] = {
                    label: label.trim(),
                    ml: +ml,
                    icon,
                  };
                  configure({ vessels: copy });
                  set(false);
                }}
              />
            ) : null}
            {index >= 0 && (
              <Chip
                label="Remove vessel"
                action={() => {
                  configure({ vessels: vessels.filter((_, i) => i !== index) });
                  set(false);
                }}
              />
            )}
            <Chip label="Cancel" action={() => set(false)} />
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}
