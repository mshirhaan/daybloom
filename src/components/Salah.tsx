import { Ionicons } from '@expo/vector-icons';
import * as Device from 'expo-device';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Location from 'expo-location';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Modal, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNow } from '../hooks';
import { fmtHijri, hijriFor } from '../hijri';
import { getPermission, hasExactAlarms, requestExactAlarms, requestPermission, sendTestNotification } from '../notifications';
import {
  autoMethod,
  juzOfPage,
  METHODS,
  Place,
  PRAYER_AR,
  PRAYER_EMOJI,
  prayerLabel,
  PRAYERS,
  prayerTimesFor,
  searchPlaces,
} from '../prayer';
import { useStore } from '../store';
import { F, useTheme } from '../theme';
import { addDays, dayShort, fmtCountdown, fmtTime, fromKey, minutesNow, todayKey } from '../time';
import type { PrayerAlert, PrayerName } from '../types';
import { Card, Chip, haptic, SectionLabel, Tap, Toggle, Txt } from './ui';
import { QiblaScreen } from './Qibla';
import { Tasbih } from './Tasbih';
import { TimeWheel } from './WheelPicker';

const arabicDigits = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);

const NEXT_ALERT: Record<PrayerAlert, PrayerAlert> = { adhan: 'notify', notify: 'off', off: 'adhan' };
const ALERT_ICON: Record<PrayerAlert, keyof typeof Ionicons.glyphMap> = { adhan: 'volume-high', notify: 'notifications', off: 'notifications-off-outline' };
const ALERT_LABEL: Record<PrayerAlert, string> = { adhan: 'Adhan', notify: 'Notification', off: 'Silent' };

export function SalahScreen({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { settings } = useStore();
  const p = settings.prayer;
  const [changingPlace, setChangingPlace] = useState(false);
  const ready = p.enabled && p.lat !== null;

  useEffect(() => {
    if (!visible) setChangingPlace(false);
  }, [visible]);

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
        <View style={st.header}>
          <View>
            <Txt w="extrabold" size={28}>
              Salah
            </Txt>
            {ready && !changingPlace && (
              <Txt w="medium" size={13} muted numberOfLines={1}>
                📍 {p.place || 'Your location'}
              </Txt>
            )}
          </View>
          <Tap accessibilityLabel="Close" onPress={onClose} style={[st.close, { backgroundColor: t.surfaceAlt }]}>
            <Ionicons name="close" size={20} color={t.text} />
          </Tap>
        </View>
        {!ready || changingPlace ? (
          <Setup onDone={() => setChangingPlace(false)} canCancel={ready} />
        ) : (
          <Main onChangePlace={() => setChangingPlace(true)} />
        )}
      </View>
    </Modal>
  );
}

/** Android 14+ doesn't allow precise alarms by default; without it the adhan can be minutes late. */
function askExactAlarms() {
  Alert.alert(
    'Play the adhan on time',
    'Android may delay reminders by a few minutes to save battery. Allow Falah to use exact timing so the adhan plays right on time.',
    [
      { text: 'Not now', style: 'cancel' },
      { text: 'Allow', onPress: () => requestExactAlarms() },
    ],
  );
}

/** Brand-specific steps: some phones stop background alarms unless the app is allowed. */
function batterySteps(): string {
  const m = (Device.manufacturer ?? '').toLowerCase();
  if (m.includes('xiaomi') || m.includes('redmi') || m.includes('poco'))
    return 'Settings → Apps → Falah → Battery saver → No restrictions. Also turn on Autostart for Falah.';
  if (m.includes('samsung')) return 'Settings → Apps → Falah → Battery → Unrestricted. Also remove Falah from “Sleeping apps”.';
  if (m.includes('oppo') || m.includes('realme') || m.includes('oneplus'))
    return 'Settings → Apps → Falah → Battery usage → allow background activity and Auto launch.';
  if (m.includes('vivo') || m.includes('iqoo')) return 'Settings → Battery → Background power consumption → Falah → Allow. Also enable Autostart.';
  if (m.includes('huawei') || m.includes('honor')) return 'Settings → Battery → App launch → Falah → Manage manually, and turn everything on.';
  return 'Settings → Apps → Falah → Battery → Unrestricted (or “Don’t optimize”).';
}

