import { CalculationMethod, Coordinates, HighLatitudeRule, Madhab, PrayerTimes } from 'adhan';
import type { MethodKey, PrayerName, PrayerSettings, Settings, Task } from './types';
import { fromKey } from './time';

export const PRAYERS: PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const PRAYER_LABEL: Record<PrayerName, string> = { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' };
export const PRAYER_AR: Record<PrayerName, string> = { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
export const PRAYER_EMOJI: Record<PrayerName, string> = { fajr: '🌄', dhuhr: '☀️', asr: '🌤️', maghrib: '🌇', isha: '🌙' };

export const METHODS: { key: MethodKey; label: string }[] = [
  { key: 'MuslimWorldLeague', label: 'Muslim World League' },
  { key: 'Karachi', label: 'Karachi (Univ. of Islamic Sciences)' },
  { key: 'UmmAlQura', label: 'Umm al-Qura, Makkah' },
  { key: 'Egyptian', label: 'Egyptian General Authority' },
  { key: 'NorthAmerica', label: 'ISNA (North America)' },
  { key: 'MoonsightingCommittee', label: 'Moonsighting Committee' },
  { key: 'Dubai', label: 'Dubai' },
  { key: 'Kuwait', label: 'Kuwait' },
  { key: 'Qatar', label: 'Qatar' },
  { key: 'Singapore', label: 'Singapore / Malaysia / Indonesia' },
  { key: 'Turkey', label: 'Diyanet (Turkey)' },
  { key: 'Tehran', label: 'Tehran' },
];

export const DEFAULT_PRAYER: PrayerSettings = {
  enabled: false,
  lat: null,
  lng: null,
  place: '',
  method: 'MuslimWorldLeague',
  madhab: 'shafi',
  adjust: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
  alert: { fajr: 'adhan', dhuhr: 'adhan', asr: 'adhan', maghrib: 'adhan', isha: 'adhan' },
  adhanSound: true,
  before: null,
  jumuah: null,
  spend: { fajr: 15, dhuhr: 20, asr: 15, maghrib: 15, isha: 25 },
  spendJumuah: 45,
};

/** A sensible calculation method for where you are. Always changeable in settings. */
export function autoMethod(lat: number, lng: number): MethodKey {
  const inBox = (la1: number, la2: number, lo1: number, lo2: number) => lat >= la1 && lat <= la2 && lng >= lo1 && lng <= lo2;
  if (inBox(5, 38, 60, 98)) return 'Karachi'; // Pakistan, India, Bangladesh, Afghanistan
  if (inBox(-11, 8, 94, 142)) return 'Singapore'; // Malaysia, Singapore, Indonesia, Brunei
  if (inBox(24, 26.5, 50.7, 51.7)) return 'Qatar';
  if (inBox(28.5, 30.2, 46.5, 48.5)) return 'Kuwait';
  if (inBox(22.5, 26.5, 51.5, 56.5)) return 'Dubai';
  if (inBox(12, 32.5, 34, 60)) return 'UmmAlQura'; // Arabian Peninsula
  if (inBox(36, 42.5, 26, 45)) return 'Turkey';
  if (inBox(25, 40, 44, 63.5)) return 'Tehran';
  if (inBox(15, 38, -18, 37)) return 'Egyptian'; // North Africa, Egypt, Levant west
  if (inBox(14, 72, -170, -50)) return 'NorthAmerica';
  return 'MuslimWorldLeague';
}

export interface DayTimes {
  fajr: number;
  sunrise: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
  jumuah: boolean;
}

const cache = new Map<string, DayTimes>();
const toMin = (d: Date) => d.getHours() * 60 + d.getMinutes();

/** Prayer times for a date, in minutes from midnight (with your adjustments). Null if not set up. */
export function prayerTimesFor(date: string, p: PrayerSettings): DayTimes | null {
  if (!p.enabled || p.lat === null || p.lng === null) return null;
  const k = `${date}|${p.lat}|${p.lng}|${p.method}|${p.madhab}|${JSON.stringify(p.adjust)}|${p.jumuah}`;
  const hit = cache.get(k);
  if (hit) return hit;
  try {
    const coords = new Coordinates(p.lat, p.lng);
    const params = CalculationMethod[p.method]();
    params.madhab = p.madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
    if (Math.abs(p.lat) > 48) params.highLatitudeRule = HighLatitudeRule.recommended(coords);
    const t = new PrayerTimes(coords, fromKey(date), params);
    const friday = fromKey(date).getDay() === 5;
    const res: DayTimes = {
      fajr: toMin(t.fajr) + p.adjust.fajr,
      sunrise: toMin(t.sunrise),
      dhuhr: friday && p.jumuah !== null ? p.jumuah : toMin(t.dhuhr) + p.adjust.dhuhr,
      asr: toMin(t.asr) + p.adjust.asr,
      maghrib: toMin(t.maghrib) + p.adjust.maghrib,
      isha: toMin(t.isha) + p.adjust.isha,
      jumuah: friday,
    };
    if (cache.size > 400) cache.clear();
    cache.set(k, res);
    return res;
  } catch {
    return null;
  }
}

export const prayerLabel = (name: PrayerName, times: DayTimes | null) =>
  name === 'dhuhr' && times?.jumuah ? 'Jumu’ah' : PRAYER_LABEL[name];

/** The start time of a task on a given date: follows its prayer if it is pinned to one. */
/** How long the user usually spends at this prayer (the prayer's block on the timeline). */
export function prayerSpend(name: PrayerName, times: DayTimes | null, p: PrayerSettings) {
  if (name === 'dhuhr' && times?.jumuah) return p.spendJumuah ?? DEFAULT_PRAYER.spendJumuah;
  return p.spend?.[name] ?? DEFAULT_PRAYER.spend[name];
}

export function resolveStart(task: Task, date: string, s: Settings): number | null {
  if (task.anchor && task.start !== null) {
    const times = prayerTimesFor(date, s.prayer);
    if (times) {
      const base = times[task.anchor.prayer];
      return task.anchor.side === 'after'
        ? base + prayerSpend(task.anchor.prayer, times, s.prayer) + task.anchor.gap
        : base - task.anchor.gap - task.duration;
    }
  }
  return task.start;
}

export function describeAnchor(task: Pick<Task, 'anchor'>) {
  if (!task.anchor) return '';
  const { prayer, side } = task.anchor;
  return `${side === 'after' ? 'After' : 'Before'} ${PRAYER_LABEL[prayer]}`;
}

/** Standard 604-page Madani mushaf: Juz 1 = pages 1–21, then 20 pages per juz. */
export function juzOfPage(page: number) {
  if (page <= 21) return 1;
  return Math.min(30, Math.floor((page - 22) / 20) + 2);
}

export interface Place {
  name: string;
  detail: string;
  lat: number;
  lng: number;
}

/** City search (Open-Meteo geocoding; free, no key, works without location permission). */
export async function searchPlaces(q: string): Promise<Place[]> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q.trim())}&count=8&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('search failed');
  const json = (await res.json()) as { results?: { name: string; admin1?: string; country?: string; latitude: number; longitude: number }[] };
  return (json.results ?? []).map((r) => ({
    name: r.name,
    detail: [r.admin1, r.country].filter(Boolean).join(', '),
    lat: r.latitude,
    lng: r.longitude,
  }));
}
