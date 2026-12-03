import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_PRAYER, resolveStart } from './prayer';
import type { Occurrence, Quran, Settings, Task } from './types';
import { occursOn, todayKey, uid } from './time';

export const STORAGE_KEY = 'daybloom:v1';
const KEY = STORAGE_KEY; // storage key kept from the first version so data carries over
const QURAN_PAGES = 604;

export const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  wake: 7 * 60,
  bed: 22 * 60 + 30,
  wakeAlarm: true,
  windDown: true,
  windDownLead: 30,
  endAlerts: true,
  defaultReminder: 5,
  theme: 'system',
  use24h: false,
  salahCardDismissed: false,
  hijriAdjust: 0,
  prayer: DEFAULT_PRAYER,
};

export interface State {
  tasks: Task[];
  done: Record<string, true>;
  skips: Record<string, true>;
  settings: Settings;
  counts: Record<string, number>;
  quran: Quran;
}

interface Ctx extends State {
  ready: boolean;
  addTask: (t: Omit<Task, 'id' | 'createdAt'>) => void;
  updateTask: (t: Task) => void;
  deleteTask: (id: string) => void;
  skipOccurrence: (id: string, date: string) => void;
  toggleDone: (key: string) => void;
  updateSettings: (p: Partial<Settings>) => void;
  updatePrayer: (p: Partial<Settings['prayer']>) => void;
  setCount: (key: string, n: number, goal?: number) => void;
  moveQuran: (delta: number) => void;
  occurrencesFor: (date: string) => Occurrence[];
  seedSampleDay: () => void;
  resetAll: () => void;
}

const StoreCtx = createContext<Ctx | null>(null);

const empty: State = { tasks: [], done: {}, skips: {}, settings: DEFAULT_SETTINGS, counts: {}, quran: { page: 0, khatms: 0 } };

/** Reads saved state, filling in defaults for anything added in newer versions. */
export function parseState(raw: string | null): State | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as Partial<State>;
    const settings = { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) };
    const pr = { ...DEFAULT_PRAYER, ...(p.settings?.prayer ?? {}) };
    pr.adjust = { ...DEFAULT_PRAYER.adjust, ...(pr.adjust ?? {}) };
    pr.alert = { ...DEFAULT_PRAYER.alert, ...(pr.alert ?? {}) };
    pr.spend = { ...DEFAULT_PRAYER.spend, ...(pr.spend ?? {}) };
    let tasks = p.tasks ?? [];
    // Before 1.2, "after a prayer" counted from the adhan. It now counts from when you finish
    // (time spent at the prayer), so existing after-prayer tasks move to "right after", once.
    if (p.settings?.prayer && !p.settings.prayer.spend) {
      tasks = tasks.map((t) => (t.anchor?.side === 'after' ? { ...t, anchor: { ...t.anchor, gap: 0 } } : t));
    }
    return {
      tasks,
      done: p.done ?? {},
      skips: p.skips ?? {},
      settings: { ...settings, prayer: pr },
      counts: p.counts ?? {},
      quran: p.quran ?? { page: 0, khatms: 0 },
    };
  } catch {
    return null;
  }
}

