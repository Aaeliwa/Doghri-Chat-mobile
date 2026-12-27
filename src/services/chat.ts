// Chat messages in Firestore (collection "chatMessages"), as the Kotlin FirebaseHelper did.
import { signInAnonymously, signOut as fbSignOut } from 'firebase/auth';
import {
  addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp,
  Timestamp, updateDoc, where, getDocs, limit, DocumentData,
} from 'firebase/firestore';
import { auth, db, COLLECTION_MESSAGES } from '../config/firebase';
import { deleteChatFile, type ChatFileRef } from './files';

export interface Message {
  id: string;
  text: string;
  userId: string;
  senderName: string;
  timestamp: number;      // ms
  isEdited: boolean;
  pending?: boolean;      // written locally, not yet confirmed by the server
  file?: ChatFileRef;     // a CSV attachment (content kept in chatFiles)
}

const col = () => collection(db, COLLECTION_MESSAGES);

function toMillis(v: unknown): number {
  if (v instanceof Timestamp) return v.toMillis();
  if (typeof v === 'number') return v;
  if (v && typeof (v as { toMillis?: () => number }).toMillis === 'function') return (v as { toMillis: () => number }).toMillis();
  return Date.now(); // a message just sent: the server time is not back yet
}

function toFile(v: unknown): ChatFileRef | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Record<string, unknown>;
  if (typeof o.id !== 'string' || !o.id) return undefined;
  return { id: o.id, name: typeof o.name === 'string' && o.name ? o.name : 'file.csv', size: typeof o.size === 'number' ? o.size : 0, type: typeof o.type === 'string' ? o.type : 'csv' };
}

export function toMessage(id: string, d: DocumentData, pending = false): Message | null {
  if (d.isDeleted === true) return null; // soft-deleted messages are hidden
  return {
    id,
    text: typeof d.text === 'string' ? d.text : '',
    userId: typeof d.userId === 'string' ? d.userId : String(d.userId ?? ''),
    senderName: typeof d.senderName === 'string' ? d.senderName : '',
    timestamp: toMillis(d.timestamp),
    isEdited: d.isEdited === true,
    pending,
    file: toFile(d.file),
  };
}

/** Anonymous Firebase sign-in (needed by the security rules). Resolves with the uid, or null. */
export async function ensureAuth(): Promise<string | null> {
  if (auth.currentUser) return auth.currentUser.uid;
  try {
    const cred = await signInAnonymously(auth);
    return cred.user.uid;
  } catch (e) {
    console.warn('[chat] anonymous sign-in failed', e);
    return null;
  }
}
export const currentUid = (): string | null => auth.currentUser?.uid ?? null;

export function listenToMessages(onMessages: (m: Message[]) => void, onError: (e: Error) => void): () => void {
  return onSnapshot(
    query(col(), orderBy('timestamp', 'asc')),
    { includeMetadataChanges: true },
    (snap) => {
      const list: Message[] = [];
      snap.docs.forEach((d) => {
        const m = toMessage(d.id, d.data({ serverTimestamps: 'estimate' }), d.metadata.hasPendingWrites);
        if (m) list.push(m);
      });
      list.sort((a, b) => a.timestamp - b.timestamp);
      onMessages(list);
    },
    (e) => onError(e),
  );
}

export async function sendMessage(text: string, userId: string, senderName: string): Promise<void> {
  await addDoc(col(), {
    text, userId, senderName, isEdited: false, isDeleted: false, timestamp: serverTimestamp(),
  });
}

export async function editMessage(id: string, text: string): Promise<void> {
  if (!id) throw new Error('Message ID is empty');
  await updateDoc(doc(db, COLLECTION_MESSAGES, id), { text, isEdited: true, editedTimestamp: serverTimestamp() });
}

/** Removes the message for everyone; if the rules refuse a delete, marks it deleted instead. */
export async function deleteMessage(id: string, fileId?: string): Promise<void> {
  if (!id) throw new Error('Message ID is empty');
  const ref = doc(db, COLLECTION_MESSAGES, id);
  if (fileId) await deleteChatFile(fileId).catch((e) => console.warn('[chat] file delete failed', e));
  try {
    await deleteDoc(ref);
  } catch (e) {
    try {
      await updateDoc(ref, { isDeleted: true, text: 'This message was deleted' });
    } catch {
      throw e;
    }
  }
}

/** Messages newer than `sinceMs` (used by the background check). */
export async function fetchNewerThan(sinceMs: number, max = 25): Promise<Message[]> {
  const snap = await getDocs(query(col(), where('timestamp', '>', Timestamp.fromMillis(sinceMs)), orderBy('timestamp', 'asc'), limit(max)));
  return snap.docs.map((d) => toMessage(d.id, d.data())).filter((m): m is Message => !!m);
}

export const signOutFirebase = () => fbSignOut(auth).catch(() => undefined);
