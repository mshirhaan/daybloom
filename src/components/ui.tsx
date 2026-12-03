import * as Haptics from 'expo-haptics';
import React, { useRef } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  Switch,
  Text,
  TextProps,
  View,
  ViewStyle,
} from 'react-native';
import { F, useTheme } from '../theme';

export function haptic(kind: 'light' | 'medium' | 'success' | 'select' = 'light') {
  if (Platform.OS === 'web') return;
  if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  else if (kind === 'select') Haptics.selectionAsync().catch(() => {});
  else Haptics.impactAsync(kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

type Weight = keyof typeof F;
export function Txt({
  w = 'medium',
  size = 15,
  color,
  muted,
  style,
  ...rest
}: TextProps & { w?: Weight; size?: number; color?: string; muted?: boolean }) {
  const t = useTheme();
  return (
    <Text
      {...rest}
      style={[
        { fontFamily: F[w], fontSize: size, color: color ?? (muted ? t.muted : t.text), letterSpacing: size >= 22 ? -0.4 : -0.1 },
        style,
      ]}
    />
  );
}

const APressable = Animated.createAnimatedComponent(Pressable);

/** Pressable that gently scales down when pressed. */
export function Tap({ style, children, scale = 0.97, ...rest }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; scale?: number }) {
  const v = useRef(new Animated.Value(1)).current;
  const to = (x: number) => Animated.spring(v, { toValue: x, useNativeDriver: Platform.OS !== 'web', speed: 40, bounciness: 6 }).start();
  return (
    <APressable {...rest} onPressIn={() => to(scale)} onPressOut={() => to(1)} style={[style, { transform: [{ scale: v }] }]}>
      {children}
    </APressable>
  );
}

export function Chip({ label, active, onPress, color }: { label: string; active: boolean; onPress: () => void; color?: string }) {
  const t = useTheme();
  const c = color ?? t.text;
  return (
    <Tap
      onPress={() => {
        haptic('select');
        onPress();
      }}
      style={[
        styles.chip,
        { backgroundColor: active ? c : t.surfaceAlt, borderColor: active ? c : 'transparent' },
      ]}
    >
      <Txt w="semibold" size={13.5} color={active ? (color ? '#fff' : t.bg) : t.textSoft}>
        {label}
      </Txt>
    </Tap>
  );
}

export function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  const t = useTheme();
  return (
    <Switch
      value={value}
      onValueChange={(v) => {
        haptic('select');
        onChange(v);
      }}
      trackColor={{ false: t.line, true: t.primary }}
      thumbColor="#fff"
      ios_backgroundColor={t.line}
    />
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }, style]}>{children}</View>;
}

export function SectionLabel({ children }: { children: string }) {
  return (
    <Txt w="bold" size={12} muted style={{ letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 10, marginTop: 22 }}>
      {children}
    </Txt>
  );
}

export const styles = StyleSheet.create({
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1 },
  card: { borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
});