async function openBatterySettings() {
  try {
    await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
  } catch {
    Linking.openSettings();
  }
}

/* ---------------- Setup: where are you? ---------------- */

function Setup({ onDone, canCancel }: { onDone: () => void; canCancel: boolean }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { settings, updatePrayer } = useStore();
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Place[] | null>(null);
  const [err, setErr] = useState('');

  const choose = (lat: number, lng: number, place: string) => {
    haptic('success');
    updatePrayer({ enabled: true, lat, lng, place, method: autoMethod(lat, lng) });
    onDone();
    (async () => {
      await requestPermission().catch(() => false);
      if (Platform.OS === 'android' && !(await hasExactAlarms())) askExactAlarms();
    })();
  };

  const useGps = async () => {
    setErr('');
    setBusy(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        setErr('Location permission was not given. You can search for your city instead.');
        return;
      }
      const pos =
        (await Location.getLastKnownPositionAsync({ maxAge: 6 * 3600 * 1000 })) ??
        (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      const { latitude, longitude } = pos.coords;
      let place = '';
      try {
        const [a] = await Location.reverseGeocodeAsync({ latitude, longitude });
        place = [a?.city ?? a?.subregion ?? a?.district, a?.country].filter(Boolean).join(', ');
      } catch {}
      choose(latitude, longitude, place || `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`);
    } catch {
      setErr('Couldn’t get your location. Check that location is on, or search for your city.');
    } finally {
      setBusy(false);
    }
  };

  const search = async () => {
    if (q.trim().length < 2) return;
    setErr('');
    setBusy(true);
    try {
      const r = await searchPlaces(q);
      setResults(r);
      if (!r.length) setErr('No places found. Try “City, Country”.');
    } catch {
      setErr('Search needs an internet connection. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 40 }}>
      <LinearGradient colors={t.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.setupHero}>
        <Txt size={44}>🕌</Txt>
        <Txt w="extrabold" size={22} color="#fff" style={{ marginTop: 10 }}>
          Prayer times for where you are
        </Txt>
        <Txt w="medium" size={14.5} color="rgba(255,255,255,0.88)" style={{ marginTop: 6, lineHeight: 21 }}>
          Calculated on your phone every day, so they’re always right, even offline. Your tasks can follow them too.
        </Txt>
      </LinearGradient>

      <Tap onPress={useGps} disabled={busy} style={[st.bigBtn, { backgroundColor: t.primary, marginTop: 18 }]}>
        <Ionicons name="navigate" size={19} color="#fff" />
        <Txt w="bold" size={16} color="#fff">
          Use my location
        </Txt>
      </Tap>

      <Txt w="semibold" size={13} muted style={{ textAlign: 'center', marginVertical: 14 }}>
        or search your city
      </Txt>
      <View style={[st.searchRow, { backgroundColor: t.surface, borderColor: t.line }]}>
        <Ionicons name="search" size={18} color={t.muted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="e.g. Kozhikode, Dubai, London"
          placeholderTextColor={t.muted}
          returnKeyType="search"
          onSubmitEditing={search}
          style={{ flex: 1, color: t.text, fontFamily: F.medium, fontSize: 15.5, paddingVertical: 12 }}
        />
        <Tap onPress={search} style={[st.goBtn, { backgroundColor: t.surfaceAlt }]}>
          <Txt w="bold" size={14} color={t.primary}>
            Search
          </Txt>
        </Tap>
      </View>
      {busy && <ActivityIndicator color={t.primary} style={{ marginTop: 16 }} />}
      {!!err && (
        <Txt w="medium" size={13.5} color={t.danger} style={{ marginTop: 12, textAlign: 'center' }}>
          {err}
        </Txt>
      )}
      {results && results.length > 0 && (
        <Card style={{ marginTop: 14 }}>
          {results.map((r, i) => (
            <Tap
              key={`${r.lat},${r.lng}`}
              onPress={() => choose(r.lat, r.lng, [r.name, r.detail.split(', ').pop()].filter(Boolean).join(', '))}
              style={[st.result, i < results.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.line }]}
            >
              <Ionicons name="location-outline" size={18} color={t.primary} />
              <View style={{ flex: 1 }}>
                <Txt w="bold" size={15}>
                  {r.name}
                </Txt>
                <Txt size={12.5} muted>
                  {r.detail}
                </Txt>
              </View>
            </Tap>
          ))}
        </Card>
      )}

      <SectionLabel>Asr time</SectionLabel>
      <AsrPicker />
      <Txt size={12.5} muted style={{ marginTop: 8, lineHeight: 18 }}>
        Shafi’i, Maliki and Hanbali use the earlier Asr time. Hanafi uses the later one. {settings.prayer.madhab === 'shafi' ? '' : ''}
      </Txt>

      {canCancel && (
        <Tap onPress={onDone} style={{ alignItems: 'center', marginTop: 24 }}>
          <Txt w="semibold" size={15} muted>
            Cancel
          </Txt>
        </Tap>
      )}
    </ScrollView>
  );
}

function AsrPicker() {
  const t = useTheme();
  const { settings, updatePrayer } = useStore();
  return (
    <View style={[st.segment, { backgroundColor: t.surfaceAlt }]}>
      {(['shafi', 'hanafi'] as const).map((m) => {
        const sel = settings.prayer.madhab === m;
        return (
          <Tap key={m} onPress={() => (haptic('select'), updatePrayer({ madhab: m }))} style={[st.segItem, sel && { backgroundColor: t.surface }]}>
            <Txt w="bold" size={14} color={sel ? t.text : t.muted}>
              {m === 'shafi' ? 'Shafi’i (standard)' : 'Hanafi'}
            </Txt>
          </Tap>
        );
      })}
    </View>
  );
}

/* ---------------- Main ---------------- */

function Main({ onChangePlace }: { onChangePlace: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const now = useNow(1000);
  const { settings, done, toggleDone, updatePrayer, updateSettings, quran, moveQuran } = useStore();
  const p = settings.prayer;
  const today = todayKey();
  const times = prayerTimesFor(today, p)!;
  const nowMin = minutesNow(now);
  const fmt = (m: number) => fmtTime(m, settings.use24h);
  const [tasbih, setTasbih] = useState(false);
  const [jumuahOpen, setJumuahOpen] = useState(false);
  const [perm, setPerm] = useState(true);
  const [exact, setExact] = useState(true);
  const [qibla, setQibla] = useState(false);
  const [batteryOpen, setBatteryOpen] = useState(false);
  useEffect(() => {
    getPermission().then(setPerm);
    hasExactAlarms().then(setExact);
  }, []);
  const hijri = hijriFor(today, p, settings.hijriAdjust);

  // Next prayer (today, or Fajr tomorrow).
  let nextName: PrayerName = 'fajr';
  let nextAt = 0;
  const upcoming = PRAYERS.find((n) => times[n] > nowMin);
  if (upcoming) {
    nextName = upcoming;
    nextAt = times[upcoming];
  } else {
    const tmr = prayerTimesFor(addDays(today, 1), p)!;
    nextName = 'fajr';
    nextAt = tmr.fajr + 1440;
  }

  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const weekDone = week.reduce((n, d) => n + PRAYERS.filter((x) => done[`prayer:${x}@${d}`]).length, 0);
  const juz = juzOfPage(Math.max(1, quran.page));

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={t.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.hero}>
        <View style={st.heroTop}>
          <View style={st.badge}>
            <Txt w="bold" size={11} color="#fff" style={{ letterSpacing: 1 }}>
              NEXT PRAYER
            </Txt>
          </View>
          <Txt w="bold" size={20} color="#fff">
            {PRAYER_AR[nextName]}
          </Txt>
        </View>
        <Txt w="bold" size={20} color="#fff" style={{ marginTop: 8 }}>
          {PRAYER_EMOJI[nextName]} {prayerLabel(nextName, nextAt >= 1440 ? null : times)} · {fmt(nextAt)}
        </Txt>
        <Txt w="extrabold" size={42} color="#fff" style={{ fontVariant: ['tabular-nums'], letterSpacing: -1, marginTop: 2 }}>
          {fmtCountdown((nextAt - nowMin) * 60)}
        </Txt>
        <Txt w="semibold" size={13} color="rgba(255,255,255,0.85)">
          Sunrise {fmt(times.sunrise)} · {p.madhab === 'hanafi' ? 'Hanafi' : 'Shafi’i'} Asr
        </Txt>
        <View style={st.heroHijri}>
          <Txt w="bold" size={13.5} color="#fff" numberOfLines={1} adjustsFontSizeToFit>
            🌙 {fmtHijri(hijri)}
          </Txt>
          <Txt w="semibold" size={15} color="rgba(255,255,255,0.9)" numberOfLines={1} adjustsFontSizeToFit style={{ marginTop: 4, writingDirection: 'rtl' }}>
            {arabicDigits(hijri.day)} {hijri.monthNameAr} {arabicDigits(hijri.year)} هـ
          </Txt>
        </View>
      </LinearGradient>

      <Tap onPress={() => setQibla(true)} style={[st.tasbihBtn, { backgroundColor: t.surface, borderColor: t.line }]}>
        <Txt size={26}>🕋</Txt>
        <View style={{ flex: 1 }}>
          <Txt w="bold" size={16}>
            Qibla direction
          </Txt>
          <Txt size={12.5} muted>
            Live compass pointing to the Kaaba
          </Txt>
        </View>
        <Ionicons name="chevron-forward" size={18} color={t.muted} />
      </Tap>

      {Platform.OS === 'android' && !exact && (
        <Tap onPress={async () => setExact(await requestExactAlarms())} style={[st.banner, { backgroundColor: t.primary }]}>
          <Ionicons name="alarm" size={18} color="#fff" />
          <View style={{ flex: 1 }}>
            <Txt w="bold" size={14} color="#fff">
              Allow on-time adhan
            </Txt>
            <Txt size={12.5} color="rgba(255,255,255,0.9)">
              Without this, Android may play it a few minutes late. Tap to allow.
            </Txt>
          </View>
        </Tap>
      )}

      {Platform.OS !== 'web' && !perm && (
        <Tap onPress={async () => setPerm(await requestPermission())} style={[st.banner, { backgroundColor: t.gold }]}>
          <Ionicons name="notifications" size={18} color="#fff" />
          <Txt w="bold" size={14} color="#fff" style={{ flex: 1 }}>
            Turn on notifications to hear the adhan
          </Txt>
        </Tap>
      )}

      <SectionLabel>Today</SectionLabel>
      <Card>
        {PRAYERS.map((name, i) => {
          const key = `prayer:${name}@${today}`;
          const isDone = !!done[key];
          const isNext = name === nextName && nextAt < 1440;
          const alert = p.alert[name];
          return (
            <View key={name} style={[st.pRow, i < 4 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.line }, isNext && { backgroundColor: t.primary + '14' }]}>
              <Txt size={22} style={{ width: 32 }}>
                {PRAYER_EMOJI[name]}
              </Txt>
              <View style={{ flex: 1 }}>
                <Txt w="bold" size={16} color={isNext ? t.primary : t.text}>
                  {prayerLabel(name, times)} <Txt w="medium" size={14} muted>{PRAYER_AR[name]}</Txt>
                </Txt>
                <Txt w="semibold" size={13.5} muted style={{ fontVariant: ['tabular-nums'] }}>
                  {fmt(times[name])}
                </Txt>
              </View>
              <Tap
                accessibilityLabel={`${prayerLabel(name, times)} alert: ${ALERT_LABEL[alert]}`}
                onPress={() => {
                  haptic('select');
                  updatePrayer({ alert: { ...p.alert, [name]: NEXT_ALERT[alert] } });
                }}
                style={[st.alertBtn, { backgroundColor: alert === 'off' ? t.surfaceAlt : t.primary + '1F' }]}
              >
                <Ionicons name={alert === 'adhan' && !p.adhanSound ? 'notifications' : ALERT_ICON[alert]} size={17} color={alert === 'off' ? t.muted : t.primary} />
              </Tap>
              <Tap
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isDone }}
                accessibilityLabel={`Prayed ${prayerLabel(name, times)}`}
                onPress={() => {
                  haptic(isDone ? 'light' : 'success');
                  toggleDone(key);
                }}
                scale={0.85}
                hitSlop={8}
                style={[st.check, { borderColor: t.primary, backgroundColor: isDone ? t.primary : 'transparent' }]}
              >
                {isDone && <Ionicons name="checkmark" size={17} color="#fff" />}
              </Tap>
            </View>
          );
        })}
      </Card>
      <Txt size={12.5} muted style={{ marginTop: 8 }}>
        Tap the bell to switch between 🔊 adhan, 🔔 notification and 🔕 silent. Tick a prayer once you’ve prayed.
      </Txt>

      {Platform.OS === 'android' && (
        <Card style={{ marginTop: 14 }}>
          <Tap onPress={() => setBatteryOpen((x) => !x)} scale={0.98} style={st.row}>
            <Txt size={19} style={{ width: 30 }}>
              🔋
            </Txt>
            <View style={{ flex: 1 }}>
              <Txt w="semibold" size={15}>
                Adhan late or not playing?
              </Txt>
              <Txt size={12.5} muted>
                Some phones block alarms to save battery
              </Txt>
            </View>
            <Ionicons name={batteryOpen ? 'chevron-up' : 'chevron-down'} size={18} color={t.muted} />
          </Tap>
          {batteryOpen && (
            <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}>
              <Txt size={13.5} color={t.textSoft} style={{ lineHeight: 20 }}>
                {Device.manufacturer ? `On your ${Device.manufacturer} phone: ` : ''}
                {batterySteps()}
              </Txt>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <Tap onPress={openBatterySettings} style={[st.smallBtn, { backgroundColor: t.primary }]}>
                  <Txt w="bold" size={13.5} color="#fff">
                    Battery settings
                  </Txt>
                </Tap>
                <Tap onPress={() => Linking.openSettings()} style={[st.smallBtn, { backgroundColor: t.surfaceAlt }]}>
                  <Txt w="bold" size={13.5} color={t.textSoft}>
                    App settings
                  </Txt>
                </Tap>
              </View>
            </View>
          )}
        </Card>
      )}

      <SectionLabel>{`This week · ${weekDone} of 35`}</SectionLabel>
      <Card style={{ padding: 14 }}>
        <View style={{ flexDirection: 'row' }}>
          <View style={{ width: 64 }} />
          {week.map((d) => (
            <Txt key={d} w="bold" size={11.5} color={d === today ? t.primary : t.muted} style={{ flex: 1, textAlign: 'center' }}>
              {dayShort(d)[0]}
              {'\n'}
              <Txt w="semibold" size={11} color={d === today ? t.primary : t.muted}>
                {fromKey(d).getDate()}
              </Txt>
            </Txt>
          ))}
        </View>
        {PRAYERS.map((name) => (
          <View key={name} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 9 }}>
            <Txt w="semibold" size={12.5} muted style={{ width: 64 }}>
              {name === 'dhuhr' ? 'Dhuhr' : prayerLabel(name, null)}
            </Txt>
            {week.map((d) => {
              const ok = !!done[`prayer:${name}@${d}`];
              return (
                <View key={d} style={{ flex: 1, alignItems: 'center' }}>
                  <View style={[st.dot, { backgroundColor: ok ? t.primary : t.surfaceAlt }]}>{ok && <Ionicons name="checkmark" size={11} color="#fff" />}</View>
                </View>
              );
            })}
          </View>
        ))}
      </Card>

      <SectionLabel>Quran</SectionLabel>
      <Card style={{ padding: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Txt size={30}>📖</Txt>
          <View style={{ flex: 1 }}>
            <Txt w="extrabold" size={19}>
              {quran.page === 0 ? 'Start reading' : `Page ${quran.page}`}
              <Txt w="semibold" size={14} muted>
                {quran.page === 0 ? '' : `  ·  Juz ${juz}`}
              </Txt>
            </Txt>
            <Txt size={12.5} muted>
              {quran.khatms > 0 ? `${quran.khatms} khatm${quran.khatms > 1 ? 's' : ''} completed · ` : ''}
              {604 - quran.page} pages to finish
            </Txt>
          </View>
        </View>
        <View style={[st.qTrack, { backgroundColor: t.surfaceAlt }]}>
          <View style={[st.qFill, { width: `${(quran.page / 604) * 100}%`, backgroundColor: t.gold }]} />
        </View>
        <View style={st.qBtns}>
          {[-1, 1, 5, 20].map((d) => (
            <Tap key={d} onPress={() => (haptic('select'), moveQuran(d))} style={[st.qBtn, { backgroundColor: d > 0 ? t.primary + '1A' : t.surfaceAlt }]}>
              <Txt w="bold" size={14} color={d > 0 ? t.primary : t.textSoft}>
                {d > 0 ? `+${d}` : d}
                {d === 20 ? ' (juz)' : ''}
              </Txt>
            </Tap>
          ))}
        </View>
        <Txt size={12.5} muted style={{ marginTop: 10, lineHeight: 18 }}>
          Your bookmark moves forward automatically when you finish a Quran task with a page goal.
        </Txt>
      </Card>

      <Tap onPress={() => setTasbih(true)} style={[st.tasbihBtn, { backgroundColor: t.surface, borderColor: t.line }]}>
        <Txt size={26}>📿</Txt>
        <View style={{ flex: 1 }}>
          <Txt w="bold" size={16}>
            Tasbih counter
          </Txt>
          <Txt size={12.5} muted>
            Tap anywhere to count your dhikr
          </Txt>
        </View>
        <Ionicons name="chevron-forward" size={18} color={t.muted} />
      </Tap>

      <SectionLabel>Prayer settings</SectionLabel>
      <Card>
        <Row icon="📍" label="Location" sub={p.place} onPress={onChangePlace} right={<Ionicons name="chevron-forward" size={18} color={t.muted} />} />
        <Row
          icon="🔊"
          label="Adhan sound"
          sub={p.adhanSound ? 'Plays at prayer times you’ve set to adhan' : 'Muted: those alerts use the normal notification sound'}
          right={<Toggle value={p.adhanSound} onChange={(v) => updatePrayer({ adhanSound: v })} />}
        />
        {Platform.OS !== 'web' && (
          <Row icon="▶️" label="Preview adhan" sub="Plays in 3 seconds" onPress={async () => ((await requestPermission()) ? sendTestNotification('adhan') : setPerm(false))} right={<Ionicons name="chevron-forward" size={18} color={t.muted} />} />
        )}
        <Row
          icon="🕌"
          label="Jumu’ah time"
          sub={p.jumuah === null ? 'Same as Dhuhr' : `Fridays at ${fmt(p.jumuah)}`}
          onPress={() => setJumuahOpen((x) => !x)}
          right={<Toggle value={p.jumuah !== null} onChange={(v) => (updatePrayer({ jumuah: v ? 13 * 60 + 30 : null }), setJumuahOpen(v))} />}
          last={!(jumuahOpen && p.jumuah !== null)}
        />
        {jumuahOpen && p.jumuah !== null && <TimeWheel value={p.jumuah} onChange={(v) => updatePrayer({ jumuah: v })} use24h={settings.use24h} />}
      </Card>

      <Txt w="semibold" size={13} muted style={{ marginTop: 18, marginBottom: 2 }}>
        Hijri date
      </Txt>
      <Txt size={12.5} muted style={{ marginBottom: 8 }}>
        Calculated from the moon for your location. If your local moon-sighting announcement differs, adjust by a day.
      </Txt>
      <Card>
        <View style={st.adjRow}>
          <View style={{ flex: 1 }}>
            <Txt w="bold" size={15}>
              {fmtHijri(hijri)}
            </Txt>
            <Txt size={12.5} muted>
              {settings.hijriAdjust === 0 ? 'No adjustment' : `${settings.hijriAdjust > 0 ? '+' : ''}${settings.hijriAdjust} day`}
            </Txt>
          </View>
          <Tap hitSlop={6} onPress={() => (haptic('select'), updateSettings({ hijriAdjust: Math.max(-2, settings.hijriAdjust - 1) }))} style={[st.stepBtn, { backgroundColor: t.surfaceAlt }]}>
            <Ionicons name="remove" size={16} color={t.textSoft} />
          </Tap>
          <Tap hitSlop={6} onPress={() => (haptic('select'), updateSettings({ hijriAdjust: Math.min(2, settings.hijriAdjust + 1) }))} style={[st.stepBtn, { backgroundColor: t.surfaceAlt, marginLeft: 8 }]}>
            <Ionicons name="add" size={16} color={t.textSoft} />
          </Tap>
        </View>
      </Card>

      <Txt w="semibold" size={13} muted style={{ marginTop: 18, marginBottom: 8 }}>
        Remind me before each prayer
      </Txt>
      <View style={st.wrap}>
        {[null, 5, 10, 15, 20, 30].map((m) => (
          <Chip key={String(m)} label={m === null ? 'Off' : `${m} min`} active={p.before === m} color={t.primary} onPress={() => updatePrayer({ before: m })} />
        ))}
      </View>

      <Txt w="semibold" size={13} muted style={{ marginTop: 18, marginBottom: 8 }}>
        Asr time
      </Txt>
      <AsrPicker />

      <Txt w="semibold" size={13} muted style={{ marginTop: 18, marginBottom: 8 }}>
        Calculation method
      </Txt>
      <View style={st.wrap}>
        {METHODS.map((m) => (
          <Chip key={m.key} label={m.label} active={p.method === m.key} color={t.primary} onPress={() => updatePrayer({ method: m.key })} />
        ))}
      </View>

      <Txt w="semibold" size={13} muted style={{ marginTop: 18, marginBottom: 2 }}>
        Time at each prayer
      </Txt>
      <Txt size={12.5} muted style={{ marginBottom: 8 }}>
        Including sunnah, adhkar and walking to the masjid. Tasks “after” a prayer start once this time is up.
      </Txt>
      <Card>
        {[...PRAYERS, 'jumuah' as const].map((name, i) => {
          const v = name === 'jumuah' ? p.spendJumuah : p.spend[name];
          const set = (n: number) => {
            const x = Math.max(5, Math.min(120, n));
            haptic('select');
            updatePrayer(name === 'jumuah' ? { spendJumuah: x } : { spend: { ...p.spend, [name]: x } });
          };
          return (
            <View key={name} style={[st.adjRow, i < 5 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.line }]}>
              <Txt w="semibold" size={15} style={{ flex: 1 }}>
                {name === 'jumuah' ? 'Jumu’ah' : prayerLabel(name, null)}
              </Txt>
              <Tap hitSlop={6} onPress={() => set(v - 5)} style={[st.stepBtn, { backgroundColor: t.surfaceAlt }]}>
                <Ionicons name="remove" size={16} color={t.textSoft} />
              </Tap>
              <Txt w="bold" size={14} style={{ width: 64, textAlign: 'center' }} color={t.primary}>
                {v} min
              </Txt>
              <Tap hitSlop={6} onPress={() => set(v + 5)} style={[st.stepBtn, { backgroundColor: t.surfaceAlt }]}>
                <Ionicons name="add" size={16} color={t.textSoft} />
              </Tap>
            </View>
          );
        })}
      </Card>

      <Txt w="semibold" size={13} muted style={{ marginTop: 18, marginBottom: 2 }}>
        Match your mosque
      </Txt>
      <Txt size={12.5} muted style={{ marginBottom: 8 }}>
        Nudge any prayer by a few minutes if your local masjid times differ.
      </Txt>
      <Card>
        {PRAYERS.map((name, i) => (
          <View key={name} style={[st.adjRow, i < 4 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.line }]}>
            <Txt w="semibold" size={15} style={{ flex: 1 }}>
              {prayerLabel(name, null)}
            </Txt>
            <Tap hitSlop={6} onPress={() => (haptic('select'), updatePrayer({ adjust: { ...p.adjust, [name]: p.adjust[name] - 1 } }))} style={[st.stepBtn, { backgroundColor: t.surfaceAlt }]}>
              <Ionicons name="remove" size={16} color={t.textSoft} />
            </Tap>
            <Txt w="bold" size={14} style={{ width: 64, textAlign: 'center' }} color={p.adjust[name] ? t.primary : t.muted}>
              {p.adjust[name] > 0 ? `+${p.adjust[name]}` : p.adjust[name]} min
            </Txt>
            <Tap hitSlop={6} onPress={() => (haptic('select'), updatePrayer({ adjust: { ...p.adjust, [name]: p.adjust[name] + 1 } }))} style={[st.stepBtn, { backgroundColor: t.surfaceAlt }]}>
              <Ionicons name="add" size={16} color={t.textSoft} />
            </Tap>
          </View>
        ))}
      </Card>

      <Tap
        onPress={() =>
          Alert.alert('Turn off prayer times?', 'Prayer times and their reminders will be hidden. Tasks around Salah keep their last time.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Turn off', style: 'destructive', onPress: () => updatePrayer({ enabled: false }) },
          ])
        }
        style={[st.offBtn, { backgroundColor: t.surfaceAlt }]}
      >
        <Txt w="bold" size={14.5} color={t.danger}>
          Turn off prayer times
        </Txt>
      </Tap>

      <Tasbih visible={tasbih} title="Tasbih" onClose={() => setTasbih(false)} />
      <QiblaScreen visible={qibla} onClose={() => setQibla(false)} />
    </ScrollView>
  );
}

