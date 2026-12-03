import type { ColorKey } from './theme';

export type Repeat = 'none' | 'daily' | 'weekdays' | 'weekly';

export interface Task {
  id: string;
  title: string;
  emoji: string;
  color: ColorKey;
  /** Anchor date, YYYY-MM-DD. For repeating tasks: first day it occurs. */
  date: string;
  /** Minutes from midnight, or null for an "anytime" task. */
  start: number | null;
  /** Minutes. */
  duration: number;
  repeat: Repeat;
  /** Minutes before start to remind; 0 = at start; null = no reminder. */
  reminder: number | null;
  notes: string;
  createdAt: number;
}

export interface Settings {
  onboarded: boolean;
  wake: number; // minutes from midnight
  bed: number;
  wakeAlarm: boolean;
  windDown: boolean;
  windDownLead: number;
  endAlerts: boolean;
  defaultReminder: number | null;
  theme: 'system' | 'light' | 'dark';
  use24h: boolean;
}

export interface Occurrence {
  task: Task;
  date: string;
  key: string; // taskId@date
  done: boolean;
}
