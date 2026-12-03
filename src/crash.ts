import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

/**
 * Crash recorder. The native handler (plugins/withCrashLog.js) and the JS handler below
 * both write the last fatal error to this file; the app shows it on the next launch.
 */
const NAME = 'falah-last-crash.txt';
const file = () => new File(Paths.document, NAME);

export function readLastCrash(): string | null {
  if (Platform.OS === 'web') return null;
  try {
    const f = file();
    return f.exists ? f.textSync() : null;
  } catch {
    return null;
  }
}

export function clearLastCrash() {
  try {
    const f = file();
    if (f.exists) f.delete();
  } catch {}
}

export function recordCrash(e: unknown, where: string) {
  if (Platform.OS === 'web') return;
  try {
    const err = e instanceof Error ? `${e.name}: ${e.message}\n${e.stack ?? ''}` : String(e);
    file().writeSync(`${where}\n${err}`);
  } catch {}
}

/** Saves fatal JS errors before React Native's default handler closes the app. */
export function installJsCrashHandler() {
  const g = globalThis as { ErrorUtils?: { getGlobalHandler(): (e: unknown, fatal?: boolean) => void; setGlobalHandler(h: (e: unknown, fatal?: boolean) => void): void } };
  const eu = g.ErrorUtils;
  if (!eu) return;
  const prev = eu.getGlobalHandler();
  eu.setGlobalHandler((e, fatal) => {
    if (fatal) recordCrash(e, 'JS fatal error');
    prev(e, fatal);
  });
}
