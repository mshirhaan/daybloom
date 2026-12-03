import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { useNow } from '../hooks';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { fromKey, greeting, minutesNow, monthName, relativeDayLabel, todayKey, weekdayLong } from '../time';
import { Logo } from './Logo';
import { NowCard } from './NowCard';
import { SettingsScreen } from './Settings';
import { SheetTarget, TaskSheet } from './TaskSheet';
import { Timeline } from './Timeline';
import { haptic, Tap, Txt } from './ui';
import { WeekStrip } from './WeekStrip';

export function Today() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const now = useNow(1000);
  const { occurrencesFor, seedSampleDay } = useStore();
  const [selected, setSelected] = useState(todayKey());
  const [sheet, setSheet] = useState<SheetTarget | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const today = todayKey();
  const isToday = selected === today;
  const occ = occurrencesFor(selected);
  const done = occ.filter((o) => o.done).length;
  const empty = occ.length === 0;

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 10, paddingHorizontal: 20, paddingBottom: insets.bottom + 120 }} showsVerticalScrollIndicator={false}>
        <View style={st.header}>
          <View style={{ flex: 1 }}>
            <Txt w="semibold" size={14} muted>
              {isToday ? `${greeting(minutesNow(now))} 👋` : relativeDayLabel(selected)}
            </Txt>
            <Txt w="extrabold" size={28} numberOfLines={1}>
              {isToday ? weekdayLong(selected) : `${monthName(selected).slice(0, 3)} ${fromKey(selected).getDate()}`}
              {isToday && (
                <Txt w="extrabold" size={28} muted>
                  {' '}
                  {fromKey(selected).getDate()}
                </Txt>
              )}
            </Txt>
          </View>
          {!empty && <ProgressRing done={done} total={occ.length} />}
          <Tap accessibilityLabel="Settings" onPress={() => setSettingsOpen(true)} style={[st.iconBtn, { backgroundColor: t.surface, borderColor: t.line }]}>
            <Ionicons name="settings-outline" size={20} color={t.text} />
          </Tap>
        </View>

        <View style={{ marginTop: 18 }}>
          <WeekStrip selected={selected} onSelect={setSelected} />
        </View>

        {isToday && <NowCard occ={occ} now={now} onOpen={(o) => setSheet({ occ: o, date: o.date })} />}

        {empty && (
          <View style={[st.empty, { backgroundColor: t.surface, borderColor: t.line }]}>
            <Logo size={64} />
            <Txt w="extrabold" size={20} style={{ marginTop: 14 }}>
              A blank canvas
            </Txt>
            <Txt w="medium" size={14.5} muted style={{ textAlign: 'center', marginTop: 6, lineHeight: 21 }}>
              Add a few things you want to do {isToday ? 'today' : 'this day'}.{'\n'}We’ll keep the time and remind you.
            </Txt>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
              <Tap onPress={() => setSheet({ date: selected })} style={[st.emptyBtn, { backgroundColor: t.primary }]}>
                <Txt w="bold" size={14.5} color="#fff">
                  Add a task
                </Txt>
              </Tap>
              {isToday && (
                <Tap onPress={seedSampleDay} style={[st.emptyBtn, { backgroundColor: t.surfaceAlt }]}>
                  <Txt w="bold" size={14.5} color={t.textSoft}>
                    Sample day
                  </Txt>
                </Tap>
              )}
            </View>
          </View>
        )}

        <Timeline
          occ={occ}
          isToday={isToday}
          isPast={selected < today}
          now={now}
          onOpen={(o) => setSheet({ occ: o, date: o.date })}
          onAddAt={(m) => setSheet({ date: selected, start: m })}
        />
      </ScrollView>

      <Tap
        accessibilityLabel="Add task"
        onPress={() => {
          haptic('medium');
          setSheet({ date: selected });
        }}
        style={[st.fab, { bottom: insets.bottom + 24 }]}
        scale={0.9}
      >
        <LinearGradient colors={t.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.fabInner}>
          <Ionicons name="add" size={32} color="#fff" />
        </LinearGradient>
      </Tap>

      <TaskSheet target={sheet} onClose={() => setSheet(null)} />
      <SettingsScreen visible={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </View>
  );
}

function ProgressRing({ done, total }: { done: number; total: number }) {
  const t = useTheme();
  const r = 18;
  const c = 2 * Math.PI * r;
  const p = total ? done / total : 0;
  return (
    <View style={st.ring} accessibilityLabel={`${done} of ${total} done`}>
      <Svg width={46} height={46} viewBox="0 0 46 46">
        <Circle cx={23} cy={23} r={r} stroke={t.line} strokeWidth={5} fill="none" />
        {p > 0 && <Circle
          cx={23}
          cy={23}
          r={r}
          stroke={p === 1 ? '#22C08A' : t.primary}
          strokeWidth={5}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c * p} ${c}`}
          transform="rotate(-90 23 23)"
        />}
      </Svg>
      <View style={StyleSheet.absoluteFill}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Txt w="bold" size={11.5}>
            {done}/{total}
          </Txt>
        </View>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  ring: { width: 46, height: 46 },
  empty: { alignItems: 'center', padding: 26, borderRadius: 26, borderWidth: StyleSheet.hairlineWidth, marginTop: 18 },
  emptyBtn: { paddingHorizontal: 18, paddingVertical: 12, borderRadius: 999 },
  fab: { position: 'absolute', right: 22, shadowColor: '#FF6A55', shadowOpacity: 0.4, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 10, borderRadius: 32 },
  fabInner: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
});
