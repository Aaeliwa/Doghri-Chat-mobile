// Message notifications for the web version (iPhone users add it to the home screen).
//
// Browsers can't run a background check, so a notification shows only while the page is open
// in another tab or the installed app is in the background but still running. On iPhone,
// notifications need iOS 16.4 or later and the app added to the home screen. Instant
// notifications with the app fully closed would need push messages sent from a server.
import { plain } from '../utils/format';
import { getNotificationsEnabled } from '../storage/prefs';
import type { Message } from './chat';

export const CHANNEL_ID = 'doghri_chat_channel';
export const BACKGROUND_TASK = 'doghri-check-new-messages';

const supported = () => typeof window !== 'undefined' && 'Notification' in window;

export async function setupChannel() { /* no channels on the web */ }

export async function hasPermission(): Promise<boolean> {
  return supported() && Notification.permission === 'granted';
}
export async function requestPermission(): Promise<boolean> {
  if (!supported()) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  try { return (await Notification.requestPermission()) === 'granted'; } catch { return false; }
}

export async function notifyMessage(senderName: string, text: string) {
  if (!(await getNotificationsEnabled()) || !(await hasPermission())) return;
  const title = senderName || 'Colleague', body = plain(text);
  try {
    // iPhone home-screen apps can only show notifications through the service worker
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (reg) await reg.showNotification(title, { body, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', tag: 'doghri-chat' });
    else new Notification(title, { body, icon: '/icons/icon-192.png' });
  } catch (e) { console.warn('[notify]', e); }
}

/** Messages that count as "mine": sent from this browser's Firebase account or with my payroll ID. */
export function isMine(m: Pick<Message, 'userId'>, payrollId: number | null, uid: string | null) {
  return !!m.userId && (m.userId === uid || (payrollId !== null && m.userId === String(payrollId)));
}

export async function startBackgroundChecks() { /* not possible in a browser */ }
export async function stopBackgroundChecks() { /* not possible in a browser */ }
