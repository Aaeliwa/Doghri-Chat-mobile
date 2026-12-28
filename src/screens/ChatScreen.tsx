// The team chat (Kotlin ChatActivity): live messages, send, edit, delete, copy, share,
// side menu (notifications, theme, log out) and refresh.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, AppState, FlatList, Image, Keyboard, KeyboardAvoidingView, Linking, PanResponder, Platform, Pressable, Share, StyleSheet, Text, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/theme';
import { useToast } from '../components/Toast';
import { MessageBubble } from '../components/MessageBubble';
import { Composer, ComposerHandle } from '../components/Composer';
import { SideMenu } from '../components/SideMenu';
import { ActionSheet, SheetAction } from '../components/ActionSheet';
import { PresetsSheet } from '../components/PresetsSheet';
import { listenPresets, Preset } from '../services/presets';
import { pickCsvFiles, sendCsvFile } from '../services/files';
import type { User } from '../data/users';
import {
  currentUid, deleteMessage, editMessage, ensureAuth, listenToMessages, Message, sendMessage,
} from '../services/chat';
import {
  isMine, notifyMessage, requestPermission, startBackgroundChecks, stopBackgroundChecks,
} from '../services/notifications';
import { getCopiedIds, getNotificationsEnabled, setCopiedIds, setLastSeen, setNotificationsEnabled } from '../storage/prefs';

type Row = { kind: 'msg'; m: Message; first: boolean } | { kind: 'day'; key: string; label: string };

const dayLabel = (ms: number) => {
  const d = new Date(ms), now = new Date();
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return 'Today';
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
};

