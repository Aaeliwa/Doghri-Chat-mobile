// Reads a picked file as text (phone). UTF-16 files, which some instrument software exports,
// are decoded by hand; others as UTF-8.
import { File } from 'expo-file-system';
import type { DocumentPickerAsset } from 'expo-document-picker';

export async function readText(a: DocumentPickerAsset): Promise<string> {
  const file = new File(a.uri);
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
