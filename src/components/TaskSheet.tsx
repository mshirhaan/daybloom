import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAYER_EMOJI, PRAYER_LABEL, prayerLabel, PRAYERS, prayerSpend, prayerTimesFor, resolveStart } from '../prayer';
import { useStore } from '../store';
import { COLOR_KEYS, ColorKey, F, TASK_COLORS, tint, useTheme } from '../theme';
import { addDays, dayShort, fmtDuration, fmtTime, fromKey, minutesNow, relativeDayLabel, todayKey } from '../time';
import type { Goal, Occurrence, PrayerAnchor, PrayerName, Repeat, Task } from '../types';
import { haptic, Chip, SectionLabel, Tap, Txt } from './ui';
import { TimeWheel } from './WheelPicker';

const EMOJIS = ['✨', '📖', '📿', '🤲', '🕌', '🕋', '🌙', '💻', '📚', '📖', '✍️', '🧘', '🏃', '🏋️', '🚶', '🚴', '🥗', '🍳', '☕', '🥞', '💧', '💊', '😴', '🛁', '🧹', '🛒', '📞', '👥', '📧', '🎯', '💡', '🎨', '🎵', '🎮', '🙏', '❤️', '👶', '🐶', '🌱', '🚗', '✈️', '💰', '🏠', '📝', '🎓', '🧠'];

