import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { PRAYER_EMOJI, prayerLabel, PRAYERS, prayerSpend, prayerTimesFor } from '../prayer';
import { useStore } from '../store';
import { TASK_COLORS, useTheme } from '../theme';
import { fmtCountdown, fmtDuration, fmtTime, minutesNow, todayKey } from '../time';
import type { Occurrence } from '../types';
import { Txt } from './ui';

/** The hero card: what's happening right now and how much time is left. */
export function NowCard({ occ, now, onOpen }: { occ: Occurrence[]; now: Date; onOpen: (o: Occurrence) => void }) {
  const t = useTheme();
  const { settings, done } = useStore();
  const nowMin = minutesNow(now);
  const timed = occ.filter((o) => o.start !== null);
  const current = timed.find((o) => !o.done && nowMin >= o.start! && nowMin < o.start! + Math.max(o.task.duration, 1));

  // Upcoming things: unfinished tasks and today's remaining prayers.
  const today = todayKey();
  const times = prayerTimesFor(today, settings.prayer);
  type Ev = { start: number; title: string; emoji: string; prayer: boolean };
  const events: Ev[] = [
    ...timed.filter((o) => !o.done && o.start! > nowMin).map((o) => ({ start: o.start!, title: o.task.title, emoji: o.task.emoji, prayer: false })),
    ...(times
      ? PRAYERS.filter((n) => times[n] > nowMin && !done[`prayer:${n}@${today}`]).map((n) => ({
          start: times[n],
          title: prayerLabel(n, times),
          emoji: PRAYER_EMOJI[n],
          prayer: true,
        }))
      : []),
  ].sort((a, b) => a.start - b.start);
  const next = events[0];
  // Inside a prayer's block (time spent at the masjid / sunnah) and not ticked yet: the prayer comes first.
  const inPrayer = times
    ? PRAYERS.find((n) => !done[`prayer:${n}@${today}`] && nowMin >= times[n] && nowMin < times[n] + prayerSpend(n, times, settings.prayer))
    : undefined;
  const fmt = (m: number) => fmtTime(m, settings.use24h);

  let label: string, title: string, emoji: string, big: string, sub: string, progress: number | null = null;
  let colors: readonly [string, string, ...string[]] = t.gradient;

  if (inPrayer && times) {
    const start = times[inPrayer];
    const spend = prayerSpend(inPrayer, times, settings.prayer);
    const end = start + spend;
    label = 'Now';
    title = prayerLabel(inPrayer, times);
    emoji = PRAYER_EMOJI[inPrayer];
    big = fmtCountdown((end - nowMin) * 60);
    sub = `left · until ${fmt(end)}`;
    progress = Math.min(1, (nowMin - start) / spend);
  } else if (current) {
    const { duration, title: ti, emoji: em, color } = current.task;
    const start = current.start;
    const end = start! + duration;
    const leftSec = (end - nowMin) * 60;
    label = 'Now';
    title = ti;
    emoji = em;
    big = fmtCountdown(leftSec);
    sub = `left · ends ${fmt(end)}`;
    progress = duration ? Math.min(1, (nowMin - start!) / duration) : 1;
    const c = TASK_COLORS[color];
    colors = [c, shade(c, -18)];
  } else if (nowMin < settings.wake && !next?.prayer) {
    label = 'Sleeping';
    title = 'Rest well';
    emoji = '🌙';
    big = fmtCountdown((settings.wake - nowMin) * 60);
    sub = `until wake-up at ${fmt(settings.wake)}`;
    colors = ['#5B5BD6', '#3E3A8C'];
  } else if (next) {
    label = next.prayer ? 'Next prayer' : 'Free time';
    title = next.prayer ? next.title : `Next: ${next.title}`;
    emoji = next.emoji;
    big = fmtCountdown((next.start - nowMin) * 60);
    sub = `until ${fmt(next.start)}`;
  } else if (nowMin >= settings.bed - settings.windDownLead) {
    label = 'Wind down';
    title = 'Time to slow down';
    emoji = '🌙';
    const left = settings.bed - nowMin;
    big = left > 0 ? fmtCountdown(left * 60) : 'Bedtime';
    sub = left > 0 ? `until bedtime at ${fmt(settings.bed)}` : 'Sleep well. Tomorrow is a new day.';
    colors = ['#5B5BD6', '#3E3A8C'];
  } else {
    const total = timed.length;
    const done = occ.filter((o) => o.done).length;
    label = 'All clear';
    title = total ? 'Nothing else scheduled' : 'Open day';
    emoji = total && done === occ.length ? '🎉' : '🌤️';
    big = fmtDuration(Math.max(0, settings.bed - nowMin));
    sub = `of free time until bedtime`;
  }

  const busyUntil = inPrayer && times ? times[inPrayer] + prayerSpend(inPrayer, times, settings.prayer) : current ? current.start! + current.task.duration : null;
  const nextAfter = busyUntil !== null ? events.find((e) => e.start >= busyUntil) ?? null : null;

  return (
    <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.card}>
      <View style={s.top}>
        <View style={s.badge}>
          {(current || inPrayer) && <View style={s.live} />}
          <Txt w="bold" size={11} color="#fff" style={{ letterSpacing: 1, textTransform: 'uppercase' }}>
            {label}
          </Txt>
        </View>
        <Txt size={26}>{emoji}</Txt>
      </View>
      <Txt w="bold" size={18} color="#fff" numberOfLines={1} onPress={() => current && onOpen(current)}>
        {title}
      </Txt>
      <View style={s.timeRow}>
        <Txt w="extrabold" size={40} color="#fff" style={{ fontVariant: ['tabular-nums'], letterSpacing: -1 }}>
          {big}
        </Txt>
        <Txt w="semibold" size={13.5} color="rgba(255,255,255,0.85)" style={{ marginLeft: 8, marginBottom: 8, flexShrink: 1 }}>
          {sub}
        </Txt>
      </View>
      {progress !== null && (
        <View style={s.track}>
          <View style={[s.fill, { width: `${Math.max(3, progress * 100)}%` }]} />
        </View>
      )}
      {nextAfter && (
        <Txt w="semibold" size={13} color="rgba(255,255,255,0.9)" style={{ marginTop: 12 }} numberOfLines={1}>
          Up next · {nextAfter.emoji} {nextAfter.title} at {fmt(nextAfter.start)}
        </Txt>
      )}
    </LinearGradient>
  );
}

function shade(hex: string, pct: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + (pct / 100) * 255)));
  const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

const s = StyleSheet.create({
  card: { borderRadius: 26, padding: 20, marginTop: 18 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.22)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  live: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#fff' },
  timeRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 4 },
  track: { height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.28)', marginTop: 12, overflow: 'hidden' },
  fill: { height: 7, borderRadius: 4, backgroundColor: '#fff' },
});
