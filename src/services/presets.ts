// Message presets for readings from lab devices, managed by admins in the ZOHR LAB WEB
// admin panel (treatment-system-85965 / chatPresets). The app only reads them.
//
// A preset is a message title, a device and the inputs the admin defined, for example
//   title "Dual media filter", device "TOC",
//   inputs: "DMF out 2" (number, ppm), "DMF out 1" (number, ppm)
// and the message is built from them:
//   *Dual media filter* · TOC
//   DMF out 2: *1.23* ppm
//   DMF out 1: *0.98* ppm
//   _27/12/2026 12:00 · Eliwa_
//
// A "custom text" preset (kind "text") is a message the admin wrote in full, formatting
// included. {{Input name}} marks where an input's value goes. With no inputs, tapping it
// puts the text straight into the message box to edit by hand.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { signInAnonymously } from 'firebase/auth';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { mainAuth, mainDb, COLLECTION_PRESETS } from '../config/firebaseMain';

export interface PresetField { name: string; type: 'number' | 'text'; unit: string }
export interface Preset {
  id: string; title: string; group: string; kind: 'inputs' | 'text'; text: string;
  fields: PresetField[]; stamp: boolean; order: number;
}

const CACHE = 'doghri.presets.cache';

function clean(id: string, d: Record<string, unknown>): Preset | null {
  if (d.active === false) return null;
  const fields: PresetField[] = (Array.isArray(d.fields) ? d.fields : [])
    .map((f: unknown) => {
      const o = (f && typeof f === 'object' ? f : {}) as Record<string, unknown>;
      const name = typeof o.name === 'string' ? o.name.trim() : '';
      return { name, type: o.type === 'text' ? 'text' : 'number', unit: typeof o.unit === 'string' ? o.unit.trim() : '' } as PresetField;
    })
    .filter((f) => f.name);
  const kind = d.kind === 'text' ? 'text' : 'inputs';
  const text = kind === 'text' && typeof d.text === 'string' ? d.text.replace(/\r\n/g, '\n').replace(/\s+$/, '') : '';
  if (kind === 'text' ? !text : !fields.length) return null;
  return {
    id,
    title: typeof d.title === 'string' && d.title.trim() ? d.title.trim() : 'Preset',
    group: typeof d.group === 'string' && d.group.trim() ? d.group.trim() : 'General',
    kind,
    text,
    fields,
    stamp: d.stamp !== false,
    order: typeof d.order === 'number' ? d.order : 9999,
  };
}
const sortPresets = (l: Preset[]) => l.sort((a, b) => a.group.localeCompare(b.group) || a.order - b.order || a.title.localeCompare(b.title));

/** Live presets; shows the last copy kept on the phone straight away (works offline). */
export function listenPresets(onList: (l: Preset[]) => void, onError: (e: Error) => void): () => void {
  let stop: (() => void) | null = null, done = false;
  AsyncStorage.getItem(CACHE).then((raw) => { if (raw && !done) { try { onList(JSON.parse(raw)); } catch { /* ignore */ } } });
  (async () => {
    try { if (!mainAuth.currentUser) await signInAnonymously(mainAuth); } catch (e) { console.warn('[presets] sign-in failed', e); }
    if (done) return;
    stop = onSnapshot(query(collection(mainDb, COLLECTION_PRESETS)), (snap) => {
      const list = sortPresets(snap.docs.map((d) => clean(d.id, d.data())).filter((p): p is Preset => !!p));
      AsyncStorage.setItem(CACHE, JSON.stringify(list)).catch(() => undefined);
      onList(list);
    }, (e) => onError(e));
  })();
  return () => { done = true; if (stop) stop(); };
}

/** Key of an input in the values map (inputs may share a name). */
export const fieldKey = (f: PresetField, i: number) => `${i}:${f.name}`;

/** Builds the message. Empty inputs stay as "…" so they are easy to spot. */
export const plainSummary = (p: Preset) => p.kind === 'text' && !p.fields.length
  ? p.text.replace(/[*_~`]/g, '').split('\n').map((l) => l.trim()).filter(Boolean).slice(1, 4).join(' · ') || 'Custom text'
  : p.fields.map((f) => f.name).join(' · ');

export function build(p: Preset, values: Record<string, string>, userName: string, now = new Date()): string {
  const lines: string[] = [];
  if (p.kind === 'text') {
    // {{Input name}} → the value typed for that input (first input with that name)
    const byName = new Map<string, string>();
    p.fields.forEach((f, i) => { const k = f.name.toLowerCase(); if (!byName.has(k)) byName.set(k, (values[fieldKey(f, i)] ?? '').trim()); });
    lines.push(p.text.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (all, name: string) => {
      const k = name.toLowerCase();
      return byName.has(k) ? byName.get(k) || '…' : all;
    }));
  } else lines.push(`*${p.title}*${p.group ? ' · ' + p.group : ''}`);
  if (p.kind !== 'text') p.fields.forEach((f, i) => {
    const v = (values[fieldKey(f, i)] ?? '').trim();
    lines.push(`${f.name}: ${v ? (f.type === 'number' ? `*${v}*` : v) : '…'}${v && f.unit ? ' ' + f.unit : ''}`);
  });
  if (p.stamp) {
    const date = now.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    if (p.kind === 'text') lines.push('');
    lines.push(`_${date} ${time} · ${userName}_`);
  }
  return lines.join('\n');
}
