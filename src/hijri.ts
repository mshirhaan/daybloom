import { CalculationMethod, Coordinates, PrayerTimes } from 'adhan';
import type { PrayerSettings } from './types';
import { addDays, fromKey, toKey } from './time';

/**
 * Hijri date from astronomy.
 *
 * Each Islamic month starts the day after the evening its crescent can first be seen.
 * We find the new moon (conjunction) with Meeus' algorithm, then test evenings after it:
 *  - "Umm al-Qura" rule (Saudi Arabia & Gulf): month starts if the conjunction happened
 *    before sunset in Makkah that evening.
 *  - "Sighting" rule (everywhere else): month starts if the moon is old enough at your
 *    local sunset to be seen (about 20 hours).
 * Local moon-sighting announcements can still differ by a day, so users can adjust ±.
 */

export const HIJRI_MONTHS = [
  'Muharram', 'Safar', 'Rabi’ al-Awwal', 'Rabi’ al-Thani', 'Jumada al-Ula', 'Jumada al-Akhirah',
  'Rajab', 'Sha’ban', 'Ramadan', 'Shawwal', 'Dhu al-Qa’dah', 'Dhu al-Hijjah',
];
export const HIJRI_MONTHS_AR = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];

const rad = (d: number) => (d * Math.PI) / 180;

/** Julian Ephemeris Day of new moon number k (k=0 is the new moon of 6 Jan 2000). Meeus ch. 49. */
export function newMoonJDE(k: number) {
  const T = k / 1236.85;
  let jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T * T - 0.00000015 * T ** 3 + 0.00000000073 * T ** 4;
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;
  const M = rad(2.5534 + 29.1053567 * k - 0.0000014 * T * T - 0.00000011 * T ** 3);
  const Mp = rad(201.5643 + 385.81693528 * k + 0.0107582 * T * T + 0.00001238 * T ** 3 - 0.000000058 * T ** 4);
  const F = rad(160.7108 + 390.67050284 * k - 0.0016118 * T * T - 0.00000227 * T ** 3 + 0.000000011 * T ** 4);
  const O = rad(124.7746 - 1.56375588 * k + 0.0020672 * T * T + 0.00000215 * T ** 3);
  jde +=
    -0.4072 * Math.sin(Mp) +
    0.17241 * E * Math.sin(M) +
    0.01608 * Math.sin(2 * Mp) +
    0.01039 * Math.sin(2 * F) +
    0.00739 * E * Math.sin(Mp - M) -
    0.00514 * E * Math.sin(Mp + M) +
    0.00208 * E * E * Math.sin(2 * M) -
    0.00111 * Math.sin(Mp - 2 * F) -
    0.00057 * Math.sin(Mp + 2 * F) +
    0.00056 * E * Math.sin(2 * Mp + M) -
    0.00042 * Math.sin(3 * Mp) +
    0.00042 * E * Math.sin(M + 2 * F) +
    0.00038 * E * Math.sin(M - 2 * F) -
    0.00024 * E * Math.sin(2 * Mp - M) -
    0.00017 * Math.sin(O) -
    0.00007 * Math.sin(Mp + 2 * M) +
    0.00004 * Math.sin(2 * Mp - 2 * F) +
    0.00004 * Math.sin(3 * M) +
    0.00003 * Math.sin(Mp + M - 2 * F) +
    0.00003 * Math.sin(2 * Mp + 2 * F) -
    0.00003 * Math.sin(Mp + M + 2 * F) +
    0.00003 * Math.sin(Mp - M + 2 * F) -
    0.00002 * Math.sin(Mp - M - 2 * F) -
    0.00002 * Math.sin(3 * Mp + M) +
    0.00002 * Math.sin(4 * Mp);
  return jde;
}
/** Conjunction time in ms since epoch (UTC). ΔT (~70 s) is ignored. */
const conjunctionMs = (k: number) => (newMoonJDE(k) - 2440587.5) * 86400000;

const MAKKAH = { lat: 21.4225, lng: 39.8262, tzHours: 3 };

export type HijriRule = 'ummalqura' | 'sighting';
export function hijriRuleFor(p: PrayerSettings): HijriRule {
  return ['UmmAlQura', 'Dubai', 'Kuwait', 'Qatar'].includes(p.method) ? 'ummalqura' : 'sighting';
}

function sunsetMs(y: number, m: number, d: number, lat: number, lng: number) {
  const t = new PrayerTimes(new Coordinates(lat, lng), new Date(y, m, d, 12), CalculationMethod.MuslimWorldLeague());
  return t.sunset.getTime();
}

const startCache = new Map<string, string>();

/** Local date key (YYYY-MM-DD) of day 1 of the month that begins with new moon k. */
function monthStart(k: number, rule: HijriRule, lat: number | null, lng: number | null): string {
  const ck = `${k}|${rule}|${lat}|${lng}`;
  const hit = startCache.get(ck);
  if (hit) return hit;
  const conj = conjunctionMs(k);
  let result = '';
  if (rule === 'ummalqura') {
    // Evenings in Makkah, starting the Makkah calendar day of the conjunction.
    const mk = new Date(conj + MAKKAH.tzHours * 3600000);
    for (let e = 0; e < 3 && !result; e++) {
      const y = mk.getUTCFullYear(), m = mk.getUTCMonth(), d = mk.getUTCDate() + e;
      if (sunsetMs(y, m, d, MAKKAH.lat, MAKKAH.lng) > conj) result = toKey(new Date(y, m, d + 1));
    }
  } else {
    const local = new Date(conj);
    for (let e = 0; e < 4 && !result; e++) {
      const y = local.getFullYear(), m = local.getMonth(), d = local.getDate() + e;
      const sunset = lat !== null && lng !== null ? sunsetMs(y, m, d, lat, lng) : new Date(y, m, d, 18, 15).getTime();
      if ((sunset - conj) / 3600000 >= 20) result = toKey(new Date(y, m, d + 1));
    }
  }
  if (startCache.size > 500) startCache.clear();
  startCache.set(ck, result);
  return result;
}

export interface HijriDate {
  day: number;
  month: number; // 1–12
  year: number;
  monthName: string;
  monthNameAr: string;
  daysInMonth: number;
}

const daysBetween = (a: string, b: string) => Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86400000);

/** Hijri date for a civil day at the user's location (plus their ±day adjustment). */
export function hijriFor(dateKey: string, p: PrayerSettings, adjust = 0): HijriDate {
  const key = adjust ? addDays(dateKey, adjust) : dateKey;
  const rule = hijriRuleFor(p);
  const d = fromKey(key);
  const approxK = Math.floor((d.getFullYear() + d.getMonth() / 12 - 2000) * 12.3685);
  let k = approxK + 1;
  while (monthStart(k, rule, p.lat, p.lng) > key) k--;
  const start = monthStart(k, rule, p.lat, p.lng);
  const next = monthStart(k + 1, rule, p.lat, p.lng);
  // Lunation k=0 (Jan 2000) began Shawwal 1420.
  const total = 1420 * 12 + 9 + k;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  return {
    day: daysBetween(start, key) + 1,
    month,
    year,
    monthName: HIJRI_MONTHS[month - 1],
    monthNameAr: HIJRI_MONTHS_AR[month - 1],
    daysInMonth: daysBetween(start, next),
  };
}

export const fmtHijri = (h: HijriDate) => `${h.day} ${h.monthName} ${h.year}`;