function Row({ icon, label, sub, right, onPress, last }: { icon: string; label: string; sub?: string; right?: React.ReactNode; onPress?: () => void; last?: boolean }) {
  const t = useTheme();
  return (
    <Tap onPress={onPress} disabled={!onPress} scale={onPress ? 0.98 : 1} style={[st.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.line }]}>
      <Txt size={19} style={{ width: 30 }}>
        {icon}
      </Txt>
      <View style={{ flex: 1 }}>
        <Txt w="semibold" size={15.5}>
          {label}
        </Txt>
        {sub ? (
          <Txt size={12.5} muted style={{ marginTop: 1 }} numberOfLines={2}>
            {sub}
          </Txt>
        ) : null}
      </View>
      {right}
    </Tap>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  close: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  setupHero: { borderRadius: 26, padding: 22, marginTop: 8 },
  bigBtn: { flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', borderRadius: 18, paddingVertical: 16 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, paddingLeft: 14, paddingRight: 6 },
  goBtn: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
  segment: { flexDirection: 'row', borderRadius: 14, padding: 4 },
  segItem: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 11 },
  hero: { borderRadius: 26, padding: 20, marginTop: 8 },
  heroHijri: { alignItems: 'flex-start', marginTop: 12, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.35)' },
  smallBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: { backgroundColor: 'rgba(255,255,255,0.22)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 18, marginTop: 14 },
  pRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  alertBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  check: { width: 28, height: 28, borderRadius: 14, borderWidth: 2.2, alignItems: 'center', justifyContent: 'center', marginLeft: 4 },
  dot: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  qTrack: { height: 8, borderRadius: 4, marginTop: 14, overflow: 'hidden' },
  qFill: { height: 8, borderRadius: 4 },
  qBtns: { flexDirection: 'row', gap: 8, marginTop: 14 },
  qBtn: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 12 },
  tasbihBtn: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 14 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  adjRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 6 },
  stepBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  offBtn: { alignItems: 'center', paddingVertical: 15, borderRadius: 18, marginTop: 28 },
});
