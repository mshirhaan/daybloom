import type { ColorKey } from './theme';

export type Repeat = 'none' | 'daily' | 'weekdays' | 'weekly';
export type PrayerName = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
export type PrayerAlert = 'off' | 'notify' | 'adhan';
export type MethodKey =
  | 'MuslimWorldLeague'
  | 'Karachi'
  | 'UmmAlQura'
  | 'Egyptian'
  | 'NorthAmerica'
  | 'Dubai'
  | 'Kuwait'
  | 'Qatar'
  | 'Singapore'
  | 'Turkey'
  | 'Tehran'
  | 'MoonsightingCommittee';

/** A task can be pinned to a prayer instead of a clock time; it then moves with the prayer. */
export interface PrayerAnchor {
  prayer: PrayerName;
  side: 'before' | 'after';
  gap: number; // minutes between the prayer and the task
}

export interface Goal {
  unit: 'pages' | 'times';
  amount: number;
}

export interface Task {
  id: string;
  title: string;
  emoji: string;
  color: ColorKey;
  /** Anchor date, YYYY-MM-DD. For repeating tasks: first day it occurs. */
  date: string;
  /** Minutes from midnight, or null for an "anytime" task. For prayer-anchored tasks, a fallback. */
  start: number | null;
  duration: number;
  repeat: Repeat;
  reminder: number | null;
  notes: string;
  createdAt: number;
  anchor?: PrayerAnchor;
  goal?: Goal;
}

export interface PrayerSettings {
  enabled: boolean;
  lat: number | null;
  lng: number | null;
  place: string;
  method: MethodKey;
  madhab: 'shafi' | 'hanafi';
  adjust: Record<PrayerName, number>;
  alert: Record<PrayerName, PrayerAlert>;
  adhanSound: boolean; // master switch: when off, adhan alerts arrive as normal notifications
  before: number | null; // extra reminder N minutes before each prayer
  jumuah: number | null; // fixed Friday prayer time (replaces Dhuhr on Fridays)
  spend: Record<PrayerName, number>; // minutes usually spent at each prayer (sunnah, adhkar, walking to masjid)
  spendJumuah: number; // the same for Jumu'ah (khutbah + salah)
}

export interface Settings {
  onboarded: boolean;
  wake: number;
  bed: number;
  wakeAlarm: boolean;
  windDown: boolean;
  windDownLead: number;
  endAlerts: boolean;
  defaultReminder: number | null;
  theme: 'system' | 'light' | 'dark';
  use24h: boolean;
  salahCardDismissed: boolean;
  hijriAdjust: number; // ±days to match the local moon-sighting announcement
  prayer: PrayerSettings;
}

export interface Quran {
  page: number; // pages read in the current khatm, 0–604
  khatms: number;
}

export interface Occurrence {
  task: Task;
  date: string;
  key: string; // taskId@date
  done: boolean;
  /** Effective start for this date (resolved from the prayer anchor if any). */
  start: number | null;
}
