import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { AppState, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Onboarding } from './src/components/Onboarding';
import { Today } from './src/components/Today';
import { registerBackgroundRefresh } from './src/background';
import { setupChannels, syncReminders } from './src/notifications';
import { StoreProvider, useStore } from './src/store';
import { useTheme } from './src/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Root() {
  const t = useTheme();
  const { ready, settings, tasks, done, skips } = useStore();

  useEffect(() => {
    setupChannels().catch(() => {});
    registerBackgroundRefresh();
  }, []);

  // Keep scheduled reminders in step with the plan (debounced), and refresh when the app reopens.
  useEffect(() => {
    if (!ready || !settings.onboarded) return;
    const id = setTimeout(() => syncReminders(tasks, done, skips, settings), 700);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && syncReminders(tasks, done, skips, settings));
    return () => {
      clearTimeout(id);
      sub.remove();
    };
  }, [ready, tasks, done, skips, settings]);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: t.bg }} />;
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      {settings.onboarded ? <Today /> : <Onboarding />}
    </View>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  if (!fontsLoaded) return null;
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <Root />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
