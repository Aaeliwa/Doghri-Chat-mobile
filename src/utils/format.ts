// WhatsApp-style formatting: *bold*  _italic_  ~strikethrough~  `monospace`  ```block```
// Same patterns as the Kotlin WhatsAppFormatter / LiveMarkdownWatcher.

export interface Style { bold?: boolean; italic?: boolean; strike?: boolean; mono?: boolean; block?: boolean }
export interface Segment { text: string; style: Style; marker?: boolean }

// `lone` = the marker character must not touch the same character on either side
// (written without regex look-behind so it runs on every JavaScript engine).
type Rule = { re: RegExp; style: Style; inner: boolean; lone?: string };
const RULES: Rule[] = [
  { re: /```([\s\S]+?)```/g, style: { mono: true, block: true }, inner: false },
  { re: /`([^`\n]+)`/g, style: { mono: true }, inner: false, lone: '`' },
  { re: /\*([^*\n]+)\*/g, style: { bold: true }, inner: true, lone: '*' },
  { re: /_([^_\n]+)_/g, style: { italic: true }, inner: true, lone: '_' },
  { re: /~([^~\n]+)~/g, style: { strike: true }, inner: true, lone: '~' },
];

function find(rule: Rule, text: string): RegExpExecArray | null {
  rule.re.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = rule.re.exec(text))) {
    const end = m.index + m[0].length;
    if (!rule.lone || (text[m.index - 1] !== rule.lone && text[end] !== rule.lone)) return m;
    rule.re.lastIndex = m.index + 1;
  }
  return null;
}

/**
 * Splits text into styled segments. With keepMarkers the * _ ~ ` characters stay in the
 * output (flagged marker: true) so the text is unchanged — used for live styling while typing.
 */
export function parse(text: string, keepMarkers = false, base: Style = {}): Segment[] {
  if (!text) return [];
  let best: { idx: number; m: RegExpExecArray; rule: Rule } | null = null;
  for (const rule of RULES) {
    const m = find(rule, text);
    if (m && (best === null || m.index < best.idx)) best = { idx: m.index, m, rule };
  }
  if (!best) return [{ text, style: base }];
  const { m, rule } = best;
  const before = text.slice(0, m.index);
  const after = text.slice(m.index + m[0].length);
  const inner = m[1];
  const marker = m[0].slice(0, m[0].indexOf(inner));
  const style = { ...base, ...rule.style };
  const out: Segment[] = [];
  if (before) out.push({ text: before, style: base });
  if (keepMarkers) out.push({ text: marker, style: base, marker: true });
  if (rule.inner) out.push(...parse(inner, keepMarkers, style));
  else out.push({ text: inner, style });
  if (keepMarkers) out.push({ text: marker, style: base, marker: true });
  out.push(...parse(after, keepMarkers, base));
  return out;
}

/** Plain text without the formatting markers (for notifications). */
export const plain = (text: string): string => parse(text).map((s) => s.text).join('');

export type Format = 'bold' | 'italic' | 'strike' | 'mono';
export const MARKERS: Record<Format, string> = { bold: '*', italic: '_', strike: '~', mono: '`' };

/**
 * Wraps text[start..end) in the format's markers, or removes them if the selection is
 * already wrapped. Returns the new text and the new selection (still around the same words).
 */
export function toggleFormat(text: string, start: number, end: number, f: Format) {
  const mk = MARKERS[f];
  let s = Math.min(start, end), e = Math.max(start, end);
  // keep spaces outside the markers (WhatsApp does the same)
  while (s < e && /\s/.test(text[s])) s++;
  while (e > s && /\s/.test(text[e - 1])) e--;
  if (s === e) return { text, selection: { start, end } };
  const sel = text.slice(s, e);
  // already wrapped just outside the selection?
  if (text.slice(s - mk.length, s) === mk && text.slice(e, e + mk.length) === mk) {
    const t = text.slice(0, s - mk.length) + sel + text.slice(e + mk.length);
    return { text: t, selection: { start: s - mk.length, end: e - mk.length } };
  }
  // selection includes the markers?
  if (sel.length > 2 * mk.length && sel.startsWith(mk) && sel.endsWith(mk)) {
    const innerText = sel.slice(mk.length, sel.length - mk.length);
    return { text: text.slice(0, s) + innerText + text.slice(e), selection: { start: s, end: s + innerText.length } };
  }
  const t = text.slice(0, s) + mk + sel + mk + text.slice(e);
  return { text: t, selection: { start: s + mk.length, end: e + mk.length } };
}
