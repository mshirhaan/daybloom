import AsyncStorage from '@react-native-async-storage/async-storage';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { syncReminders } from './notifications';
import { parseState, STORAGE_KEY } from './store';

/**
 * Keeps prayer and task reminders scheduled even if the app isn't opened for days:
 * the OS wakes this task a few times a day and it re-plans the coming days' reminders.
 */
export const REFRESH_TASK = 'falah-refresh-reminders';

if (Platform.OS !== 'web') {
  TaskManager.defineTask(REFRESH_TASK, async () => {
    try {
      const st = parseState(await AsyncStorage.getItem(STORAGE_KEY));
      if (st?.settings.onboarded) await syncReminders(st.tasks, st.done, st.skips, st.settings);
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

export async function registerBackgroundRefresh() {
  if (Platform.OS === 'web') return;
  try {
    const status = await BackgroundTask.getStatusAsync();
    if (status !== BackgroundTask.BackgroundTaskStatus.Available) return;
    if (!(await TaskManager.isTaskRegisteredAsync(REFRESH_TASK))) {
      await BackgroundTask.registerTaskAsync(REFRESH_TASK, { minimumInterval: 6 * 60 });
    }
  } catch (e) {
    console.warn('background refresh not available', e);
  }
}
