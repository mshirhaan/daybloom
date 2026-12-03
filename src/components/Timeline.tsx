import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { describeAnchor, PRAYER_AR, PRAYER_EMOJI, prayerLabel, PRAYERS, prayerSpend, prayerTimesFor } from '../prayer';
import { useStore } from '../store';
import { TASK_COLORS, tint, useTheme } from '../theme';
import { fmtDuration, fmtTime, minutesNow } from '../time';
import type { Occurrence, PrayerName } from '../types';
import { Tasbih } from './Tasbih';
import { haptic, Tap, Txt } from './ui';

type Row =
  | { kind: 'anchor'; min: number; emoji: string; title: string; sub: string; id: string }
  | { kind: 'task'; occ: Occurrence }
  | { kind: 'prayer'; name: PrayerName; label: string; min: number; end: number; key: string }
  | { kind: 'gap'; from: number; to: number }
  | { kind: 'now'; min: number };

const TIME_W = 62;
const PILL_W = 46;

export function Timeline({
  occ,
  date,
  isToday,
  isPast,
  now,
  onOpen,
  onAddAt,
}: {
  occ: Occurrence[];
  date: string;
  isToday: boolean;
  isPast: boolean;
  now: Date;
  onOpen: (o: Occurrence) => void;
  onAddAt: (min: number | null) => void;
}) {
  const t = useTheme();
  const { settings, toggleDone, done: doneMap, counts, setCount } = useStore();
  const [counter, setCounter] = useState<Occurrence | null>(null);
  const dayTimes = prayerTimesFor(date, settings.prayer);
  const fmt = (m: number) => fmtTime(m, settings.use24h);
  const nowMin = minutesNow(now);

  // Build ordered rows: wake anchor, tasks, bed anchor, with free gaps and a "now" marker.
  const timed = occ.filter((o) => o.start !== null);
  type El = { start: number; end: number; row: Row };
  const els: El[] = [
    { start: settings.wake, end: settings.wake, row: { kind: 'anchor' as const, id: 'wake', min: settings.wake, emoji: '☀️', title: 'Rise and shine', sub: 'Wake up' } },
    ...timed.map((o) => ({ start: o.start!, end: o.start! + o.task.duration, row: { kind: 'task', occ: o } as Row })),
    ...(dayTimes
      ? PRAYERS.map((name) => ({
          start: dayTimes[name],
          end: dayTimes[name] + prayerSpend(name, dayTimes, settings.prayer),
          row: {
            kind: 'prayer',
            name,
            label: prayerLabel(name, dayTimes),
            min: dayTimes[name],
            end: dayTimes[name] + prayerSpend(name, dayTimes, settings.prayer),
            key: `prayer:${name}@${date}`,
          } as Row,
        }))
      : []),
    { start: settings.bed, end: settings.bed, row: { kind: 'anchor' as const, id: 'bed', min: settings.bed, emoji: '🌙', title: 'Bedtime', sub: `Wind down from ${fmt(settings.bed - settings.windDownLead)}` } },
  ].sort((a, b) => a.start - b.start || (a.row.kind === 'anchor' && (a.row as any).id === 'wake' ? -1 : 0));

  const rows: Row[] = [];
  let cursor = -1;
  let nowPlaced = !isToday;
  for (const el of els) {
    if (!nowPlaced && nowMin < el.start && nowMin >= cursor) {
      rows.push({ kind: 'now', min: nowMin });
      nowPlaced = true;
    }
    if (cursor >= 0 && el.start - cursor >= 30) rows.push({ kind: 'gap', from: cursor, to: el.start });
    rows.push(el.row);
    if (!nowPlaced && nowMin >= el.start && nowMin < el.end) nowPlaced = true; // inside a running task
    cursor = Math.max(cursor, el.end);
  }
  if (!nowPlaced) rows.push({ kind: 'now', min: nowMin });

  const anytime = occ.filter((o) => o.start === null);

  return (
    <View style={{ marginTop: 18 }}>
      {rows.map((r, i) => {
        const first = i === 0;
        const last = i === rows.length - 1;
        const line = (
          <View pointerEvents="none" style={[s.line, { backgroundColor: t.line, top: first ? '50%' : 0, bottom: last ? '50%' : 0 }]} />
        );

        if (r.kind === 'now') {
          return (
            <View key={'now' + i} style={s.nowRow}>
              <View style={[s.nowPill, { backgroundColor: t.primary }]}>
                <Txt w="bold" size={11} color="#fff">
                  {fmt(r.min)}
                </Txt>
              </View>
              <View style={[s.nowLine, { backgroundColor: t.primary }]} />
            </View>
          );
        }

        if (r.kind === 'gap') {
          return (
            <View key={'gap' + i} style={s.row}>
              <View style={{ width: TIME_W }} />
              <View style={s.pillCol}>{line}</View>
              <Tap onPress={() => onAddAt(Math.ceil(r.from / 5) * 5)} style={[s.gap, { borderColor: t.line }]}>
                <Txt w="medium" size={13} muted>
                  {fmtDuration(r.to - r.from)} free
                </Txt>
                <Ionicons name="add" size={16} color={t.muted} />
              </Tap>
            </View>
          );
        }

        if (r.kind === 'prayer') {
          const prayed = !!doneMap[r.key];
          const past = isPast || (isToday && nowMin >= r.end);
          return (
            <View key={r.key} style={s.row}>
              <Txt w="semibold" size={12.5} color={t.primary} style={s.time}>
                {fmt(r.min)}
              </Txt>
              <View style={s.pillCol}>
                {line}
                <View style={[s.anchor, { backgroundColor: prayed ? t.primary : t.primary + '22', borderColor: t.bg }]}>
                  <Txt size={17}>{PRAYER_EMOJI[r.name]}</Txt>
                </View>
              </View>
              <View style={[s.body, s.prayerBody, { backgroundColor: t.primary + (t.dark ? '1C' : '10'), borderColor: t.primary + '30', opacity: past && !prayed ? 0.75 : 1 }]}>
                <View style={{ flex: 1 }}>
                  <Txt w="bold" size={15.5} color={t.text}>
                    {r.label} <Txt w="medium" size={13.5} color={t.primary}>{PRAYER_AR[r.name]}</Txt>
                  </Txt>
                  <Txt w="medium" size={12.5} muted>
                    {prayed
                      ? 'Prayed · alhamdulillah'
                      : `Until ${fmt(r.end)}${settings.prayer.alert[r.name] === 'off' ? ' · no alert' : ''}`}
                  </Txt>
                </View>
                <Check
                  done={prayed}
                  color={t.primary}
                  onPress={() => {
                    haptic(prayed ? 'light' : 'success');
                    toggleDone(r.key);
                  }}
                />
              </View>
            </View>
          );
        }

        if (r.kind === 'anchor') {
          const past = isPast || (isToday && nowMin > r.min);
          return (
            <View key={r.id} style={[s.row, { opacity: past ? 0.55 : 1 }]}>
              <Txt w="semibold" size={12.5} muted style={s.time}>
                {fmt(r.min)}
              </Txt>
              <View style={s.pillCol}>
                {line}
                <View style={[s.anchor, { backgroundColor: t.surfaceAlt, borderColor: t.bg }]}>
                  <Txt size={18}>{r.emoji}</Txt>
                </View>
              </View>
              <View style={[s.body, { flexDirection: 'column', alignItems: 'flex-start' }]}>
                <Txt w="bold" size={15.5}>
                  {r.title}
                </Txt>
                <Txt size={12.5} muted>
                  {r.sub}
                </Txt>
              </View>
            </View>
          );
        }

        const { task, done, key } = r.occ;
        const c = TASK_COLORS[task.color];
        const start = r.occ.start!;
        const count = counts[key] ?? 0;
        const end = start + task.duration;
        const running = isToday && !done && nowMin >= start && nowMin < end;
        const h = Math.max(52, Math.min(132, task.duration * 0.95));
        const progress = running ? (nowMin - start) / task.duration : 0;
        return (
          <View key={key} style={[s.row, { minHeight: h + 14 }]}>
            <Txt w="semibold" size={12.5} color={running ? c : t.muted} style={s.time}>
              {fmt(start)}
            </Txt>
            <View style={s.pillCol}>
              {line}
              <View style={[s.pill, { height: h, backgroundColor: done ? c : tint(c, t, 1.5), borderColor: t.bg }]}>
                {running && <View style={[s.pillFill, { height: `${progress * 100}%`, backgroundColor: c + '55' }]} />}
                <Txt size={20}>{task.emoji}</Txt>
              </View>
            </View>
            <Tap onPress={() => onOpen(r.occ)} scale={0.98} style={[s.body, running && { backgroundColor: tint(c, t, 0.7), borderRadius: 16, paddingHorizontal: 12, marginLeft: 2 }]}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Txt w="medium" size={12.5} color={running ? c : t.muted}>
                  {task.duration ? `${fmt(start)} – ${fmt(end)} · ${fmtDuration(task.duration)}` : fmt(start)}
                  {task.repeat !== 'none' ? '  ↻' : ''}
                  {task.reminder !== null ? '  🔔' : ''}
                </Txt>
                {(task.anchor || task.goal) && (
                  <View style={s.tags}>
                    {task.anchor && (
                      <View style={[s.tag, { backgroundColor: t.primary + '18' }]}>
                        <Txt w="semibold" size={11.5} color={t.primary}>
                          🕌 {describeAnchor(task)}
                        </Txt>
                      </View>
                    )}
                    {task.goal && (
                      <View style={[s.tag, { backgroundColor: tint(c, t) }]}>
                        <Txt w="semibold" size={11.5} color={c}>
                          {task.goal.unit === 'pages' ? `📖 ${task.goal.amount} page${task.goal.amount > 1 ? 's' : ''}` : `📿 ${Math.min(count, task.goal.amount)}/${task.goal.amount}`}
                        </Txt>
                      </View>
                    )}
                  </View>
                )}
                <Txt
                  w="bold"
                  size={16}
                  numberOfLines={2}
                  color={done ? t.muted : t.text}
                  style={done ? { textDecorationLine: 'line-through' } : undefined}
                >
                  {task.title}
                </Txt>
                {running && (
                  <Txt w="semibold" size={12.5} color={c} style={{ marginTop: 2 }}>
                    {fmtDuration(end - nowMin)} left
                  </Txt>
                )}
              </View>
              <Check
                done={done}
                color={c}
                onPress={() => {
                  if (!done && task.goal?.unit === 'times') return setCounter(r.occ);
                  haptic(done ? 'light' : 'success');
                  toggleDone(key);
                }}
              />
            </Tap>
          </View>
        );
      })}
      <Tasbih
        visible={!!counter}
        title={counter ? `${counter.task.emoji} ${counter.task.title}` : ''}
        target={counter?.task.goal?.amount}
        initial={counter ? counts[counter.key] ?? 0 : 0}
        onChange={(n) => counter && setCount(counter.key, n, counter.task.goal?.amount)}
        onClose={() => setCounter(null)}
      />

      <View style={s.anyHead}>
        <Txt w="bold" size={12} muted style={{ letterSpacing: 0.8, textTransform: 'uppercase' }}>
          Anytime
        </Txt>
        <Tap onPress={() => onAddAt(null)} style={[s.smallAdd, { backgroundColor: t.surfaceAlt }]}>
          <Ionicons name="add" size={15} color={t.textSoft} />
          <Txt w="semibold" size={12.5} color={t.textSoft}>
            Add
          </Txt>
        </Tap>
      </View>
      {anytime.length === 0 ? (
        <Txt size={13.5} muted style={{ marginBottom: 8 }}>
          Things to get done today, whenever you find the time.
        </Txt>
      ) : (
        anytime.map((o) => {
          const c = TASK_COLORS[o.task.color];
          return (
            <Tap key={o.key} onPress={() => onOpen(o)} scale={0.98} style={[s.anyRow, { backgroundColor: t.surface, borderColor: t.line }]}>
              <View style={[s.anyEmoji, { backgroundColor: tint(c, t) }]}>
                <Txt size={17}>{o.task.emoji}</Txt>
              </View>
              <Txt
                w="semibold"
                size={15}
                style={[{ flex: 1 }, o.done && { textDecorationLine: 'line-through' }]}
                color={o.done ? t.muted : t.text}
                numberOfLines={2}
              >
                {o.task.title}
              </Txt>
              <Check
                done={o.done}
                color={c}
                onPress={() => {
                  haptic(o.done ? 'light' : 'success');
                  toggleDone(o.key);
                }}
              />
            </Tap>
          );
        })
      )}
    </View>
  );
}

