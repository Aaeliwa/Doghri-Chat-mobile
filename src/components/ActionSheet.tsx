// Bottom sheet with the message options (long-press), like the Kotlin dialog.
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/theme';

export interface SheetAction { label: string; icon: keyof typeof Ionicons.glyphMap; onPress: () => void; danger?: boolean }

export function ActionSheet({ visible, title, actions, onClose }: { visible: boolean; title?: string; actions: SheetAction[]; onClose: () => void }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(2,6,23,0.4)' }]} onPress={onClose} accessibilityLabel="Close" />
      <View style={[s.sheet, { backgroundColor: c.surface, paddingBottom: insets.bottom + 10 }]}>
        <View style={[s.handle, { backgroundColor: c.border }]} />
        {title ? <Text style={[s.title, { color: c.textSoft }]} numberOfLines={2}>{title}</Text> : null}
        {actions.map((a) => (
          <Pressable key={a.label} onPress={() => { onClose(); setTimeout(a.onPress, 180); }} accessibilityRole="button"
            style={({ pressed }) => [s.row, pressed && { backgroundColor: c.surfaceAlt }]}>
            <Ionicons name={a.icon} size={22} color={a.danger ? c.danger : c.primary} />
            <Text style={[s.label, { color: a.danger ? c.danger : c.text }]}>{a.label}</Text>
          </Pressable>
        ))}
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 12, paddingTop: 8,
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 16, elevation: 16 },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 10 },
  title: { fontSize: 13, paddingHorizontal: 10, paddingBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 10, paddingVertical: 14, borderRadius: 12 },
  label: { fontSize: 16, fontWeight: '500' },
});
