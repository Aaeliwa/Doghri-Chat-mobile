// Message presets: pick a template for a device, fill in the readings, check the preview,
// then put it in the message box or send it. A custom text preset with no inputs goes straight
// into the message box to edit by hand.
import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView, Modal, Pressable, ScrollView, SectionList, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/theme';
import { FormattedText } from './FormattedText';
import { build, fieldKey, plainSummary, Preset } from '../services/presets';

interface Props {
  visible: boolean;
  presets: Preset[];
  loaded: boolean;
  userName: string;
  onClose: () => void;
  onInsert: (text: string) => void;
  onSend: (text: string) => void;
}

export function PresetsSheet({ visible, presets, loaded, userName, onClose, onInsert, onSend }: Props) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<Preset | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});

  useEffect(() => { if (!visible) { setPicked(null); setValues({}); setSearch(''); } }, [visible]);

  const sections = useMemo(() => {
    const q = search.trim().toLowerCase();
    const groups = new Map<string, Preset[]>();
    presets.filter((p) => !q || `${p.title} ${p.group} ${p.fields.map((f) => f.name).join(' ')} ${p.text}`.toLowerCase().includes(q))
      .forEach((p) => { if (!groups.has(p.group)) groups.set(p.group, []); groups.get(p.group)!.push(p); });
    return [...groups.entries()].map(([title, data]) => ({ title, data }));
  }, [presets, search]);

  const fields = picked ? picked.fields.map((f, i) => ({ key: fieldKey(f, i), label: f.name, number: f.type === 'number', unit: f.unit })) : [];
  const choose = (p: Preset) => {
    if (p.kind === 'text' && !p.fields.length) { onInsert(build(p, {}, userName)); onClose(); return; }
    setPicked(p); setValues({});
  };
  const result = picked ? build(picked, values, userName) : '';
  const missing = fields.filter((f) => !(values[f.key] ?? '').trim()).length;

  const close = () => { onClose(); };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={() => (picked ? setPicked(null) : close())} statusBarTranslucent>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)' }]} onPress={close} accessibilityLabel="Close presets" />
      <KeyboardAvoidingView behavior="padding" style={s.avoid} pointerEvents="box-none">
        <View style={[s.sheet, { backgroundColor: c.bg, paddingBottom: insets.bottom + 12, maxHeight: '88%' }]}>
          <View style={[s.handle, { backgroundColor: c.borderStrong }]} />
          <View style={s.head}>
            {picked ? (
              <Pressable onPress={() => setPicked(null)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back to presets" style={s.headBtn}>
                <Ionicons name="chevron-back" size={24} color={c.text} />
              </Pressable>
            ) : <View style={[s.headIcon, { backgroundColor: c.primary }]}><Ionicons name="flask-outline" size={18} color={c.onPrimary} /></View>}
            <View style={{ flex: 1 }}>
              <Text style={[s.title, { color: c.text }]} numberOfLines={1}>{picked ? picked.title : 'Message presets'}</Text>
              <Text style={[s.sub, { color: c.textSoft }]} numberOfLines={1}>{picked ? picked.group : 'Readings from lab devices'}</Text>
            </View>
            <Pressable onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close" style={s.headBtn}>
              <Ionicons name="close" size={24} color={c.textSoft} />
            </Pressable>
          </View>

          {!picked ? (
            <>
              <View style={[s.search, { backgroundColor: c.surface, borderColor: c.border }]}>
                <Ionicons name="search" size={18} color={c.textFaint} />
                <TextInput value={search} onChangeText={setSearch} placeholder="Search device or test" placeholderTextColor={c.textFaint}
                  style={[s.searchInput, { color: c.text }]} accessibilityLabel="Search presets" />
              </View>
              {!loaded ? (
                <Text style={[s.empty, { color: c.textSoft }]}>Loading presets…</Text>
              ) : sections.length === 0 ? (
                <Text style={[s.empty, { color: c.textSoft }]}>{presets.length ? 'No preset matches your search.' : 'No presets yet. An admin can add them in ZOHR LAB WEB → Admin panel → Chat presets.'}</Text>
              ) : (
                <SectionList
                  sections={sections}
                  keyExtractor={(p) => p.id}
                  stickySectionHeadersEnabled={false}
                  keyboardShouldPersistTaps="handled"
                  renderSectionHeader={({ section }) => <Text style={[s.group, { color: c.textSoft }]}>{section.title}</Text>}
                  renderItem={({ item }) => (
                    <Pressable onPress={() => choose(item)} accessibilityRole="button"
                      style={({ pressed }) => [s.item, { backgroundColor: c.surface, borderColor: c.border }, pressed && { backgroundColor: c.surfaceAlt }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[s.itemTitle, { color: c.text }]} numberOfLines={1}>{item.title}</Text>
                        <Text style={[s.itemSub, { color: c.textFaint }]} numberOfLines={1}>
                          {plainSummary(item)}
                        </Text>
                      </View>
                      <Ionicons name={item.kind === 'text' && !item.fields.length ? 'create-outline' : 'chevron-forward'} size={18} color={c.textFaint} />
                    </Pressable>
                  )}
                  contentContainerStyle={{ paddingBottom: 8 }}
                />
              )}
            </>
          ) : (
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 8 }}>
              {fields.map((f, i) => (
                <View key={f.key} style={s.field}>
                  <Text style={[s.label, { color: c.textSoft }]}>{f.label}{f.unit ? <Text style={{ fontWeight: '400', color: c.textFaint }}>{` (${f.unit})`}</Text> : null}</Text>
                  <TextInput
                    value={values[f.key] ?? ''}
                    onChangeText={(v) => setValues((cur) => ({ ...cur, [f.key]: v }))}
                    keyboardType={f.number ? 'decimal-pad' : 'default'}
                    placeholder={f.number ? '0.00' : f.label}
                    placeholderTextColor={c.textFaint}
                    autoFocus={i === 0}
                    returnKeyType={i === fields.length - 1 ? 'done' : 'next'}
                    style={[s.input, { color: c.text, backgroundColor: c.surface, borderColor: c.border }]}
                    accessibilityLabel={f.label}
                  />
                </View>
              ))}
              <Text style={[s.label, { color: c.textSoft, marginTop: 6 }]}>Preview</Text>
              <View style={[s.preview, { backgroundColor: c.bubbleSelf }]}>
                <FormattedText text={result} style={{ color: c.bubbleSelfText, fontSize: 15, lineHeight: 21 }} codeBg="rgba(255,255,255,0.18)" />
              </View>
              {missing > 0 && <Text style={[s.hint, { color: c.editBannerText }]}>{missing} blank{missing === 1 ? '' : 's'} still empty (shown as …)</Text>}
              <View style={s.buttons}>
                <Pressable onPress={() => { onInsert(result); onClose(); }} accessibilityRole="button"
                  style={({ pressed }) => [s.btn, { borderColor: c.primary, backgroundColor: c.surface }, pressed && { opacity: 0.8 }]}>
                  <Ionicons name="create-outline" size={18} color={c.primary} />
                  <Text style={[s.btnText, { color: c.primary }]}>Put in message box</Text>
                </Pressable>
                <Pressable onPress={() => { onSend(result); onClose(); }} accessibilityRole="button"
                  style={({ pressed }) => [s.btn, { backgroundColor: c.primary, borderColor: c.primary }, pressed && { opacity: 0.85 }]}>
                  <Ionicons name="send" size={16} color={c.onPrimary} />
                  <Text style={[s.btnText, { color: c.onPrimary }]}>Send</Text>
                </Pressable>
              </View>
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  avoid: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 16, paddingTop: 8,
    shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 20, elevation: 20 },
  handle: { alignSelf: 'center', width: 42, height: 4, borderRadius: 2, marginBottom: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  headIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  headBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '800' },
  sub: { fontSize: 13 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, height: 44, marginBottom: 8 },
  searchInput: { flex: 1, fontSize: 15, height: '100%' },
  empty: { fontSize: 14, textAlign: 'center', paddingVertical: 28, paddingHorizontal: 12, lineHeight: 20 },
  group: { fontSize: 12, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase', marginTop: 12, marginBottom: 6 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, padding: 13, marginBottom: 7 },
  itemTitle: { fontSize: 15, fontWeight: '700' },
  itemSub: { fontSize: 12.5, marginTop: 2 },
  field: { marginBottom: 10 },
  label: { fontSize: 13, fontWeight: '700', marginBottom: 5 },
  input: { borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 13, height: 46, fontSize: 16 },
  preview: { borderRadius: 16, borderBottomRightRadius: 6, padding: 12 },
  hint: { fontSize: 12.5, marginTop: 6 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 14 },
  btn: { flex: 1, height: 48, borderRadius: 14, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  btnText: { fontSize: 15, fontWeight: '700' },
});
