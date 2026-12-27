// CSV attachments: the app reads each picked file as text and stores its content in Firestore
// (collection "chatFiles"); the chat message only carries the file's name and a pointer to it.
// No file upload or Storage bucket is involved. Tools on ZOHR LAB WEB (such as the Particle
// Size File Parser) read the stored content and do all the device-specific work, so a new
// kind of CSV needs website work only, never a new app build.
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { addDoc, collection, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { db, COLLECTION_MESSAGES } from '../config/firebase';

export const COLLECTION_FILES = 'chatFiles';
/** Firestore documents are capped at 1 MiB; keep room for the other fields. */
export const MAX_FILE_BYTES = 700 * 1024;
export const MAX_FILES_AT_ONCE = 20;
const OK_NAME = /\.(csv|tsv|txt)$/i;

export interface ChatFileRef { id: string; name: string; size: number; type: string }
export interface PickedFile { name: string; size: number; content: string }

/** UTF-16 files (some instrument software exports them) decoded by hand; others as UTF-8. */
async function readText(uri: string): Promise<string> {
  const file = new File(uri);
  const head = await file.bytes();
  const le = head[0] === 0xff && head[1] === 0xfe, be = head[0] === 0xfe && head[1] === 0xff;
  let text: string;
  if (le || be) {
    let out = '';
    for (let i = 2; i + 1 < head.length; i += 2) out += String.fromCharCode(le ? head[i] | (head[i + 1] << 8) : (head[i] << 8) | head[i + 1]);
    text = out;
  } else {
    text = await file.text();
  }
  return text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

/**
 * Lets the person pick one or more CSV files. Returns the files read, and a reason for each
 * file that was left out (wrong type, too big, unreadable).
 */
export async function pickCsvFiles(): Promise<{ files: PickedFile[]; skipped: string[] }> {
  const res = await DocumentPicker.getDocumentAsync({
    // Android reports CSV under several types, so text/* and */* are allowed and the name is checked
    type: ['text/csv', 'text/comma-separated-values', 'application/csv', 'text/plain', 'text/*', 'application/vnd.ms-excel', '*/*'],
    multiple: true,
    copyToCacheDirectory: true,
  });
  if (res.canceled || !res.assets?.length) return { files: [], skipped: [] };
  const files: PickedFile[] = [], skipped: string[] = [];
  for (const a of res.assets.slice(0, MAX_FILES_AT_ONCE)) {
    const name = a.name || 'file.csv';
    if (!OK_NAME.test(name)) { skipped.push(`${name}: not a CSV file`); continue; }
    if (a.size && a.size > MAX_FILE_BYTES) { skipped.push(`${name}: larger than 700 KB`); continue; }
    try {
      const content = await readText(a.uri);
      if (!content.trim()) { skipped.push(`${name}: empty file`); continue; }
      const size = a.size ?? content.length;
      if (content.length > MAX_FILE_BYTES) { skipped.push(`${name}: larger than 700 KB`); continue; }
      files.push({ name, size, content });
    } catch (e) {
      skipped.push(`${name}: could not be read (${(e as Error).message || 'error'})`);
    }
  }
  if (res.assets.length > MAX_FILES_AT_ONCE) skipped.push(`Only the first ${MAX_FILES_AT_ONCE} files were sent`);
  return { files, skipped };
}

/** Stores the file's content, then posts the chat message that shows it. */
export async function sendCsvFile(f: PickedFile, userId: string, senderName: string, uid: string | null): Promise<void> {
  const ref = await addDoc(collection(db, COLLECTION_FILES), {
    name: f.name, size: f.size, type: 'csv', content: f.content,
    userId, senderName, uid: uid ?? '', timestamp: serverTimestamp(),
  });
  const file: ChatFileRef = { id: ref.id, name: f.name, size: f.size, type: 'csv' };
  try {
    await addDoc(collection(db, COLLECTION_MESSAGES), {
      text: `📎 ${f.name}`, userId, senderName, isEdited: false, isDeleted: false, timestamp: serverTimestamp(), file,
    });
  } catch (e) {
    deleteDoc(ref).catch(() => undefined); // don't leave a file with no message
    throw e;
  }
}

export const deleteChatFile = (id: string) => deleteDoc(doc(db, COLLECTION_FILES, id));

export function sizeLabel(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
