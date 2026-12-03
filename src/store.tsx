import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Occurrence, Settings, Task } from './types';
import { occursOn, todayKey, uid } from './time';

const KEY = 'daybloom:v1';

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
};

interface State {
  tasks: Task[];
  done: Record<string, true>;
  skips: Record<string, true>;
  settings: Settings;
}

interface Ctx extends State {
  ready: boolean;
  addTask: (t: Omit<Task, 'id' | 'createdAt'>) => void;
  updateTask: (t: Task) => void;
  deleteTask: (id: string) => void;
  skipOccurrence: (id: string, date: string) => void;
  toggleDone: (key: string) => void;
  updateSettings: (p: Partial<Settings>) => void;
  occurrencesFor: (date: string) => Occurrence[];
  seedSampleDay: () => void;
  resetAll: () => void;
}

const StoreCtx = createContext<Ctx | null>(null);

const empty: State = { tasks: [], done: {}, skips: {}, settings: DEFAULT_SETTINGS };

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(empty);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) {
          const p = JSON.parse(raw) as Partial<State>;
          setState({
            tasks: p.tasks ?? [],
            done: p.done ?? {},
            skips: p.skips ?? {},
            settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) },
          });
        }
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
  const toggleDone = useCallback((key: string) => {
    setState((s) => {
      const done = { ...s.done };
      if (done[key]) delete done[key];
      else done[key] = true;
      return { ...s, done };
    });
  }, []);
  const updateSettings = useCallback((p: Partial<Settings>) => {
    setState((s) => ({ ...s, settings: { ...s.settings, ...p } }));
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
          return { task: t, date, key, done: !!state.done[key] };
        })
        .sort((a, b) => {
          const sa = a.task.start ?? 99999;
          const sb = b.task.start ?? 99999;
          return sa - sb || a.task.createdAt - b.task.createdAt;
        }),
    [state.tasks, state.skips, state.done],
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
      occurrencesFor,
      seedSampleDay,
      resetAll,
    }),
    [state, ready, addTask, updateTask, deleteTask, skipOccurrence, toggleDone, updateSettings, occurrencesFor, seedSampleDay, resetAll],
  );

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('useStore outside provider');
  return c;
}
