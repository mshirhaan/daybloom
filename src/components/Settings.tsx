import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Alert, Modal, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getPermission, hasExactAlarms, requestExactAlarms, requestPermission, sendTestNotification } from '../notifications';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { fmtDuration, fmtTime } from '../time';
import { Logo } from './Logo';
import { Card, Chip, SectionLabel, Tap, Toggle, Txt } from './ui';
import { TimeWheel } from './WheelPicker';

export function SettingsScreen({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { settings: s, updateSettings, resetAll } = useStore();
  const [open, setOpen] = useState<'wake' | 'bed' | null>(null);
  const [perm, setPerm] = useState(true);
  const [exact, setExact] = useState(true);

  useEffect(() => {
    if (!visible) return;
    getPermission().then(setPerm);
    hasExactAlarms().then(setExact);
  }, [visible]);

  const fmt = (m: number) => fmtTime(m, s.use24h);
  const sleep = ((s.wake - s.bed + 1440) % 1440) || 1440;

  const Row = ({ icon, label, sub, right, onPress, last }: { icon: string; label: string; sub?: string; right?: React.ReactNode; onPress?: () => void; last?: boolean }) => (
    <Tap onPress={onPress} disabled={!onPress} scale={onPress ? 0.98 : 1} style={[st.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.line }]}>
      <Txt size={20} style={{ width: 30 }}>
        {icon}
      </Txt>
      <View style={{ flex: 1 }}>
        <Txt w="semibold" size={15.5}>
          {label}
        </Txt>
        {sub ? (
          <Txt size={12.5} muted style={{ marginTop: 1 }}>
            {sub}
          </Txt>
        ) : null}
      </View>
      {right}
    </Tap>
  );

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
        <View style={st.header}>
          <Txt w="extrabold" size={28}>
            Settings
          </Txt>
          <Tap accessibilityLabel="Close settings" onPress={onClose} style={[st.close, { backgroundColor: t.surfaceAlt }]}>
            <Ionicons name="close" size={20} color={t.text} />
          </Tap>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
          <SectionLabel>Your rhythm</SectionLabel>
          <Card>
            <Row icon="☀️" label="Wake up" sub="Your day starts here" onPress={() => setOpen(open === 'wake' ? null : 'wake')} right={<Pill text={fmt(s.wake)} active={open === 'wake'} />} />
            {open === 'wake' && <TimeWheel value={s.wake} onChange={(v) => updateSettings({ wake: v })} use24h={s.use24h} />}
            <Row icon="🌙" label="Bedtime" sub={`${fmtDuration(sleep)} of sleep`} onPress={() => setOpen(open === 'bed' ? null : 'bed')} right={<Pill text={fmt(s.bed)} active={open === 'bed'} />} last={open !== 'bed'} />
            {open === 'bed' && <TimeWheel value={s.bed} onChange={(v) => updateSettings({ bed: v })} use24h={s.use24h} />}
          </Card>

          <SectionLabel>Reminders</SectionLabel>
          {Platform.OS !== 'web' && !perm && (
            <Tap
              onPress={async () => setPerm(await requestPermission())}
              style={[st.banner, { backgroundColor: t.primary }]}
            >
              <Ionicons name="notifications" size={20} color="#fff" />
              <Txt w="bold" size={14.5} color="#fff" style={{ flex: 1 }}>
                Notifications are off. Tap to turn them on.
              </Txt>
            </Tap>
          )}
          <Card>
            <Row icon="⏰" label="Wake-up alarm" sub="A gentle nudge with your plan for the day" right={<Toggle value={s.wakeAlarm} onChange={(v) => updateSettings({ wakeAlarm: v })} />} />
            <Row icon="🛌" label="Wind-down reminder" sub={`${s.windDownLead} min before bedtime`} right={<Toggle value={s.windDown} onChange={(v) => updateSettings({ windDown: v })} />} last={!s.windDown} />
            {s.windDown && (
              <View style={[st.chips, { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.line }]}>
                {[15, 30, 45, 60].map((m) => (
                  <Chip key={m} label={`${m} min`} active={s.windDownLead === m} onPress={() => updateSettings({ windDownLead: m })} />
                ))}
              </View>
            )}
            <Row icon="✅" label="Time’s-up alerts" sub="Know when a task ends and what’s next" right={<Toggle value={s.endAlerts} onChange={(v) => updateSettings({ endAlerts: v })} />} last />
          </Card>
          <Txt w="semibold" size={13} muted style={{ marginTop: 14, marginBottom: 8 }}>
            Default reminder for new tasks
          </Txt>
          <View style={st.wrap}>
            {[
              { l: 'None', v: null },
              { l: 'At start', v: 0 },
              { l: '5 min', v: 5 },
              { l: '10 min', v: 10 },
              { l: '15 min', v: 15 },
            ].map((o) => (
              <Chip key={o.l} label={o.l} active={s.defaultReminder === o.v} onPress={() => updateSettings({ defaultReminder: o.v })} />
            ))}
          </View>
          {Platform.OS !== 'web' && (
            <Card style={{ marginTop: 14 }}>
              {Platform.OS === 'android' && (
                <Row
                  icon="🎯"
                  label="Precise timing"
                  sub={exact ? 'On: reminders arrive on the minute' : 'Off: reminders may be a few minutes late. Tap to allow.'}
                  onPress={exact ? undefined : async () => setExact(await requestExactAlarms())}
                  right={exact ? <Ionicons name="checkmark-circle" size={22} color="#22C08A" /> : <Ionicons name="chevron-forward" size={18} color={t.muted} />}
                />
              )}
              <Row icon="🔔" label="Send a test reminder" sub="Arrives in 3 seconds" onPress={async () => ((await requestPermission()) ? sendTestNotification() : setPerm(false))} right={<Ionicons name="chevron-forward" size={18} color={t.muted} />} last />
            </Card>
          )}

          <SectionLabel>Appearance</SectionLabel>
          <View style={[st.segment, { backgroundColor: t.surfaceAlt }]}>
            {(['system', 'light', 'dark'] as const).map((m) => (
              <Tap key={m} onPress={() => updateSettings({ theme: m })} style={[st.segItem, s.theme === m && { backgroundColor: t.surface }]}>
                <Txt w="semibold" size={14} color={s.theme === m ? t.text : t.muted}>
                  {m === 'system' ? 'Auto' : m === 'light' ? 'Light' : 'Dark'}
                </Txt>
              </Tap>
            ))}
          </View>
          <Card style={{ marginTop: 12 }}>
            <Row icon="🕐" label="24-hour time" sub={s.use24h ? '18:30' : '6:30 PM'} right={<Toggle value={s.use24h} onChange={(v) => updateSettings({ use24h: v })} />} last />
          </Card>

          <View style={st.about}>
            <Logo size={56} />
            <Txt w="extrabold" size={18} style={{ marginTop: 10 }}>
              Falah · فلاح
            </Txt>
            <Txt size={13} muted style={{ textAlign: 'center', marginTop: 4, lineHeight: 19 }}>
              Muslim Day Planner · Version 1.2 · Free forever{'\n'}No ads, no account, no tracking.{'\n'}Your plans stay on this device.
            </Txt>
            <Txt size={11.5} muted style={{ textAlign: 'center', marginTop: 10, lineHeight: 16 }}>
              Prayer times calculated with the open-source Adhan library.{'\n'}Adhan recording by Aaqib Azeez, CC BY-SA 4.0, via Wikimedia Commons.{'\n'}City search by Open-Meteo.
            </Txt>
          </View>

          <Tap
            onPress={() =>
              Alert.alert('Erase everything?', 'All tasks and settings will be deleted from this device.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Erase', style: 'destructive', onPress: () => (resetAll(), onClose()) },
              ])
            }
            style={[st.reset, { backgroundColor: t.surfaceAlt }]}
          >
            <Txt w="bold" size={14.5} color={t.danger}>
              Erase all data
            </Txt>
          </Tap>
        </ScrollView>
      </View>
    </Modal>
  );
}

function Pill({ text, active }: { text: string; active: boolean }) {
  const t = useTheme();
  return (
    <View style={[st.pill, { backgroundColor: active ? t.primary : t.surfaceAlt }]}>
      <Txt w="bold" size={14} color={active ? '#fff' : t.text}>
        {text}
      </Txt>
    </View>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4 },
  close: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 14 },
  pill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12 },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 14, flexWrap: 'wrap' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 18, marginBottom: 12 },
  segment: { flexDirection: 'row', borderRadius: 14, padding: 4 },
  segItem: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 11 },
  about: { alignItems: 'center', marginTop: 36 },
  reset: { alignItems: 'center', paddingVertical: 15, borderRadius: 18, marginTop: 28 },
});
