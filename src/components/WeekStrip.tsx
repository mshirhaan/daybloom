import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { addDays, fromKey, monthName, todayKey } from '../time';
import { haptic, Tap, Txt } from './ui';

const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function WeekStrip({ selected, onSelect }: { selected: string; onSelect: (k: string) => void }) {
  const t = useTheme();
  const { occurrencesFor } = useStore();
  const today = todayKey();
  const wd = (fromKey(selected).getDay() + 6) % 7; // Monday-first
  const monday = addDays(selected, -wd);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));

  return (
    <View>
      <View style={s.monthRow}>
        <Txt w="bold" size={15}>
          {monthName(selected)} <Txt w="medium" size={15} muted>{fromKey(selected).getFullYear()}</Txt>
        </Txt>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          {selected !== today && (
            <Tap onPress={() => onSelect(today)} style={[s.todayBtn, { backgroundColor: t.surfaceAlt }]}>
              <Txt w="semibold" size={12.5} color={t.primary}>
                Today
              </Txt>
            </Tap>
          )}
          <Tap accessibilityLabel="Previous week" onPress={() => onSelect(addDays(selected, -7))} style={[s.arrow, { backgroundColor: t.surfaceAlt }]}>
            <Ionicons name="chevron-back" size={16} color={t.textSoft} />
          </Tap>
          <Tap accessibilityLabel="Next week" onPress={() => onSelect(addDays(selected, 7))} style={[s.arrow, { backgroundColor: t.surfaceAlt }]}>
            <Ionicons name="chevron-forward" size={16} color={t.textSoft} />
          </Tap>
        </View>
      </View>
      <View style={s.row}>
        {days.map((k) => {
          const sel = k === selected;
          const isToday = k === today;
          const occ = occurrencesFor(k);
          const has = occ.length > 0;
          const allDone = has && occ.every((o) => o.done);
          const inner = (
            <>
              <Txt w="semibold" size={11.5} color={sel ? 'rgba(255,255,255,0.85)' : t.muted}>
                {LETTERS[fromKey(k).getDay()]}
              </Txt>
              <Txt w="bold" size={17} color={sel ? '#fff' : isToday ? t.primary : t.text} style={{ marginTop: 2 }}>
                {fromKey(k).getDate()}
              </Txt>
              <View
                style={[
                  s.dot,
                  { backgroundColor: !has ? 'transparent' : sel ? '#fff' : allDone ? '#22C08A' : t.muted, opacity: sel ? 0.9 : 0.7 },
                ]}
              />
            </>
          );
          return (
            <Tap
              key={k}
              accessibilityLabel={k}
              onPress={() => {
                haptic('select');
                onSelect(k);
              }}
              style={{ flex: 1 }}
            >
              {sel ? (
                <LinearGradient colors={t.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.day}>
                  {inner}
                </LinearGradient>
              ) : (
                <View style={s.day}>{inner}</View>
              )}
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  monthRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  arrow: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  todayBtn: { paddingHorizontal: 12, height: 30, borderRadius: 15, justifyContent: 'center' },
  row: { flexDirection: 'row', gap: 4 },
  day: { alignItems: 'center', paddingVertical: 9, borderRadius: 16 },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 5 },
});
