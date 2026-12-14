import { useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Action, Choice, MotionPressable, Strip } from '../components/Controls';
import { Icon, Text, Sheet, row } from '../components/Matte';
import { VesselIcon } from '../components/CatalogIcons';
import { useSippTheme } from '../theme/colors';
import { tick } from '../motion/feedback';
import { useHydrationStore } from '../store/hydrationStore';
import {
  resolveVesselIcon,
  vesselKeys,
  vesselNames,
  type Vessel,
} from '../store/vessels';

const blank: Vessel = { label: '', ml: 250, icon: 'glass' };
export function VesselsScreen() {
  const vessels = useHydrationStore((s) => s.vessels);
  // Recreate drafts when a backup or reset replaces the saved collection.
  return <Editor key={JSON.stringify(vessels)} vessels={vessels} />;
}

function Editor({ vessels }: { vessels: Vessel[] }) {
  const t = useSippTheme();
  const { top } = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const compact = height < 755;
  const cardWidth = Math.max(83, Math.floor((Math.min(width, 580) - 56) / 4));
  const [index, select] = useState(vessels.length ? 0 : -1);
  const original = vessels[index] ?? blank;
  const [name, setName] = useState(original.label);
  const [ml, setMl] = useState(String(original.ml));
  const [icon, setIcon] = useState(resolveVesselIcon(original.icon));
  const [focus, setFocus] = useState('');
  const [deleting, confirm] = useState(false);
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const valid =
    !!name.trim() && /^\d{1,4}$/.test(ml) && +ml >= 1 && +ml <= 3000;
  function edit(i: number) {
    Keyboard.dismiss();
    tick();
    const v = vessels[i] ?? blank;
    select(i);
    setName(v.label);
    setMl(String(v.ml));
    setIcon(resolveVesselIcon(v.icon));
  }
  function exit() {
    edit(vessels.length ? 0 : -1);
    list.current?.scrollTo({ x: 0, animated: false });
    router.navigate('/');
  }
  function commit(remove = false) {
    if (!remove && !valid) return;
    const next = vessels.slice();
    if (remove) next.splice(index, 1);
    else
      next[index < 0 ? next.length : index] = {
        label: name.trim(),
        ml: +ml,
        icon,
      };
    useHydrationStore.getState().configure({ vessels: next });
    exit();
  }
  const input = (key: string) => ({
    onFocus: () => setFocus(key),
    onBlur: () => setFocus(''),
    placeholderTextColor: t.inkMuted,
    style: {
      backgroundColor: t.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor:
        focus === key ? t.accent : t.mode === 'light' ? '#C6D2D7' : t.line,
      paddingLeft: 14,
      paddingRight: 48,
      fontSize: 16,
      color: t.ink,
      height: 46,
    },
  });
  const title = { fontWeight: '600', fontSize: 16 } as const;
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'web' ? undefined : 'padding'}
      style={{
        flex: 1,
        paddingTop: top,
        backgroundColor: t.background,
        width: '100%',
        maxWidth: 580,
        alignSelf: 'center',
      }}
    >
      <View
        style={{
          ...row,
          paddingHorizontal: 14,
          paddingVertical: compact ? 6 : 12,
          marginTop: Math.max(0, (compact ? 16 : 40) - top),
        }}
      >
        <MotionPressable
          accessibilityRole="button"
          accessibilityLabel="Back to Today"
          onPress={exit}
          style={{ width: 37, height: 46, justifyContent: 'center' }}
        >
          <Icon name="back" size={26} color={t.ink} />
        </MotionPressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.inkMuted, fontSize: 12, letterSpacing: 2 }}>
            SIPP
          </Text>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{ fontSize: width < 375 ? 19 : 23, fontWeight: '700' }}
          >
            MY VESSELS
          </Text>
        </View>
        <Choice
          label="New vessel"
          action={() => edit(-1)}
          active={index < 0}
          style={{ minHeight: 38 }}
        >
          <Icon name="plus" size={17} color={t.accent} />
          <Text style={{ ...title, color: t.accent }}>New</Text>
        </Choice>
      </View>
      <ScrollView
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 18,
          gap: compact ? 9 : 13,
          paddingBottom: 14,
        }}
      >
        {vessels.length > 0 && (
          <ScrollView
            horizontal
            ref={list}
            style={{ marginHorizontal: -18, flexGrow: 0 }}
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
          >
            {vessels.map((v, i) => (
              <Choice
                key={i}
                label={v.label + ', ' + v.ml + ' ml'}
                active={i === index}
                action={() => edit(i)}
                style={{
                  width: cardWidth,
                  flexDirection: 'column',
                  paddingHorizontal: 3,
                  paddingVertical: 10,
                  gap: 4,
                  borderRadius: 15,
                }}
              >
                <VesselIcon icon={v.icon} active size={compact ? 39 : 51} />
                {index === i && (
                  <View
                    style={{
                      position: 'absolute',
                      right: 5,
                      top: 6,
                      borderRadius: 10,
                      backgroundColor: t.accent,
                      padding: 2,
                    }}
                  >
                    <Icon name="check" size={11} color={t.surface} />
                  </View>
                )}
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={{
                    fontSize: cardWidth < 91 ? 11.5 : 13,
                    fontWeight: '600',
                  }}
                >
                  {v.label}
                </Text>
                <Text style={{ fontSize: 12, color: t.inkMuted }}>
                  {v.ml.toLocaleString('en-US')} ml
                </Text>
              </Choice>
            ))}
          </ScrollView>
        )}
        <View
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            flexGrow: 1,
            minHeight: compact ? 94 : 144,
          }}
        >
          <Animated.View
            key={icon + '-' + index}
            entering={FadeInDown.duration(235)}
            style={{ alignItems: 'center' }}
          >
            <View
              style={{
                width: 117,
                height: 14,
                borderRadius: 60,
                backgroundColor: t.accentSoft,
                position: 'absolute',
                bottom: 0,
              }}
            />
            <VesselIcon
              icon={icon}
              active
              size={compact ? 94 : Math.min(185, height * 0.185)}
            />
          </Animated.View>
        </View>
        <View style={{ gap: 6 }}>
          <Text style={title}>Vessel name</Text>
          <View>
            <TextInput
              {...input('name')}
              accessibilityLabel="Vessel name"
              placeholder="Vessel name"
              maxLength={24}
              value={name}
              onChangeText={setName}
            />
            <View
              pointerEvents="none"
              style={{ position: 'absolute', right: 14, top: 13 }}
            >
              <Icon name="pen" color={t.inkMuted} size={19} />
            </View>
          </View>
        </View>
        <View style={{ gap: 7 }}>
          <View style={row}>
            <Text style={title}>Capacity</Text>
            <Text
              style={{
                fontSize: 13,
                color: +ml > 3000 || +ml < 1 ? t.danger : t.inkMuted,
              }}
            >
              1–3,000 ml
            </Text>
          </View>
          <View>
            <TextInput
              {...input('ml')}
              accessibilityLabel="Capacity"
              keyboardType="number-pad"
              maxLength={4}
              value={ml}
              onChangeText={setMl}
            />
            <Text
              pointerEvents="none"
              style={{
                position: 'absolute',
                right: 14,
                top: 13,
                color: t.inkMuted,
                fontSize: 16,
              }}
            >
              ml
            </Text>
          </View>
          <View style={row}>
            {[150, 250, 500, 750, 1000].map((n) => (
              <Choice
                key={n}
                active={+ml === n}
                label={n + ' ml'}
                action={() => {
                  tick();
                  setMl(String(n));
                }}
                style={{
                  width: Math.floor((Math.min(width, 580) - 66) / 5),
                  paddingHorizontal: 0,
                  minHeight: 36,
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: '500' }}>{n}</Text>
              </Choice>
            ))}
          </View>
        </View>
        <View style={{ gap: 5 }}>
          <Text style={title}>Icon</Text>
          <Strip>
            {vesselKeys.map((k) => (
              <Choice
                key={k}
                label={vesselNames[k] + ' icon'}
                active={icon === k}
                action={() => {
                  tick();
                  setIcon(k);
                }}
                style={{
                  width: Math.max(
                    38,
                    Math.floor((Math.min(width, 580) - 92) / 8),
                  ),
                  height: 50,
                  borderRadius: 10,
                  paddingHorizontal: 0,
                }}
              >
                <VesselIcon size={32} icon={k} active={icon === k} />
              </Choice>
            ))}
          </Strip>
        </View>
      </ScrollView>
      <View
        style={{ ...row, gap: 9, paddingHorizontal: 16, paddingVertical: 10 }}
      >
        {index >= 0 && (
          <MotionPressable
            accessibilityLabel="Delete vessel"
            accessibilityRole="button"
            onPress={() => confirm(true)}
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: t.line,
              justifyContent: 'center',
              alignItems: 'center',
              backgroundColor: t.surface,
            }}
          >
            <Icon name="trash" color={t.danger} />
          </MotionPressable>
        )}
        <Action label="Cancel" onPress={exit} />
        <Action
          label={index < 0 ? 'Save Vessel' : 'Save changes'}
          primary
          disabled={!valid}
          onPress={() => commit()}
        />
      </View>
      {deleting && (
        <Sheet title="Delete vessel?" close={() => confirm(false)}>
          <Text>
            Remove {original.label} from My Vessels? Your drink history will
            stay the same.
          </Text>
          <View style={{ ...row, gap: 8 }}>
            <Action label="Cancel" onPress={() => confirm(false)} />
            <Action label="Delete" danger onPress={() => commit(true)} />
          </View>
        </Sheet>
      )}
    </KeyboardAvoidingView>
  );
}