function moveBookmark(q: Quran, delta: number): Quran {
  let page = q.page + delta;
  let khatms = q.khatms;
  while (page >= QURAN_PAGES) {
    page -= QURAN_PAGES;
    khatms++;
  }
  while (page < 0) {
    if (khatms === 0) return { page: 0, khatms: 0 };
    page += QURAN_PAGES;
    khatms--;
  }
  return { page, khatms };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(empty);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        const parsed = parseState(raw);
        if (parsed) setState(parsed);
      })
      .catch(() => {})
      .finally(() => {
        loaded.current = true;
        setReady(true);
      });
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  }, [state]);

  const addTask = useCallback((t: Omit<Task, 'id' | 'createdAt'>) => {
    setState((s) => ({ ...s, tasks: [...s.tasks, { ...t, id: uid(), createdAt: Date.now() }] }));
  }, []);
  const updateTask = useCallback((t: Task) => {
    setState((s) => ({ ...s, tasks: s.tasks.map((x) => (x.id === t.id ? t : x)) }));
  }, []);
  const deleteTask = useCallback((id: string) => {
    setState((s) => ({ ...s, tasks: s.tasks.filter((x) => x.id !== id) }));
  }, []);
  const skipOccurrence = useCallback((id: string, date: string) => {
    setState((s) => ({ ...s, skips: { ...s.skips, [`${id}@${date}`]: true } }));
  }, []);
  /** Marks an occurrence (or a prayer, key "prayer:fajr@date") done/undone. Reading goals move the Quran bookmark. */
  const toggleDone = useCallback((key: string) => {
    setState((s) => {
      const done = { ...s.done };
      const was = !!done[key];
      if (was) delete done[key];
      else done[key] = true;
      const task = s.tasks.find((t) => t.id === key.split('@')[0]);
      let quran = s.quran;
      if (task?.goal?.unit === 'pages') quran = moveBookmark(quran, was ? -task.goal.amount : task.goal.amount);
      return { ...s, done, quran };
    });
  }, []);
  /** Tasbih count for an occurrence; reaching the goal marks it done. */
  const setCount = useCallback((key: string, n: number, goal?: number) => {
    setState((s) => {
      const counts = { ...s.counts, [key]: n };
      const done = { ...s.done };
      if (goal && n >= goal) done[key] = true;
      return { ...s, counts, done };
    });
  }, []);
  const moveQuran = useCallback((delta: number) => setState((s) => ({ ...s, quran: moveBookmark(s.quran, delta) })), []);
  const updateSettings = useCallback((p: Partial<Settings>) => {
    setState((s) => ({ ...s, settings: { ...s.settings, ...p } }));
  }, []);

  const updatePrayer = useCallback((p: Partial<Settings['prayer']>) => {
    setState((s) => ({ ...s, settings: { ...s.settings, prayer: { ...s.settings.prayer, ...p } } }));
  }, []);

  const seedSampleDay = useCallback(() => {
    setState((s) => {
      const d = todayKey();
      const w = s.settings.wake;
      const mk = (title: string, emoji: string, color: Task['color'], start: number | null, duration: number): Task => ({
        id: uid(),
        title,
        emoji,
        color,
        date: d,
        start,
        duration,
        repeat: 'none',
        reminder: start === null ? null : s.settings.defaultReminder,
        notes: '',
        createdAt: Date.now(),
      });
      return {
        ...s,
        tasks: [
          ...s.tasks,
          mk('Morning stretch', '🧘', 'mint', w + 15, 15),
          mk('Breakfast', '🥞', 'amber', w + 45, 30),
          mk('Deep focus work', '💻', 'violet', Math.max(w + 120, 540), 120),
          mk('Lunch break', '🥗', 'teal', 780, 45),
          mk('Workout', '🏃', 'coral', 1080, 45),
          mk('Read a book', '📖', 'sky', s.settings.bed - 60, 30),
          mk('Drink 8 glasses of water', '💧', 'sky', null, 0),
        ],
      };
    });
  }, []);

  const resetAll = useCallback(() => setState({ ...empty, settings: { ...DEFAULT_SETTINGS } }), []);

  const occurrencesFor = useCallback(
    (date: string): Occurrence[] =>
      state.tasks
        .filter((t) => occursOn(t, date) && !state.skips[`${t.id}@${date}`])
        .map((t) => {
          const key = `${t.id}@${date}`;
          return { task: t, date, key, done: !!state.done[key], start: resolveStart(t, date, state.settings) };
        })
        .sort((a, b) => (a.start ?? 99999) - (b.start ?? 99999) || a.task.createdAt - b.task.createdAt),
    [state.tasks, state.skips, state.done, state.settings],
  );

  const value = useMemo<Ctx>(
    () => ({
      ...state,
      ready,
      addTask,
      updateTask,
      deleteTask,
      skipOccurrence,
      toggleDone,
      updateSettings,
      updatePrayer,
      setCount,
      moveQuran,
      occurrencesFor,
      seedSampleDay,
      resetAll,
    }),
    [state, ready, addTask, updateTask, deleteTask, skipOccurrence, toggleDone, updateSettings, updatePrayer, setCount, moveQuran, occurrencesFor, seedSampleDay, resetAll],
  );

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('useStore outside provider');
  return c;
}
