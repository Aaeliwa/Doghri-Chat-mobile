// Reads a picked file as text (web). UTF-16 and UTF-8 files are both decoded.
import type { DocumentPickerAsset } from 'expo-document-picker';

export async function readText(a: DocumentPickerAsset): Promise<string> {
  const buf = a.file ? await a.file.arrayBuffer() : await (await fetch(a.uri)).arrayBuffer();
  const b = new Uint8Array(buf);
  const enc = b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : b[0] === 0xfe && b[1] === 0xff ? 'utf-16be' : 'utf-8';
  return new TextDecoder(enc).decode(buf).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}
