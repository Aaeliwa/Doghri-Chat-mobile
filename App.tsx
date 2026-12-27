// Doghri Chat (Expo / React Native). Two screens: Login and Chat.
import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from './src/theme/theme';
import { ToastProvider } from './src/components/Toast';
import { LoginScreen } from './src/screens/LoginScreen';
import { ChatScreen } from './src/screens/ChatScreen';
import type { User } from './src/data/users';
import { findUser } from './src/data/users';
import { clearSession, getSession, saveSession } from './src/storage/prefs';
import { signOutFirebase } from './src/services/chat';
import { setupChannel, stopBackgroundChecks } from './src/services/notifications';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function Root() {
  const { c } = useTheme();
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    (async () => {
      await setupChannel().catch(() => undefined);
      const saved = await getSession();
      // auto sign-in, only for people still on the staff list
      if (saved && findUser(saved.id)) setUser(findUser(saved.id) ?? null);
      setReady(true);
      SplashScreen.hideAsync().catch(() => undefined);
    })();
  }, []);

  useEffect(() => { SystemUI.setBackgroundColorAsync(c.bg).catch(() => undefined); }, [c.bg]);

  const login = useCallback(async (u: User) => { await saveSession(u); setUser(u); }, []);
  const logout = useCallback(async () => {
    await stopBackgroundChecks();
    await clearSession();
    await signOutFirebase();
    setUser(null);
  }, []);

  if (!ready) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={user || c.dark ? 'light' : 'dark'} />
      {user ? <ChatScreen key={user.id} user={user} onLogout={logout} /> : <LoginScreen onLogin={login} />}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ToastProvider>
          <Root />
        </ToastProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
