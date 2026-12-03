import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { haptic, Tap, Txt } from './ui';

/** Full-screen tap counter. Tap anywhere to count. */
export function Tasbih({
  visible,
  title,
  target: fixedTarget,
  initial = 0,
  onChange,
  onClose,
}: {
  visible: boolean;
  title: string;
  target?: number;
  initial?: number;
  onChange?: (n: number) => void;
  onClose: () => void;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [count, setCount] = useState(initial);
  const [target, setTarget] = useState<number | null>(fixedTarget ?? 33);
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (visible) {
      setCount(initial);
      setTarget(fixedTarget ?? 33);
    }
  }, [visible]);

  const tap = () => {
    const n = count + 1;
    setCount(n);
    onChange?.(n);
    if (target && n === target) haptic('success');
    else if (n % 33 === 0) haptic('medium');
    else haptic('light');
    pulse.setValue(0.94);
    Animated.spring(pulse, { toValue: 1, useNativeDriver: Platform.OS !== 'web', speed: 30, bounciness: 10 }).start();
  };

  const complete = !!target && count >= target;
  const p = target ? Math.min(1, count / target) : 0;

  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <LinearGradient colors={t.gradient} style={{ flex: 1 }}>
        <Pressable onPress={tap} style={{ flex: 1, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }} accessibilityLabel="Count">
          <View style={st.top}>
            <Tap accessibilityLabel="Close counter" onPress={onClose} style={st.round}>
              <Ionicons name="close" size={22} color="#fff" />
            </Tap>
            <Txt w="bold" size={17} color="#fff" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
              {title}
            </Txt>
            <Tap
              accessibilityLabel="Reset"
              onPress={() => {
                haptic('medium');
                setCount(0);
                onChange?.(0);
              }}
              style={st.round}
            >
              <Ionicons name="refresh" size={20} color="#fff" />
            </Tap>
          </View>

          <View style={st.center}>
            <Animated.View style={[st.ring, { transform: [{ scale: pulse }] }]}>
              <Txt w="extrabold" size={84} color="#fff" style={{ fontVariant: ['tabular-nums'], letterSpacing: -2 }}>
                {count}
              </Txt>
              <Txt w="semibold" size={16} color="rgba(255,255,255,0.8)">
                {complete ? 'MashaAllah, complete ✓' : target ? `of ${target}` : 'Tap anywhere'}
              </Txt>
            </Animated.View>
            {target ? (
              <View style={st.track}>
                <View style={[st.fill, { width: `${p * 100}%` }]} />
              </View>
            ) : null}
          </View>

          {fixedTarget === undefined && (
            <View style={st.targets}>
              {[33, 99, 100, null].map((n) => (
                <Tap
                  key={String(n)}
                  onPress={() => setTarget(n)}
                  style={[st.chip, { backgroundColor: target === n ? '#fff' : 'rgba(255,255,255,0.18)' }]}
                >
                  <Txt w="bold" size={14} color={target === n ? t.primary : '#fff'}>
                    {n ?? '∞'}
                  </Txt>
                </Tap>
              ))}
            </View>
          )}
          <Txt w="medium" size={13} color="rgba(255,255,255,0.7)" style={{ textAlign: 'center', marginTop: 14 }}>
            SubhanAllah · Alhamdulillah · Allahu Akbar
          </Txt>
        </Pressable>
      </LinearGradient>
    </Modal>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 250, height: 250, borderRadius: 125, borderWidth: 2, borderColor: 'rgba(255,255,255,0.35)', backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  track: { width: 220, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.25)', marginTop: 28, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: '#fff' },
  targets: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  chip: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
});
