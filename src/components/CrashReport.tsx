import React, { useState } from 'react';
import { Modal, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { clearLastCrash, readLastCrash } from '../crash';
import { useTheme } from '../theme';
import { Tap, Txt } from './ui';

/** Shows the error from the last crash, once, so it can be sent to the developer. */
export function CrashReport({ onClose }: { onClose?: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState(() => readLastCrash());
  if (!text) return onClose ? <View style={{ flex: 1 }} /> : null;
  const close = () => {
    clearLastCrash();
    setText(null);
    onClose?.();
  };
  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <View style={[s.wrap, { backgroundColor: t.bg, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
        <Txt w="bold" size={22}>Falah closed unexpectedly last time</Txt>
        <Txt muted size={15} style={{ marginTop: 6 }}>Sorry about that. Please share this report with the developer so it can be fixed.</Txt>
        <ScrollView style={[s.box, { backgroundColor: t.surface, borderColor: t.line }]}>
          <Txt size={12} selectable>{text}</Txt>
        </ScrollView>
        <Tap onPress={() => Share.share({ message: `Falah crash report\n\n${text}` }).catch(() => {})} style={[s.btn, { backgroundColor: t.primary }]}>
          <Txt w="bold" size={16} style={{ color: '#fff' }}>Share report</Txt>
        </Tap>
        <Tap onPress={close} style={[s.btn, { backgroundColor: t.surfaceAlt }]}>
          <Txt w="semibold" size={16}>Close</Txt>
        </Tap>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 20, gap: 12 },
  box: { flex: 1, borderWidth: 1, borderRadius: 14, padding: 12, marginTop: 8 },
  btn: { height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
