// Small settings kept on the phone (replaces the Kotlin SharedPreferences "DoghriChat").
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { User } from '../data/users';

const K = {
  session: 'doghri.session',
  notifications: 'doghri.notificationsEnabled',
  theme: 'doghri.themeMode',
  lastSeen: 'doghri.lastSeenTimestamp',
  copied: 'doghri.copiedMessageIds',
};

export type ThemeMode = 'system' | 'light' | 'dark';

export async function getSession(): Promise<User | null> {
  try {
    const raw = await AsyncStorage.getItem(K.session);
    const u = raw ? (JSON.parse(raw) as User) : null;
    return u && typeof u.id === 'number' && typeof u.name === 'string' ? u : null;
  } catch {
    return null;
  }
}
export const saveSession = (u: User) => AsyncStorage.setItem(K.session, JSON.stringify(u));
export const clearSession = () => AsyncStorage.multiRemove([K.session, K.lastSeen, K.copied]);

export async function getNotificationsEnabled(): Promise<boolean> {
  return (await AsyncStorage.getItem(K.notifications)) !== 'false'; // on by default
}
export const setNotificationsEnabled = (on: boolean) => AsyncStorage.setItem(K.notifications, on ? 'true' : 'false');

export async function getThemeMode(): Promise<ThemeMode> {
  const v = await AsyncStorage.getItem(K.theme);
  return v === 'light' || v === 'dark' ? v : 'system';
}
export const setThemeMode = (m: ThemeMode) => AsyncStorage.setItem(K.theme, m);

// Newest message time already seen/notified (milliseconds); used by background checks.
export async function getLastSeen(): Promise<number> {
  const v = Number(await AsyncStorage.getItem(K.lastSeen));
  return Number.isFinite(v) ? v : 0;
}
export const setLastSeen = (ms: number) => AsyncStorage.setItem(K.lastSeen, String(ms));

// Messages already copied on this phone stay collapsed (so similar messages are not copied twice).
export async function getCopiedIds(): Promise<string[]> {
  try { const v = JSON.parse((await AsyncStorage.getItem(K.copied)) || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; }
  catch { return []; }
}
export const setCopiedIds = (ids: string[]) => AsyncStorage.setItem(K.copied, JSON.stringify(ids.slice(-500)));
