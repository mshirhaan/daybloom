import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** Re-renders every `ms` and whenever the app returns to the foreground. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setNow(new Date()));
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [ms]);
  return now;
}
