// Renders WhatsApp-style formatted text (*bold* _italic_ ~strike~ `code` ```block```).
import React from 'react';
import { Platform, StyleProp, Text, TextStyle } from 'react-native';
import { parse, Segment } from '../utils/format';

// Some Android phones (OnePlus, OPPO, realme…) use a system font whose bold and italic are
// wider than React Native measures, so a wrapped bold line pushes the last line out of the
// bubble. Naming the font explicitly makes the measured and drawn text match.
export const TEXT_FONT: TextStyle = Platform.OS === 'android' ? { fontFamily: 'Roboto' } : {};

export const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

export function segmentStyle(seg: Segment, codeBg: string, markerColor?: string): TextStyle {
  return {
    ...(seg.style.bold ? { fontWeight: '700' as const } : null),
    ...(seg.style.italic ? { fontStyle: 'italic' as const } : null),
    ...(seg.style.strike ? { textDecorationLine: 'line-through' as const } : null),
    ...(seg.style.mono ? { fontFamily: MONO, backgroundColor: codeBg, fontSize: 14 } : null),
    ...(seg.marker && markerColor ? { color: markerColor } : null),
  };
}

export function FormattedText({ text, style, codeBg, selectable }: {
  text: string; style?: StyleProp<TextStyle>; codeBg: string; selectable?: boolean;
}) {
  const segs = parse(text);
  return (
    <Text style={[TEXT_FONT, style]} selectable={selectable} textBreakStrategy="simple">
      {segs.map((s, i) => <Text key={i} style={segmentStyle(s, codeBg)}>{s.text}</Text>)}
    </Text>
  );
}
