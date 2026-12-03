import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Settings, Task } from './types';
import { addDays, fmtDuration, fmtTime, fromKey, occursOn, todayKey } from './time';

const isWeb = Platform.OS === 'web';
const HORIZON_DAYS = 7;
const MAX_SCHEDULED = 60; // iOS keeps at most 64 pending local notifications

if (!isWeb) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function setupChannels() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('reminders', {
    name: 'Task reminders',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 220, 120, 220],
    lightColor: '#FF6A55',
  });
  await Notifications.setNotificationChannelAsync('wake', {
    name: 'Wake up & bedtime',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 400, 200, 400, 200, 400],
    lightColor: '#FFA05A',
  });
}

export async function getPermission(): Promise<boolean> {
  if (isWeb) return false;
  const cur = await Notifications.getPermissionsAsync();
  return cur.granted;
}

export async function requestPermission(): Promise<boolean> {
  if (isWeb) return false;
  await setupChannels();
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  const res = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return res.granted;
}

export async function hasExactAlarms(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    return (await Notifications.getExactAlarmPermissionsAsync()).granted;
  } catch {
    return true;
  }
}
export async function requestExactAlarms(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    return (await Notifications.requestExactAlarmPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

interface Planned {
  at: Date;
  title: string;
  body: string;
  channel: 'reminders' | 'wake';
}

function at(dateKey: string, minutes: number) {
  const d = fromKey(dateKey);
  d.setMinutes(minutes);
  return d;
}

/** Builds the list of reminders for the next few days. Pure — easy to test. */
export function planReminders(
  tasks: Task[],
  done: Record<string, true>,
  skips: Record<string, true>,
  s: Settings,
  now = new Date(),
): Planned[] {
  const out: Planned[] = [];
  const t0 = todayKey();
  for (let i = 0; i < HORIZON_DAYS; i++) {
    const day = addDays(t0, i);
    const list = tasks
      .filter((t) => occursOn(t, day) && !skips[`${t.id}@${day}`] && t.start !== null)
      .sort((a, b) => (a.start ?? 0) - (b.start ?? 0));

    if (s.wakeAlarm) {
      const first = list.find((t) => (t.start ?? 0) >= s.wake);
      const count = list.length;
      out.push({
        at: at(day, s.wake),
        title: '☀️ Rise and shine',
        body: count
          ? `${count} thing${count > 1 ? 's' : ''} planned today.${first ? ` First up: ${first.emoji} ${first.title} at ${fmtTime(first.start!, s.use24h)}.` : ''}`
          : 'A fresh day. Take a minute to plan it.',
        channel: 'wake',
      });
    }
    if (s.windDown) {
      out.push({
        at: at(day, s.bed - s.windDownLead),
        title: '🌙 Time to wind down',
        body: `Bedtime at ${fmtTime(s.bed, s.use24h)}. Put the screens away and get ready for a good sleep.`,
        channel: 'wake',
      });
    }

    list.forEach((t, idx) => {
      if (done[`${t.id}@${day}`]) return;
      const start = t.start!;
      if (t.reminder !== null) {
        out.push({
          at: at(day, start - t.reminder),
          title: `${t.emoji} ${t.title}`,
          body:
            t.reminder === 0
              ? `Starting now · ${t.duration ? fmtDuration(t.duration) : 'let’s go'}`
              : `Starts in ${fmtDuration(t.reminder)} at ${fmtTime(start, s.use24h)}`,
          channel: 'reminders',
        });
      }
      if (s.endAlerts && t.duration >= 10) {
        const next = list[idx + 1];
        out.push({
          at: at(day, start + t.duration),
          title: `✅ Time’s up: ${t.title}`,
          body: next ? `Next: ${next.emoji} ${next.title} at ${fmtTime(next.start!, s.use24h)}` : 'Nice work. Nothing else scheduled after this.',
          channel: 'reminders',
        });
      }
    });
  }
  return out
    .filter((p) => p.at.getTime() > now.getTime() + 5000)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_SCHEDULED);
}

type SyncArgs = [Task[], Record<string, true>, Record<string, true>, Settings];
let latest: SyncArgs | null = null;
let running = false;

async function syncOnce([tasks, done, skips, s]: SyncArgs) {
  if (!(await getPermission())) return;
  await setupChannels();
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const p of planReminders(tasks, done, skips, s)) {
    await Notifications.scheduleNotificationAsync({
      content: { title: p.title, body: p.body, sound: true },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: p.at,
        channelId: p.channel,
        delivery: p.channel === 'wake' && p.title.startsWith('☀️') ? 'alarmClock' : 'bestEffort',
      },
    });
  }
}

/** Cancels and re-creates all scheduled reminders. Serialized; always ends on the latest data. */
export async function syncReminders(tasks: Task[], done: Record<string, true>, skips: Record<string, true>, s: Settings) {
  if (isWeb) return;
  latest = [tasks, done, skips, s];
  if (running) return;
  running = true;
  try {
    while (latest) {
      const args = latest;
      latest = null;
      try {
        await syncOnce(args);
      } catch (e) {
        console.warn('syncReminders failed', e);
      }
    }
  } finally {
    running = false;
  }
}

export async function sendTestNotification() {
  if (isWeb) return;
  await Notifications.scheduleNotificationAsync({
    content: { title: '🌸 Daybloom reminders are on', body: 'This is how your reminders will look.', sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 3, channelId: 'reminders' },
  });
}