const KEYWORDS: [RegExp, string][] = [
  [/quran|qur'an|surah|surat|tilawa|recit/i, '📖'], [/dhikr|zikr|adhkar|azkar|tasbih|istighfar/i, '📿'],
  [/durood|durud|darood|salawat|dua|du'a/i, '🤲'], [/masjid|mosque|jumu|salah|namaz|prayer|tahajjud|sunnah/i, '🕌'],
  [/run|jog/i, '🏃'], [/gym|workout|lift|exercise|train/i, '🏋️'], [/walk/i, '🚶'], [/bike|cycl/i, '🚴'],
  [/yoga|meditat|stretch|breath/i, '🧘'], [/read|book/i, '📖'], [/study|learn|class|course|homework/i, '📚'],
  [/write|journal|diary/i, '✍️'], [/code|work|focus|project/i, '💻'], [/meet|team|standup|sync/i, '👥'],
  [/call|phone/i, '📞'], [/mail|inbox/i, '📧'], [/lunch|dinner|salad|eat|meal/i, '🥗'], [/breakfast/i, '🥞'],
  [/cook/i, '🍳'], [/coffee|tea/i, '☕'], [/water|drink|hydrat/i, '💧'], [/pill|medic|vitamin/i, '💊'],
  [/sleep|nap|bed/i, '😴'], [/shower|bath/i, '🛁'], [/clean|tidy|laundry/i, '🧹'], [/shop|grocer/i, '🛒'],
  [/pray|namaz|salah/i, '🙏'], [/music|guitar|piano|sing/i, '🎵'], [/game/i, '🎮'], [/dog|pet/i, '🐶'],
  [/plant|garden/i, '🌱'], [/drive|car|commute/i, '🚗'], [/flight|travel|trip/i, '✈️'], [/pay|bill|budget|bank/i, '💰'],
  [/kid|baby|child/i, '👶'], [/draw|paint|design/i, '🎨'], [/plan|goal/i, '🎯'], [/idea|brainstorm/i, '💡'],
];

const DURATIONS = [5, 10, 15, 30, 45, 60, 90, 120];

type Template = Pick<Task, 'title' | 'emoji' | 'color' | 'duration' | 'repeat'> & { anchor: PrayerAnchor; goal?: Goal; friday?: boolean };
const TEMPLATES: Template[] = [
  { title: 'Quran', emoji: '📖', color: 'mint', duration: 20, repeat: 'daily', anchor: { prayer: 'fajr', side: 'after', gap: 0 }, goal: { unit: 'pages', amount: 4 } },
  { title: 'Morning adhkar', emoji: '🌅', color: 'amber', duration: 10, repeat: 'daily', anchor: { prayer: 'fajr', side: 'after', gap: 0 } },
  { title: 'Evening adhkar', emoji: '🌇', color: 'violet', duration: 10, repeat: 'daily', anchor: { prayer: 'asr', side: 'after', gap: 0 } },
  { title: 'Durood Sharif', emoji: '🤲', color: 'pink', duration: 10, repeat: 'daily', anchor: { prayer: 'maghrib', side: 'after', gap: 0 }, goal: { unit: 'times', amount: 100 } },
  { title: 'Tasbih', emoji: '📿', color: 'teal', duration: 5, repeat: 'daily', anchor: { prayer: 'isha', side: 'after', gap: 0 }, goal: { unit: 'times', amount: 100 } },
  { title: 'Surah Al-Mulk', emoji: '🌙', color: 'slate', duration: 10, repeat: 'daily', anchor: { prayer: 'isha', side: 'after', gap: 0 } },
  { title: 'Surah Al-Kahf', emoji: '🕋', color: 'sky', duration: 20, repeat: 'weekly', friday: true, anchor: { prayer: 'dhuhr', side: 'after', gap: 0 } },
];
const GAPS = { after: [0, 5, 10, 15, 30], before: [0, 5, 10, 15, 30, 60] };
const gapLabel = (g: number, side: 'before' | 'after') =>
  g === 0 ? (side === 'after' ? 'Right after' : 'Right before') : side === 'after' ? `+${g} min` : `${g} min before`;
const COUNTS = [33, 100, 300, 1000];
const REMINDERS: { label: string; v: number | null }[] = [
  { label: 'None', v: null },
  { label: 'At start', v: 0 },
  { label: '5 min', v: 5 },
  { label: '10 min', v: 10 },
  { label: '15 min', v: 15 },
  { label: '30 min', v: 30 },
  { label: '1 hour', v: 60 },
];
const REPEATS: { label: string; v: Repeat }[] = [
  { label: 'Once', v: 'none' },
  { label: 'Daily', v: 'daily' },
  { label: 'Weekdays', v: 'weekdays' },
  { label: 'Weekly', v: 'weekly' },
];

export interface SheetTarget {
  occ?: Occurrence; // editing
  date: string; // for new
  start?: number | null; // suggested start for new
}

export function TaskSheet({ target, onClose }: { target: SheetTarget | null; onClose: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { settings, addTask, updateTask, deleteTask, skipOccurrence, occurrencesFor } = useStore();
  const editing = target?.occ?.task;

  const [title, setTitle] = useState('');
  const [emoji, setEmoji] = useState('✨');
  const [emojiPicked, setEmojiPicked] = useState(false);
  const [showEmojis, setShowEmojis] = useState(false);
  const [color, setColor] = useState<ColorKey>('coral');
  const [date, setDate] = useState(todayKey());
  const [mode, setMode] = useState<'time' | 'salah' | 'anytime'>('time');
  const timed = mode !== 'anytime';
  const [aPrayer, setAPrayer] = useState<PrayerName>('fajr');
  const [aSide, setASide] = useState<'before' | 'after'>('after');
  const [aGap, setAGap] = useState(0);
  const [goalUnit, setGoalUnit] = useState<'none' | 'pages' | 'times'>('none');
  const [goalAmt, setGoalAmt] = useState(4);
  const [start, setStart] = useState(540);
  const [showWheel, setShowWheel] = useState(false);
  const [duration, setDuration] = useState(30);
  const [repeat, setRepeat] = useState<Repeat>('none');
  const [reminder, setReminder] = useState<number | null>(5);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!target) return;
    const e = target.occ?.task;
    if (e) {
      setTitle(e.title);
      setEmoji(e.emoji);
      setEmojiPicked(true);
      setColor(e.color);
      setDate(e.repeat === 'none' ? e.date : target.occ!.date);
      setMode(e.start === null ? 'anytime' : e.anchor && settings.prayer.enabled ? 'salah' : 'time');
      setStart(target.occ!.start ?? e.start ?? 540);
      setAPrayer(e.anchor?.prayer ?? 'fajr');
      setASide(e.anchor?.side ?? 'after');
      setAGap(e.anchor?.gap ?? 0);
      setGoalUnit(e.goal?.unit ?? 'none');
      setGoalAmt(e.goal?.amount ?? 4);
      setDuration(e.duration || 30);
      setRepeat(e.repeat);
      setReminder(e.reminder);
      setNotes(e.notes);
    } else {
      setTitle('');
      setEmoji('✨');
      setEmojiPicked(false);
      const used = new Set(occurrencesFor(target.date).map((o) => o.task.color));
      setColor(COLOR_KEYS.find((c) => !used.has(c)) ?? 'coral');
      setDate(target.date);
      setMode(target.start === null ? 'anytime' : 'time');
      setStart(target.start ?? suggestStart(target.date));
      setAPrayer('fajr');
      setASide('after');
      setAGap(10);
      setGoalUnit('none');
      setGoalAmt(4);
      setDuration(30);
      setRepeat('none');
      setReminder(settings.defaultReminder);
      setNotes('');
    }
    setShowEmojis(false);
    setShowWheel(false);
  }, [target]);

  /** Next free slot: from now (or wake-up on other days), skipping past anything already planned. */
  function suggestStart(d: string) {
    const occ = occurrencesFor(d)
      .filter((o) => o.start !== null)
      .map((o) => [o.start!, o.start! + o.task.duration] as const)
      .sort((x, y) => x[0] - y[0]);
    let m = d === todayKey() ? Math.ceil(minutesNow() / 15) * 15 : settings.wake + 30;
    for (const [st0, en] of occ) if (m >= st0 && m < en) m = Math.ceil(en / 5) * 5;
    return Math.min(m, 23 * 60 + 30);
  }

  const onTitle = (s: string) => {
    setTitle(s);
    if (!emojiPicked) {
      const hit = KEYWORDS.find(([re]) => re.test(s));
      setEmoji(hit ? hit[1] : '✨');
    }
  };

  const save = () => {
    const clean = title.trim();
    if (!clean) {
      haptic('medium');
      return;
    }
    const anchor: PrayerAnchor | undefined = mode === 'salah' ? { prayer: aPrayer, side: aSide, gap: aGap } : undefined;
    const goal: Goal | undefined = goalUnit === 'none' ? undefined : { unit: goalUnit, amount: goalAmt };
    const base = {
      title: clean,
      emoji,
      color,
      date: editing && editing.repeat !== 'none' && repeat !== 'none' ? editing.date : date,
      start: mode === 'salah' ? anchoredStart ?? start : timed ? start : null,
      duration: timed ? duration : 0,
      repeat,
      reminder: timed ? reminder : null,
      notes: notes.trim(),
      anchor,
      goal,
    };
    if (editing) updateTask({ ...editing, ...base });
    else addTask(base);
    haptic('success');
    onClose();
  };

  const remove = () => {
    if (!editing || !target?.occ) return;
    const occDate = target.occ.date;
    if (editing.repeat === 'none') {
      deleteTask(editing.id);
      onClose();
      return;
    }
    Alert.alert('Delete repeating task', `“${editing.title}” repeats. What would you like to remove?`, [
      { text: 'Only this day', onPress: () => (skipOccurrence(editing.id, occDate), onClose()) },
      { text: 'All future days', style: 'destructive', onPress: () => (deleteTask(editing.id), onClose()) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const c = TASK_COLORS[color];
  const fmt = (m: number) => fmtTime(m, settings.use24h);
  const salahReady = settings.prayer.enabled && settings.prayer.lat !== null;
  const dayTimes = prayerTimesFor(date, settings.prayer);
  const anchoredStart =
    mode === 'salah' && dayTimes ? resolveStart({ anchor: { prayer: aPrayer, side: aSide, gap: aGap }, start: 0, duration } as Task, date, settings) : null;
  const shownStart = anchoredStart ?? start;

  const applyTemplate = (tp: Template) => {
    haptic('select');
    setTitle(tp.title);
    setEmoji(tp.emoji);
    setEmojiPicked(true);
    setColor(tp.color);
    setDuration(tp.duration);
    setRepeat(tp.repeat);
    setGoalUnit(tp.goal?.unit ?? 'none');
    setGoalAmt(tp.goal?.amount ?? 4);
    setAPrayer(tp.anchor.prayer);
    setASide(tp.anchor.side);
    setAGap(tp.anchor.gap);
    if (tp.friday) {
      let d = todayKey();
      while (fromKey(d).getDay() !== 5) d = addDays(d, 1);
      setDate(d);
    }
    if (salahReady) setMode('salah');
    else {
      setMode('time');
      setStart(tp.anchor.prayer === 'fajr' ? settings.wake + 15 : tp.anchor.prayer === 'isha' ? settings.bed - 45 : 18 * 60);
    }
  };
  const days = Array.from({ length: 14 }, (_, i) => addDays(todayKey(), i));
  if (!days.includes(date)) days.unshift(date);

  return (
    <Modal visible={!!target} animationType="slide" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={[st.backdrop, { backgroundColor: t.overlay }]}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
          <View style={[st.sheet, { backgroundColor: t.bg, marginTop: insets.top + 24 }]}>
            <View style={[st.grabber, { backgroundColor: t.line }]} />
            <View style={st.header}>
              <Tap onPress={onClose} style={st.headBtn}>
                <Txt w="semibold" size={15} muted>
                  Cancel
                </Txt>
              </Tap>
              <Txt w="bold" size={16}>
                {editing ? 'Edit task' : 'New task'}
              </Txt>
              <Tap onPress={save} style={[st.saveBtn, { backgroundColor: title.trim() ? c : t.surfaceAlt }]}>
                <Txt w="bold" size={14.5} color={title.trim() ? '#fff' : t.muted}>
                  {editing ? 'Save' : 'Add'}
                </Txt>
              </Tap>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
              {!editing && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>
                  {TEMPLATES.map((tp) => (
                    <Tap key={tp.title} onPress={() => applyTemplate(tp)} style={[st.tpl, { backgroundColor: t.surface, borderColor: t.line }]}>
                      <Txt size={15}>{tp.emoji}</Txt>
                      <Txt w="semibold" size={13} color={t.textSoft}>
                        {tp.title}
                      </Txt>
                    </Tap>
                  ))}
                </ScrollView>
              )}
              {/* Title + emoji */}
              <View style={[st.titleRow, { backgroundColor: tint(c, t, 0.8) }]}>
                <Tap onPress={() => setShowEmojis((x) => !x)} style={[st.emojiBtn, { backgroundColor: tint(c, t, 1.6) }]}>
                  <Txt size={28}>{emoji}</Txt>
                </Tap>
                <TextInput
                  value={title}
                  onChangeText={onTitle}
                  placeholder="What will you do?"
                  placeholderTextColor={t.muted}
                  autoFocus={!editing}
                  returnKeyType="done"
                  onSubmitEditing={save}
                  style={[st.titleInput, { color: t.text, fontFamily: F.bold }]}
                  maxLength={80}
                />
              </View>
              {showEmojis && (
                <View style={[st.emojiGrid, { backgroundColor: t.surface, borderColor: t.line }]}>
                  {EMOJIS.map((e) => (
                    <Tap
                      key={e}
                      onPress={() => {
                        haptic('select');
                        setEmoji(e);
                        setEmojiPicked(true);
                        setShowEmojis(false);
                      }}
                      style={[st.emojiCell, e === emoji && { backgroundColor: tint(c, t, 1.4) }]}
                    >
                      <Txt size={24}>{e}</Txt>
                    </Tap>
                  ))}
                </View>
              )}

              <View style={st.colors}>
                {COLOR_KEYS.map((k) => (
                  <Tap key={k} accessibilityLabel={k} onPress={() => (haptic('select'), setColor(k))} style={[st.colorDot, { backgroundColor: TASK_COLORS[k], borderColor: k === color ? t.text : 'transparent' }]}>
                    {k === color && <Ionicons name="checkmark" size={16} color="#fff" />}
                  </Tap>
                ))}
              </View>

              <SectionLabel>When</SectionLabel>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {days.map((d) => {
                  const sel = d === date;
                  const rel = relativeDayLabel(d);
                  return (
                    <Tap key={d} onPress={() => (haptic('select'), setDate(d))} style={[st.dayChip, { backgroundColor: sel ? c : t.surfaceAlt }]}>
                      <Txt w="semibold" size={11.5} color={sel ? 'rgba(255,255,255,0.85)' : t.muted}>
                        {rel === 'Today' || rel === 'Tomorrow' ? rel : dayShort(d)}
                      </Txt>
                      <Txt w="bold" size={16} color={sel ? '#fff' : t.text}>
                        {fromKey(d).getDate()}
                      </Txt>
                    </Tap>
                  );
                })}
              </ScrollView>

              <View style={[st.segment, { backgroundColor: t.surfaceAlt, marginTop: 14 }]}>
                {(
                  [
                    { l: 'At a time', v: 'time' },
                    ...(salahReady ? [{ l: '🕌 Around Salah', v: 'salah' }] : []),
                    { l: 'Anytime', v: 'anytime' },
                  ] as { l: string; v: 'time' | 'salah' | 'anytime' }[]
                ).map((o) => (
                  <Tap key={o.l} onPress={() => (haptic('select'), setMode(o.v))} style={[st.segItem, mode === o.v && { backgroundColor: t.surface }]}>
                    <Txt w="semibold" size={13.5} color={mode === o.v ? t.text : t.muted}>
                      {o.l}
                    </Txt>
                  </Tap>
                ))}
              </View>

              {timed && (
                <>
                  {mode === 'salah' && (
                    <View style={[st.salahBox, { backgroundColor: t.surface, borderColor: t.line }]}>
                      <View style={st.prayerRow}>
                        {PRAYERS.map((n) => {
                          const sel = n === aPrayer;
                          return (
                            <Tap key={n} onPress={() => (haptic('select'), setAPrayer(n))} style={[st.prayerChip, { backgroundColor: sel ? t.primary : t.surfaceAlt }]}>
                              <Txt size={16}>{PRAYER_EMOJI[n]}</Txt>
                              <Txt w="bold" size={12} color={sel ? '#fff' : t.textSoft}>
                                {PRAYER_LABEL[n]}
                              </Txt>
                            </Tap>
                          );
                        })}
                      </View>
                      <View style={[st.segment, { backgroundColor: t.surfaceAlt, marginTop: 12 }]}>
                        {(['before', 'after'] as const).map((sd) => (
                          <Tap key={sd} onPress={() => (haptic('select'), setASide(sd), !GAPS[sd].includes(aGap) && setAGap(0))} style={[st.segItem, aSide === sd && { backgroundColor: t.surface }]}>
                            <Txt w="semibold" size={14} color={aSide === sd ? t.text : t.muted}>
                              {sd === 'before' ? `Before ${PRAYER_LABEL[aPrayer]}` : `After ${PRAYER_LABEL[aPrayer]}`}
                            </Txt>
                          </Tap>
                        ))}
                      </View>
                      <View style={[st.wrap, { marginTop: 12 }]}>
                        {GAPS[aSide].map((g) => (
                          <Chip key={g} label={gapLabel(g, aSide)} active={aGap === g} color={t.primary} onPress={() => setAGap(g)} />
                        ))}
                      </View>
                      <Txt w="medium" size={12.5} muted style={{ marginTop: 10 }}>
                        Moves automatically as {PRAYER_LABEL[aPrayer]} time changes
                        {dayTimes
                          ? aSide === 'after'
                            ? ` · you're at ${prayerLabel(aPrayer, dayTimes)} ${fmt(dayTimes[aPrayer])}–${fmt(dayTimes[aPrayer] + prayerSpend(aPrayer, dayTimes, settings.prayer))} that day`
                            : ` · ${prayerLabel(aPrayer, dayTimes)} is at ${fmt(dayTimes[aPrayer])} that day`
                          : ''}
                        .
                      </Txt>
                    </View>
                  )}
                  <Tap onPress={() => mode === 'time' && setShowWheel((x) => !x)} style={[st.timeCard, { backgroundColor: t.surface, borderColor: showWheel && mode === 'time' ? c : t.line }]}>
                    <View>
                      <Txt w="medium" size={12.5} muted>
                        Starts
                      </Txt>
                      <Txt w="extrabold" size={24} color={c}>
                        {fmt(shownStart)}
                      </Txt>
                    </View>
                    <Ionicons name="arrow-forward" size={18} color={t.muted} />
                    <View style={{ alignItems: 'flex-end' }}>
                      <Txt w="medium" size={12.5} muted>
                        Ends
                      </Txt>
                      <Txt w="extrabold" size={24}>
                        {fmt(shownStart + duration)}
                      </Txt>
                    </View>
                  </Tap>
                  {showWheel && mode === 'time' && (
                    <View style={[st.wheelBox, { backgroundColor: t.surface, borderColor: t.line }]}>
                      <TimeWheel value={start} onChange={setStart} use24h={settings.use24h} />
                    </View>
                  )}

                  <SectionLabel>{`Duration · ${fmtDuration(duration)}`}</SectionLabel>
                  <View style={st.wrap}>
                    {DURATIONS.map((d) => (
                      <Chip key={d} label={fmtDuration(d)} active={duration === d} color={c} onPress={() => setDuration(d)} />
                    ))}
                    <View style={[st.stepper, { backgroundColor: t.surfaceAlt }]}>
                      <Tap hitSlop={6} onPress={() => (haptic('select'), setDuration((x) => Math.max(5, x - 5)))} style={st.stepBtn}>
                        <Ionicons name="remove" size={18} color={t.textSoft} />
                      </Tap>
                      <Tap hitSlop={6} onPress={() => (haptic('select'), setDuration((x) => Math.min(720, x + 5)))} style={st.stepBtn}>
                        <Ionicons name="add" size={18} color={t.textSoft} />
                      </Tap>
                    </View>
                  </View>

                  <SectionLabel>Remind me</SectionLabel>
                  <View style={st.wrap}>
                    {REMINDERS.map((r) => (
                      <Chip key={r.label} label={r.label} active={reminder === r.v} color={c} onPress={() => setReminder(r.v)} />
                    ))}
                  </View>
                </>
              )}

              <SectionLabel>Track</SectionLabel>
              <View style={st.wrap}>
                {([
                  { l: timed ? 'Just the time' : 'Just done/not done', v: 'none' },
                  { l: '📖 Pages', v: 'pages' },
                  { l: '📿 Count', v: 'times' },
                ] as const).map((o) => (
                  <Chip
                    key={o.v}
                    label={o.l}
                    active={goalUnit === o.v}
                    color={c}
                    onPress={() => {
                      setGoalUnit(o.v);
                      if (o.v === 'pages' && goalUnit !== 'pages') setGoalAmt(4);
                      if (o.v === 'times' && goalUnit !== 'times') setGoalAmt(100);
                    }}
                  />
                ))}
              </View>
              {goalUnit !== 'none' && (
                <View style={[st.goalBox, { backgroundColor: t.surface, borderColor: t.line }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Tap hitSlop={6} onPress={() => (haptic('select'), setGoalAmt((x) => Math.max(1, x - (goalUnit === 'pages' ? 1 : 10))))} style={[st.round, { backgroundColor: t.surfaceAlt }]}>
                      <Ionicons name="remove" size={18} color={t.textSoft} />
                    </Tap>
                    <View style={{ flex: 1, alignItems: 'center' }}>
                      <Txt w="extrabold" size={26} color={c}>
                        {goalAmt}
                      </Txt>
                      <Txt w="semibold" size={12.5} muted>
                        {goalUnit === 'pages' ? (goalAmt === 1 ? 'page a day' : 'pages a day') : 'times · tap counter'}
                      </Txt>
                    </View>
                    <Tap hitSlop={6} onPress={() => (haptic('select'), setGoalAmt((x) => x + (goalUnit === 'pages' ? 1 : 10)))} style={[st.round, { backgroundColor: t.surfaceAlt }]}>
                      <Ionicons name="add" size={18} color={t.textSoft} />
                    </Tap>
                  </View>
                  {goalUnit === 'times' && (
                    <View style={[st.wrap, { justifyContent: 'center', marginTop: 10 }]}>
                      {COUNTS.map((n) => (
                        <Chip key={n} label={`${n}×`} active={goalAmt === n} color={c} onPress={() => setGoalAmt(n)} />
                      ))}
                    </View>
                  )}
                  <Txt size={12.5} muted style={{ marginTop: 10, textAlign: 'center' }}>
                    {goalUnit === 'pages'
                      ? `Ticking it off moves your Quran bookmark forward. At ${goalAmt}/day you finish in ${Math.ceil(604 / goalAmt)} days.`
                      : 'Tick it to open the tasbih counter. It completes itself when you reach the count.'}
                  </Txt>
                </View>
              )}

              <SectionLabel>Repeat</SectionLabel>
              <View style={st.wrap}>
                {REPEATS.map((r) => (
                  <Chip key={r.v} label={r.label} active={repeat === r.v} color={c} onPress={() => setRepeat(r.v)} />
                ))}
              </View>

              <SectionLabel>Notes</SectionLabel>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder="Add details, links, a checklist…"
                placeholderTextColor={t.muted}
                multiline
                style={[st.notes, { backgroundColor: t.surface, borderColor: t.line, color: t.text, fontFamily: F.medium }]}
              />

              <Tap onPress={save} style={{ marginTop: 24 }}>
                <LinearGradient colors={[c, c]} style={st.bigBtn}>
                  <Txt w="bold" size={16} color="#fff">
                    {editing ? 'Save changes' : 'Add to my day'}
                  </Txt>
                </LinearGradient>
              </Tap>
              {editing && (
                <Tap onPress={remove} style={[st.deleteBtn, { backgroundColor: t.surfaceAlt }]}>
                  <Ionicons name="trash-outline" size={17} color={t.danger} />
                  <Txt w="bold" size={15} color={t.danger}>
                    Delete task
                  </Txt>
                </Tap>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  backdrop: { flex: 1 },
  sheet: { flex: 1, borderTopLeftRadius: 30, borderTopRightRadius: 30, overflow: 'hidden' },
  grabber: { width: 40, height: 5, borderRadius: 3, alignSelf: 'center', marginTop: 8 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10 },
  headBtn: { paddingVertical: 8, paddingHorizontal: 6 },
  saveBtn: { paddingHorizontal: 18, paddingVertical: 9, borderRadius: 999 },
  titleRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 22, padding: 10, gap: 12, marginTop: 6 },
  emojiBtn: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  titleInput: { flex: 1, fontSize: 20, paddingVertical: 8 },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, padding: 8, marginTop: 10, justifyContent: 'center' },
  emojiCell: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  colors: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16, paddingHorizontal: 4 },
  colorDot: { width: 32, height: 32, borderRadius: 16, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  dayChip: { width: 62, paddingVertical: 9, borderRadius: 16, alignItems: 'center' },
  segment: { flexDirection: 'row', borderRadius: 14, padding: 4 },
  tpl: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: StyleSheet.hairlineWidth },
  salahBox: { borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, padding: 14, marginTop: 12 },
  prayerRow: { flexDirection: 'row', gap: 6 },
  prayerChip: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 14, gap: 2 },
  goalBox: { borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, padding: 14, marginTop: 12 },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  segItem: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 11 },
  timeCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 20, borderWidth: 1.5, padding: 16, marginTop: 12 },
  wheelBox: { borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, marginTop: 10, paddingVertical: 4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  stepper: { flexDirection: 'row', borderRadius: 999 },
  stepBtn: { paddingHorizontal: 12, paddingVertical: 8 },
  notes: { borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, padding: 14, minHeight: 90, fontSize: 15, textAlignVertical: 'top' },
  bigBtn: { borderRadius: 18, paddingVertical: 17, alignItems: 'center' },
  deleteBtn: { flexDirection: 'row', gap: 8, justifyContent: 'center', alignItems: 'center', borderRadius: 18, paddingVertical: 15, marginTop: 10 },
});
