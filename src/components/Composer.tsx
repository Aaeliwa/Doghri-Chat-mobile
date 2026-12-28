// Message box. Selecting text shows a WhatsApp-style formatting bar (Bold, Italic,
// Strikethrough, Monospace); the markers are shown dimmed while typing, as before.
import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native';
import type { TextInputInstance, TextInputSelectionChangeEvent } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme/theme';
import { parse, toggleFormat, Format } from '../utils/format';
import { segmentStyle, MONO, TEXT_FONT } from './FormattedText';

type Sel = { start: number; end: number };

export interface ComposerHandle { setText: (t: string) => void; focus: () => void }

interface Props {
  editingText: string | null;      // original text when editing a message
  busy: boolean;
  onSend: (text: string) => void;
  onCancelEdit: () => void;
  onPresets: () => void;
  onAttach: () => void;
  attaching?: boolean;
}

const FORMATS: { f: Format; label: string; style: object; a11y: string }[] = [
  { f: 'bold', label: 'B', style: { fontWeight: '800' }, a11y: 'Bold' },
  { f: 'italic', label: 'I', style: { fontStyle: 'italic', fontWeight: '600' }, a11y: 'Italic' },
  { f: 'strike', label: 'S', style: { textDecorationLine: 'line-through', fontWeight: '600' }, a11y: 'Strikethrough' },
  { f: 'mono', label: '</>', style: { fontFamily: MONO, fontSize: 13 }, a11y: 'Monospace' },
];

