// Message notifications.
//
// The Kotlin app kept a foreground service listening to Firestore. Expo apps cannot keep a
// permanent service, so this does two things instead:
//  1. while the app is running in the background, new messages from others show a notification;
//  2. a background task checks Firestore about every 15 minutes (the system decides the exact
//     time) and notifies about anything new since the last message seen.
// Instant notifications while the app is closed would need push messages sent from a server.
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import * as BackgroundTask from 'expo-background-task';
import { plain } from '../utils/format';
import { getLastSeen, getNotificationsEnabled, getSession, setLastSeen } from '../storage/prefs';
import { ensureAuth, fetchNewerThan, currentUid, Message } from './chat';

export const CHANNEL_ID = 'doghri_chat_channel';
export const BACKGROUND_TASK = 'doghri-check-new-messages';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
  }),
});

export async function setupChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Doghri Chat Messages',
    description: 'Incoming message notifications for Doghri Chat',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 200, 100, 200],
    showBadge: true,
  });
}

export async function hasPermission(): Promise<boolean> {
  const p = await Notifications.getPermissionsAsync();
  return p.granted;
}
export async function requestPermission(): Promise<boolean> {
  await setupChannel();
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) return true;
  if (!p.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

export async function notifyMessage(senderName: string, text: string) {
  if (!(await getNotificationsEnabled()) || !(await hasPermission())) return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: senderName || 'Colleague',
      body: plain(text),
      sound: true,
    },
    trigger: Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null,
  });
}

/** Messages that count as "mine": sent from this phone's Firebase account or with my payroll ID. */
export function isMine(m: Pick<Message, 'userId'>, payrollId: number | null, uid: string | null) {
  return !!m.userId && (m.userId === uid || (payrollId !== null && m.userId === String(payrollId)));
}

// ---- background check -------------------------------------------------------------
TaskManager.defineTask(BACKGROUND_TASK, async () => {
  try {
    const session = await getSession();
    if (!session || !(await getNotificationsEnabled())) return BackgroundTask.BackgroundTaskResult.Success;
    const since = await getLastSeen();
    await ensureAuth();
    const fresh = await fetchNewerThan(since || Date.now() - 15 * 60 * 1000);
    const uid = currentUid();
    const others = fresh.filter((m) => !isMine(m, session.id, uid));
    if (others.length === 1) await notifyMessage(others[0].senderName, others[0].text);
    else if (others.length > 1) {
      const last = others[others.length - 1];
      await notifyMessage(`${others.length} new messages`, `${last.senderName || 'Colleague'}: ${plain(last.text)}`);
    }
    if (fresh.length) await setLastSeen(fresh[fresh.length - 1].timestamp);
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch (e) {
    console.warn('[background] check failed', e);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function startBackgroundChecks() {
  try {
    const status = await BackgroundTask.getStatusAsync();
    if (status === BackgroundTask.BackgroundTaskStatus.Restricted) return;
    if (!(await TaskManager.isTaskRegisteredAsync(BACKGROUND_TASK))) {
      await BackgroundTask.registerTaskAsync(BACKGROUND_TASK, { minimumInterval: 15 });
    }
  } catch (e) {
    console.warn('[background] could not register', e);
  }
}
export async function stopBackgroundChecks() {
  try {
    if (await TaskManager.isTaskRegisteredAsync(BACKGROUND_TASK)) await BackgroundTask.unregisterTaskAsync(BACKGROUND_TASK);
  } catch { /* not registered */ }
  await Notifications.dismissAllNotificationsAsync().catch(() => undefined);
}