export function ChatScreen({ user, onLogout }: { user: User; onLogout: () => void }) {
  const { c, toggle } = useTheme();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const composer = useRef<ComposerHandle>(null);

  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [uid, setUid] = useState<string | null>(currentUid());
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Message | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  // Swipe left from the right edge opens the menu, like the Kotlin app's drawer.
  // A thin strip on the right edge, above the message list, owns the swipe. (Taking the
  // touch from the list in the capture phase didn't work on Android: the native list keeps it.)
  const edgeSwipe = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderRelease: (_e, g) => { if (g.dx < -30 || g.vx < -0.3) setMenuOpen(true); },
    onPanResponderTerminationRequest: () => false,
  }), []);
  // Android draws the app behind the navigation buttons (edge-to-edge) and doesn't resize the
  // window for the keyboard, so the space under the message box is set here: the keyboard's
  // height while it is open, else the navigation bar's height.
  const [kb, setKb] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const a = Keyboard.addListener('keyboardDidShow', (e) => setKb(e.endCoordinates.height));
    const b = Keyboard.addListener('keyboardDidHide', () => setKb(0));
    return () => { a.remove(); b.remove(); };
  }, []);
  const bottomPad = Platform.OS === 'android' ? (kb > 0 ? kb : insets.bottom + 6) : Math.max(insets.bottom, 8);
  const [notifOn, setNotifOn] = useState(true);
  const [sheet, setSheet] = useState<{ title: string; actions: SheetAction[] } | null>(null);
  const [listenKey, setListenKey] = useState(0);
  const [presets, setPresets] = useState<Preset[]>([]);
  const [presetsLoaded, setPresetsLoaded] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [copiedIds, setCopied] = useState<Set<string>>(new Set());
  useEffect(() => { getCopiedIds().then((l) => setCopied(new Set(l))); }, []);
  const onCopied = useCallback((id: string) => setCopied((cur) => { const n = new Set(cur); n.add(id); setCopiedIds([...n]); return n; }), []);
  const onExpand = useCallback((id: string) => setCopied((cur) => { const n = new Set(cur); n.delete(id); setCopiedIds([...n]); return n; }), []);

  const appActive = useRef(AppState.currentState === 'active');
  const seenIds = useRef<Set<string> | null>(null);
  const latest = useRef<Message[]>([]);

  // ---- notifications setting / permission / background checks
  useEffect(() => {
    (async () => {
      const on = await getNotificationsEnabled();
      setNotifOn(on);
      if (on) { await requestPermission(); await startBackgroundChecks(); }
    })();
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      appActive.current = st === 'active';
      if (st === 'active' && latest.current.length) setLastSeen(latest.current[latest.current.length - 1].timestamp);
    });
    return () => sub.remove();
  }, []);

  // ---- message presets (managed in the ZOHR LAB WEB admin panel)
  useEffect(() => listenPresets(
    (l) => { setPresets(l); setPresetsLoaded(true); },
    (e) => { setPresetsLoaded(true); console.warn('[presets]', e); },
  ), []);

  // ---- live messages
  useEffect(() => {
    let stop: (() => void) | null = null;
    let cancelled = false;
    setLoading(true);
    seenIds.current = null;
    ensureAuth().then((id) => {
      if (cancelled) return;
      setUid(id);
      stop = listenToMessages(
        (list) => {
          setLoading(false);
          const prev = seenIds.current;
          if (prev) {
            // notify about new messages from others when the chat is not on screen
            if (!appActive.current) {
              list.filter((m) => !prev.has(m.id) && !m.pending && !isMine(m, user.id, id))
                .forEach((m) => notifyMessage(m.senderName, m.text));
            }
          }
          seenIds.current = new Set(list.map((m) => m.id));
          latest.current = list;
          if (appActive.current && list.length) setLastSeen(list[list.length - 1].timestamp);
          setMessages(list);
        },
        (e) => { setLoading(false); toast('Firestore: ' + (e.message || 'could not load messages')); },
      );
    });
    return () => { cancelled = true; if (stop) stop(); };
  }, [listenKey, user.id, toast]);

  const mine = useCallback((m: Message) => isMine(m, user.id, uid), [user.id, uid]);

  // newest first for the inverted list, with day separators and sender grouping
  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i], prev = messages[i - 1];
      const newDay = !prev || new Date(prev.timestamp).toDateString() !== new Date(m.timestamp).toDateString();
      const first = newDay || !prev || prev.userId !== m.userId || m.timestamp - prev.timestamp > 5 * 60 * 1000;
      out.push({ kind: 'msg', m, first });
      if (newDay) out.push({ kind: 'day', key: 'day-' + new Date(m.timestamp).toDateString(), label: dayLabel(m.timestamp) });
    }
    return out;
  }, [messages]);

  // ---- actions
  const share = useCallback(async (m: Message) => {
    const url = 'whatsapp://send?text=' + encodeURIComponent(m.text);
    try {
      if (await Linking.canOpenURL(url)) { await Linking.openURL(url); return; }
    } catch { /* fall back to the share sheet */ }
    Share.share({ message: m.text }).catch(() => undefined);
  }, []);

  const startEdit = useCallback((m: Message) => {
    setEditing(m);
    composer.current?.setText(m.text);
    setTimeout(() => composer.current?.focus(), 50);
  }, []);
  const cancelEdit = useCallback(() => { setEditing(null); composer.current?.setText(''); }, []);

  const confirmDelete = useCallback((m: Message) => {
    Alert.alert('Delete message?', 'Are you sure you want to delete this message? It will be removed for all participants.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await deleteMessage(m.id, m.file?.id);
            toast('Message deleted');
            setEditing((cur) => { if (cur?.id === m.id) { composer.current?.setText(''); return null; } return cur; });
          } catch (e) { toast('Delete failed: ' + ((e as Error).message || 'unknown error')); }
        },
      },
    ]);
  }, [toast]);

  const openOptions = useCallback((m: Message, copy: () => void) => {
    const self = mine(m);
    if (m.file) {
      const name = m.file.name;
      setSheet({ title: name, actions: [
        { label: 'Copy File Name', icon: 'copy-outline', onPress: () => { Clipboard.setStringAsync(name).then(() => toast('File name copied')).catch(() => undefined); } },
        ...(self ? [{ label: 'Delete File', icon: 'trash-outline', onPress: () => confirmDelete(m), danger: true } as SheetAction] : []),
      ] });
      return;
    }
    const actions: SheetAction[] = self
      ? [
        { label: 'Edit Message', icon: 'create-outline', onPress: () => startEdit(m) },
        { label: 'Delete Message', icon: 'trash-outline', onPress: () => confirmDelete(m), danger: true },
        { label: 'Copy Text', icon: 'copy-outline', onPress: copy },
        { label: 'Share to WhatsApp', icon: 'logo-whatsapp', onPress: () => share(m) },
      ]
      : [
        { label: 'Copy Text', icon: 'copy-outline', onPress: copy },
        { label: 'Share to WhatsApp', icon: 'logo-whatsapp', onPress: () => share(m) },
      ];
    setSheet({ title: 'Message options', actions });
  }, [mine, startEdit, confirmDelete, share, toast]);

  // ---- CSV attachments: several files at once, each sent as its own message
  const [attaching, setAttaching] = useState(false);
  const attach = useCallback(async () => {
    setAttaching(true);
    try {
      const { files, skipped } = await pickCsvFiles();
      const senderId = currentUid() ?? uid ?? String(user.id);
      let sent = 0;
      const failed: string[] = [];
      for (const f of files) {
        try { await sendCsvFile(f, senderId, user.name, currentUid()); sent++; }
        catch (e) { failed.push(`${f.name}: ${(e as Error).message || 'send failed'}`); }
      }
      const notes = [...skipped, ...failed];
      if (sent) toast(`${sent} file${sent === 1 ? '' : 's'} sent`);
      if (notes.length) Alert.alert(sent ? 'Some files were not sent' : 'No files sent', notes.join('\n'));
    } catch (e) {
      toast('Could not open files: ' + ((e as Error).message || 'unknown error'));
    } finally {
      setAttaching(false);
    }
  }, [uid, user, toast]);

  const onSend = useCallback(async (text: string) => {
    setBusy(true);
    try {
      if (editing) {
        await editMessage(editing.id, text);
        setEditing(null);
        composer.current?.setText('');
        toast('Message updated');
      } else {
        const senderId = currentUid() ?? uid ?? String(user.id);
        composer.current?.setText('');
        await sendMessage(text, senderId, user.name);
      }
    } catch (e) {
      if (!editing) composer.current?.setText(text); // give the text back
      toast((editing ? 'Edit failed: ' : 'Send failed: ') + ((e as Error).message || 'unknown error'));
    } finally {
      setBusy(false);
    }
  }, [editing, uid, user, toast]);

  const toggleNotifications = async () => {
    if (notifOn) {
      await setNotificationsEnabled(false); setNotifOn(false); toast('Notifications muted');
      await stopBackgroundChecks();
    } else {
      const ok = await requestPermission();
      if (!ok) { toast('Notification permission denied'); return; }
      await setNotificationsEnabled(true); setNotifOn(true); toast('Notifications enabled');
      await startBackgroundChecks();
    }
  };

  const confirmLogout = () => {
    setMenuOpen(false);
    Alert.alert('Log Out', 'Are you sure you want to log out of Doghri Chat?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: onLogout },
    ]);
  };

  const count = messages.length;

  return (
    <View style={[s.root, { backgroundColor: c.bg }]}>
      {/* header */}
      <View style={[s.header, { paddingTop: insets.top + 8, backgroundColor: c.brand, borderBottomColor: c.gold }]}>
        <Image source={require('../../assets/doghri-logo.png')} style={s.headerLogo} resizeMode="contain" />
        <View style={{ flex: 1 }}>
          <Text style={[s.headerTitle, { color: c.onBrand }]} numberOfLines={1}>{user.name}</Text>
          <View style={s.statusRow}>
            <View style={[s.dot, { backgroundColor: '#4ADE80' }]} />
            <Text style={[s.headerSub, { color: c.onBrandSoft }]}>Online · {count ? `${count} messages` : 'No messages yet'}</Text>
          </View>
        </View>
        <Pressable onPress={() => { setListenKey((k) => k + 1); toast('Refreshed chat'); }} hitSlop={8} accessibilityRole="button" accessibilityLabel="Refresh"
          style={({ pressed }) => [s.headerBtn, pressed && { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
          <Ionicons name="refresh" size={22} color={c.onBrand} />
        </Pressable>
        <Pressable onPress={() => setMenuOpen(true)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Menu"
          style={({ pressed }) => [s.headerBtn, pressed && { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
          <Ionicons name="menu" size={24} color={c.onBrand} />
        </Pressable>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} enabled={Platform.OS === 'ios'}>
        {loading ? (
          <View style={s.center}><ActivityIndicator color={c.primary} size="large" /><Text style={[s.centerText, { color: c.textSoft }]}>Loading messages…</Text></View>
        ) : count === 0 ? (
          <View style={s.center}>
            <View style={[s.emptyIcon, { backgroundColor: c.surface }]}><Ionicons name="chatbubbles-outline" size={40} color={c.primary} /></View>
            <Text style={[s.emptyTitle, { color: c.text }]}>No messages yet</Text>
            <Text style={[s.centerText, { color: c.textSoft }]}>Say hello to the team 👋</Text>
          </View>
        ) : (
          <FlatList
            inverted
            data={rows}
            keyExtractor={(r) => (r.kind === 'msg' ? r.m.id : r.key)}
            extraData={copiedIds}
            renderItem={({ item }) => item.kind === 'day' ? (
              <View style={s.dayWrap}><Text style={[s.day, { color: c.textSoft, backgroundColor: c.surface, borderColor: c.border }]}>{item.label}</Text></View>
            ) : (
              <MessageBubble message={item.m} self={mine(item.m)} firstOfGroup={item.first} editing={editing?.id === item.m.id}
                copied={copiedIds.has(item.m.id)} onCopied={onCopied} onExpand={onExpand}
                onLongPress={openOptions} onShare={share} onEdit={startEdit} onDelete={confirmDelete} />
            )}
            contentContainerStyle={{ paddingVertical: 10 }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            initialNumToRender={24}
            windowSize={11}
          />
        )}
        <View style={{ position: 'absolute', top: 0, right: 0, bottom: 90, width: 22 }} {...edgeSwipe.panHandlers} />
        <View style={{ paddingBottom: bottomPad, backgroundColor: c.surface }}>
          <Composer ref={composer} editingText={editing ? editing.text : null} busy={busy} onSend={onSend} onCancelEdit={cancelEdit}
            onPresets={() => setPresetsOpen(true)} onAttach={attach} attaching={attaching} />
        </View>
      </KeyboardAvoidingView>

      <SideMenu open={menuOpen} user={user} notificationsOn={notifOn} onClose={() => setMenuOpen(false)}
        onToggleNotifications={toggleNotifications} onToggleTheme={toggle} onLogout={confirmLogout} />
      <PresetsSheet visible={presetsOpen} presets={presets} loaded={presetsLoaded} userName={user.name}
        onClose={() => setPresetsOpen(false)}
        onInsert={(t) => { if (editing) cancelEdit(); composer.current?.setText(t); setTimeout(() => composer.current?.focus(), 300); }}
        onSend={(t) => { if (editing) cancelEdit(); onSend(t); }} />
      <ActionSheet visible={!!sheet} title={sheet?.title} actions={sheet?.actions ?? []} onClose={() => setSheet(null)} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 10, borderBottomWidth: 3,
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2, zIndex: 2 },
  headerLogo: { width: 38, height: 41 },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 1 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  headerSub: { fontSize: 13 },
  headerBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 },
  centerText: { fontSize: 15 },
  emptyIcon: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  emptyTitle: { fontSize: 18, fontWeight: '700' },
  dayWrap: { alignItems: 'center', marginVertical: 10 },
  day: { fontSize: 12, fontWeight: '600', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
});
