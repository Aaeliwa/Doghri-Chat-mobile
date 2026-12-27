// One chat message. Copy collapses the bubble into a short "Copied" line that stays collapsed
// (so similar messages are not copied twice by mistake); tapping it shows the message again.
import React, { memo, useRef } from 'react';
import { Animated, LayoutAnimation, Platform, Pressable, StyleSheet, Text, UIManager, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { FormattedText } from './FormattedText';
import { sizeLabel } from '../services/files';
import { useTheme } from '../theme/theme';
import type { Message } from '../services/chat';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  try { UIManager.setLayoutAnimationEnabledExperimental(true); } catch { /* new architecture: already on */ }
}

const timeOf = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export interface BubbleProps {
  message: Message;
  self: boolean;
  firstOfGroup: boolean;
  editing: boolean;
  copied: boolean;
  onCopied: (id: string) => void;
  onExpand: (id: string) => void;
  onLongPress: (m: Message, copy: () => void) => void;
  onShare: (m: Message) => void;
  onEdit: (m: Message) => void;
  onDelete: (m: Message) => void;
}

function Bubble({ message, self, firstOfGroup, editing, copied, onCopied, onExpand, onLongPress, onShare, onEdit, onDelete }: BubbleProps) {
  const { c } = useTheme();
  const pulse = useRef(new Animated.Value(1)).current;

  const copy = async () => {
    await Clipboard.setStringAsync(message.text);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    LayoutAnimation.configureNext(LayoutAnimation.create(240, 'easeInEaseOut', 'opacity'));
    onCopied(message.id);
    Animated.sequence([
      Animated.timing(pulse, { toValue: 0.94, duration: 110, useNativeDriver: true }),
      Animated.spring(pulse, { toValue: 1, friction: 5, useNativeDriver: true }),
    ]).start();
  };
  const expand = () => {
    LayoutAnimation.configureNext(LayoutAnimation.create(260, 'easeInEaseOut', 'opacity'));
    onExpand(message.id);
  };
  const firstLine = message.text.split('\n')[0].replace(/[*_~`]/g, '');

  const bg = self ? c.bubbleSelf : c.bubbleOther;
  const fg = self ? c.bubbleSelfText : c.bubbleOtherText;
  const meta = self ? c.bubbleSelfMeta : c.bubbleOtherMeta;
  const iconColor = self ? c.bubbleSelfMeta : c.textSoft;

  return (
    <View style={[s.row, self ? s.rowSelf : s.rowOther, firstOfGroup && s.groupGap]}>
      <Animated.View style={{ transform: [{ scale: pulse }], maxWidth: '84%' }}>
        <Pressable
          onLongPress={() => { Haptics.selectionAsync().catch(() => undefined); onLongPress(message, copy); }}
          delayLongPress={320}
          accessibilityRole="text"
          accessibilityHint="Long-press for message options"
          style={[
            s.bubble,
            { backgroundColor: bg, shadowColor: c.shadow, borderColor: self ? 'transparent' : c.border },
            self ? s.bubbleSelf : s.bubbleOther,
            !firstOfGroup && (self ? s.joinSelf : s.joinOther),
            editing && { borderColor: c.editBannerText, borderWidth: 1.5 },
            copied && s.collapsed,
          ]}
        >
          {copied ? (
            <Pressable onPress={expand} style={s.copiedRow} accessibilityRole="button" accessibilityLabel="Copied message. Show it again" accessibilityLiveRegion="polite">
              <Ionicons name="checkmark-circle" size={18} color={self ? c.bubbleSelfText : c.ok} />
              <Text style={[s.copiedText, { color: fg }]}>Copied</Text>
              <Text style={[s.copiedPreview, { color: meta }]} numberOfLines={1}>{firstLine}</Text>
              <Ionicons name="chevron-down" size={15} color={meta} />
            </Pressable>
          ) : (
            <>
              {!self && firstOfGroup && (
                <Text style={[s.sender, { color: c.sender }]} numberOfLines={1}>{message.senderName || 'Colleague'}</Text>
              )}
              {message.file ? (
                <View style={[s.fileCard, { backgroundColor: self ? 'rgba(255,255,255,0.14)' : c.surfaceAlt }]} accessibilityLabel={`CSV file ${message.file.name}`}>
                  <View style={[s.fileIcon, { backgroundColor: self ? 'rgba(255,255,255,0.22)' : '#1D7A46' }]}>
                    <Ionicons name="document-text" size={22} color="#fff" />
                    <Text style={s.fileExt}>CSV</Text>
                  </View>
                  <View style={{ flexShrink: 1 }}>
                    <Text style={[s.fileName, { color: fg }]} numberOfLines={2}>{message.file.name}</Text>
                    <Text style={[s.fileSub, { color: meta }]}>{message.file.size ? sizeLabel(message.file.size) + ' · ' : ''}Open in ZOHR LAB WEB tools</Text>
                  </View>
                </View>
              ) : (
                <FormattedText text={message.text} style={[s.text, { color: fg }]} codeBg={c.codeBg} />
              )}
              <View style={s.footer}>
                <View style={s.actions}>
                  {!message.file && <IconBtn name="copy-outline" color={iconColor} label="Copy" onPress={copy} />}
                  {!message.file && <IconBtn name="logo-whatsapp" color={self ? c.bubbleSelfMeta : c.whatsapp} label="Share to WhatsApp" onPress={() => onShare(message)} />}
                  {self && !message.file && <IconBtn name="create-outline" color={iconColor} label="Edit" onPress={() => onEdit(message)} />}
                  {self && <IconBtn name="trash-outline" color={self ? '#FECACA' : c.danger} label="Delete" onPress={() => onDelete(message)} />}
                </View>
                <View style={s.metaRow}>
                  {message.isEdited && <Text style={[s.meta, { color: meta }]}>edited · </Text>}
                  <Text style={[s.meta, { color: meta }]}>{timeOf(message.timestamp)}</Text>
                  {self && <Ionicons name={message.pending ? 'time-outline' : 'checkmark-done'} size={13} color={meta} style={{ marginLeft: 3 }} />}
                </View>
              </View>
            </>
          )}
        </Pressable>
      </Animated.View>
    </View>
  );
}

function IconBtn({ name, color, label, onPress }: { name: keyof typeof Ionicons.glyphMap; color: string; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => [s.iconBtn, pressed && { opacity: 0.5 }]}>
      <Ionicons name={name} size={16} color={color} />
    </Pressable>
  );
}

export const MessageBubble = memo(Bubble);

const s = StyleSheet.create({
  fileCard: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, padding: 9, marginTop: 2, minWidth: 200 },
  fileIcon: { width: 42, height: 48, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  fileExt: { color: '#fff', fontSize: 9, fontWeight: '800', marginTop: -1 },
  fileName: { fontSize: 15, fontWeight: '700' },
  fileSub: { fontSize: 12, marginTop: 2 },
  row: { paddingHorizontal: 12, marginTop: 3 },
  groupGap: { marginTop: 10 },
  rowSelf: { alignItems: 'flex-end' },
  rowOther: { alignItems: 'flex-start' },
  bubble: {
    paddingHorizontal: 13, paddingTop: 8, paddingBottom: 6, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth,
    shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1.5,
  },
  bubbleSelf: { borderBottomRightRadius: 6 },
  bubbleOther: { borderBottomLeftRadius: 6 },
  joinSelf: { borderTopRightRadius: 6 },
  joinOther: { borderTopLeftRadius: 6 },
  collapsed: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 16 },
  copiedRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  copiedText: { fontSize: 14, fontWeight: '700' },
  copiedPreview: { fontSize: 13, flexShrink: 1, maxWidth: 170 },
  sender: { fontSize: 13, fontWeight: '700', marginBottom: 2 },
  text: { fontSize: 16, lineHeight: 22 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, gap: 12 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 2, marginLeft: -6 },
  iconBtn: { paddingHorizontal: 6, paddingVertical: 3 },
  metaRow: { flexDirection: 'row', alignItems: 'center' },
  meta: { fontSize: 11.5 },
});