function Check({ done, color, onPress }: { done: boolean; color: string; onPress: () => void }) {
  return (
    <Tap
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      hitSlop={12}
      onPress={onPress}
      scale={0.85}
      style={[s.check, { borderColor: color, backgroundColor: done ? color : 'transparent' }]}
    >
      {done && <Ionicons name="checkmark" size={17} color="#fff" />}
    </Tap>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  time: { width: TIME_W, textAlign: 'left', fontVariant: ['tabular-nums'] },
  pillCol: { width: PILL_W, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', paddingVertical: 7 },
  line: { position: 'absolute', width: 2, left: PILL_W / 2 - 1 },
  pill: { width: PILL_W, borderRadius: PILL_W / 2, alignItems: 'center', justifyContent: 'center', borderWidth: 3, overflow: 'hidden' },
  pillFill: { position: 'absolute', top: 0, left: 0, right: 0 },
  anchor: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 3, marginVertical: 4 },
  body: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingVertical: 8 },
  gap: { flex: 1, marginLeft: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 9, marginVertical: 6 },
  check: { width: 28, height: 28, borderRadius: 14, borderWidth: 2.2, alignItems: 'center', justifyContent: 'center' },
  nowRow: { flexDirection: 'row', alignItems: 'center', height: 22, zIndex: 2 },
  nowPill: { width: TIME_W - 6, paddingVertical: 3, borderRadius: 8, alignItems: 'center' },
  nowLine: { flex: 1, height: 2, borderRadius: 1, marginLeft: 6 },
  prayerBody: { borderRadius: 16, borderWidth: 1, paddingHorizontal: 12, marginLeft: 8, marginVertical: 4 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 5 },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  anyHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 28, marginBottom: 12 },
  smallAdd: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  anyRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, marginBottom: 8 },
  anyEmoji: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