export const Composer = forwardRef<ComposerHandle, Props>(function Composer({ editingText, busy, onSend, onCancelEdit, onPresets, onAttach, attaching }, ref) {
  const { c } = useTheme();
  const input = useRef<TextInputInstance>(null);
  const [text, setText] = useState('');
  const [sel, setSel] = useState<Sel>({ start: 0, end: 0 });
  const [forcedSel, setForcedSel] = useState<Sel | undefined>(undefined);
  const bar = useRef(new Animated.Value(0)).current;
  const hasSelection = sel.end > sel.start && text.slice(sel.start, sel.end).trim().length > 0;

  React.useEffect(() => {
    Animated.spring(bar, { toValue: hasSelection ? 1 : 0, friction: 8, tension: 90, useNativeDriver: true }).start();
  }, [hasSelection, bar]);

  const onSelectionChange = (e: TextInputSelectionChangeEvent) => {
    setSel(e.nativeEvent.selection);
    if (forcedSel) setForcedSel(undefined); // hand the selection back to the user
  };

  const apply = (f: Format) => {
    const r = toggleFormat(text, sel.start, sel.end, f);
    Haptics.selectionAsync().catch(() => undefined);
    setText(r.text);
    setSel(r.selection);
    setForcedSel(r.selection);
  };

  const send = () => {
    const t = text.trim();
    if (!t || busy) return;
    onSend(t);
  };
  // the parent fills the box (editing) and clears it after a successful send / edit
  useImperativeHandle(ref, () => ({
    setText: (t: string) => { setText(t); setSel({ start: t.length, end: t.length }); setForcedSel({ start: t.length, end: t.length }); },
    focus: () => input.current?.focus(),
  }), []);

  const segs = parse(text, true);
  const canSend = text.trim().length > 0 && !busy;

  return (
    <View style={[s.wrap, { backgroundColor: c.surface, borderTopColor: c.border }]}>
      {editingText !== null && (
        <View style={[s.editBanner, { backgroundColor: c.editBanner }]}>
          <Ionicons name="create-outline" size={18} color={c.editBannerText} />
          <View style={{ flex: 1 }}>
            <Text style={[s.editTitle, { color: c.editBannerText }]}>Editing message</Text>
            <Text style={[s.editOrig, { color: c.editBannerText }]} numberOfLines={1}>{editingText}</Text>
          </View>
          <Pressable onPress={onCancelEdit} hitSlop={10} accessibilityRole="button" accessibilityLabel="Cancel editing">
            <Ionicons name="close" size={20} color={c.editBannerText} />
          </Pressable>
        </View>
      )}

      <Animated.View
        pointerEvents={hasSelection ? 'auto' : 'none'}
        style={[s.toolbar, { backgroundColor: c.dark ? '#24324D' : '#0F172A', opacity: bar,
          transform: [{ translateY: bar.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }, { scale: bar.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }]}
        accessibilityElementsHidden={!hasSelection}
      >
        {FORMATS.map(({ f, label, style, a11y }) => (
          <Pressable key={f} onPress={() => apply(f)} accessibilityRole="button" accessibilityLabel={a11y}
            style={({ pressed }) => [s.fmtBtn, pressed && { backgroundColor: 'rgba(255,255,255,0.14)' }]}>
            <Text style={[s.fmtText, style]}>{label}</Text>
          </Pressable>
        ))}
      </Animated.View>

      <View style={s.row}>
        <Pressable onPress={onPresets} accessibilityRole="button" accessibilityLabel="Message presets"
          style={({ pressed }) => [s.presetBtn, { backgroundColor: c.input, borderColor: c.border }, pressed && { backgroundColor: c.bgSoft }]}>
          <Ionicons name="flask-outline" size={21} color={c.primary} />
        </Pressable>
        <View style={[s.inputBox, { backgroundColor: c.input, borderColor: c.border }]}>
          <TextInput
            ref={input}
            multiline
            placeholder="Type or paste message here…"
            placeholderTextColor={c.textFaint}
            onChangeText={setText}
            onSelectionChange={onSelectionChange}
            selection={forcedSel}
            style={[TEXT_FONT, s.input, { color: c.text }]}
            textAlignVertical="center"
            accessibilityLabel="Message"
          >
            {segs.map((sg, i) => <Text key={i} style={segmentStyle(sg, c.codeBg, c.textFaint)}>{sg.text}</Text>)}
          </TextInput>
          {editingText === null && (
            <Pressable onPress={onAttach} disabled={attaching} hitSlop={8} accessibilityRole="button" accessibilityLabel="Attach CSV files"
              style={({ pressed }) => [s.attach, pressed && { opacity: 0.5 }]}>
              {attaching ? <ActivityIndicator size="small" color={c.primary} /> : <Ionicons name="attach" size={24} color={c.textSoft} style={{ transform: [{ rotate: '45deg' }] }} />}
            </Pressable>
          )}
        </View>
        <Pressable
          onPress={send}
          disabled={!canSend}
          accessibilityRole="button"
          accessibilityLabel={editingText !== null ? 'Save edit' : 'Send'}
          style={({ pressed }) => [s.send, { backgroundColor: canSend ? c.primary : c.border }, pressed && { transform: [{ scale: 0.93 }] }]}
        >
          {busy ? <ActivityIndicator color={c.onPrimary} size="small" />
            : <Ionicons name={editingText !== null ? 'checkmark' : 'send'} size={20} color={canSend ? c.onPrimary : c.textFaint} style={editingText === null ? { marginLeft: 3 } : undefined} />}
        </Pressable>
      </View>
    </View>
  );
});

const s = StyleSheet.create({
  wrap: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8, paddingHorizontal: 10 },
  editBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 8 },
  editTitle: { fontSize: 12, fontWeight: '700' },
  editOrig: { fontSize: 13, opacity: 0.85 },
  toolbar: { position: 'absolute', top: -46, left: 64, flexDirection: 'row', borderRadius: 12, padding: 4, gap: 2, zIndex: 5,
    shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 6 },
  fmtBtn: { minWidth: 44, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  fmtText: { color: '#fff', fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  inputBox: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, paddingLeft: 14, paddingRight: 6, minHeight: 44 },
  attach: { width: 34, height: 42, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minWidth: 0,  fontSize: 16, lineHeight: 21, maxHeight: 140, paddingTop: 11, paddingBottom: 11 },
  presetBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
