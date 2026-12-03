import type { Task } from './types';

export const pad = (n: number) => String(n).padStart(2, '0');

export function toKey(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function fromKey(k: string) {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(k: string, n: number) {
  const d = fromKey(k);
  d.setDate(d.getDate() + n);
  return toKey(d);
}
export const todayKey = () => toKey(new Date());
export const minutesNow = (d = new Date()) => d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;

export function fmtTime(min: number, use24h: boolean) {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = pad(m % 60);
  if (use24h) return `${pad(h)}:${mm}`;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mm} ${h < 12 ? 'AM' : 'PM'}`;
}

export function fmtDuration(min: number) {
  min = Math.max(0, Math.round(min));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/** Live countdown, e.g. "23:05" or "1:02:10". */
export function fmtCountdown(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dayShort = (k: string) => DAYS[fromKey(k).getDay()];
export const weekdayLong = (k: string) =>
  ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][fromKey(k).getDay()];
export const monthName = (k: string) => MONTHS[fromKey(k).getMonth()];

export function relativeDayLabel(k: string) {
  const t = todayKey();
  if (k === t) return 'Today';
  if (k === addDays(t, 1)) return 'Tomorrow';
  if (k === addDays(t, -1)) return 'Yesterday';
  return weekdayLong(k);
}

export function occursOn(task: Task, k: string) {
  if (task.repeat === 'none') return task.date === k;
  if (k < task.date) return false;
  const wd = fromKey(k).getDay();
  if (task.repeat === 'daily') return true;
  if (task.repeat === 'weekdays') return wd >= 1 && wd <= 5;
  if (task.repeat === 'weekly') return wd === fromKey(task.date).getDay();
  return false;
}

export function greeting(min: number) {
  if (min < 300) return 'Good night';
  if (min < 720) return 'Good morning';
  if (min < 1020) return 'Good afternoon';
  return 'Good evening';
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
