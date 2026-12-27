// Right-side menu (the Kotlin navigation drawer): notifications, theme, log out.
import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Image, Modal, PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/theme';
import type { User } from '../data/users';

interface Props {
  open: boolean; user: User; notificationsOn: boolean;
  onClose: () => void; onToggleNotifications: () => void; onToggleTheme: () => void; onLogout: () => void;
}

export function SideMenu({ open, user, notificationsOn, onClose, onToggleNotifications, onToggleTheme, onLogout }: Props) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const panelW = Math.min(320, width * 0.82);
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(a, { toValue: open ? 1 : 0, duration: 220, useNativeDriver: true }).start(); }, [open, a]);
  // Swipe the menu to the right to close it; it follows the finger.
  const w = useRef(panelW); w.current = panelW;
  const close = useRef(onClose); close.current = onClose;
  const swipe = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => g.dx > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderMove: (_e, g) => a.setValue(Math.max(0, Math.min(1, 1 - g.dx / w.current))),
    onPanResponderRelease: (_e, g) => {
      if (g.dx > w.current * 0.3 || g.vx > 0.5) close.current();
      else Animated.spring(a, { toValue: 1, useNativeDriver: true, bounciness: 0 }).start();
    },
    onPanResponderTerminate: () => Animated.spring(a, { toValue: 1, useNativeDriver: true, bounciness: 0 }).start(),
  }), [a]);
  const initials = user.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  const Item = ({ icon, label, onPress, color }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; color?: string }) => (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.item, pressed && { backgroundColor: c.surfaceAlt }]}>
      <Ionicons name={icon} size={22} color={color ?? c.textSoft} />
      <Text style={[s.itemText, { color: color ?? c.text }]}>{label}</Text>
    </Pressable>
  );

  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View {...swipe.panHandlers} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(2,6,23,0.45)', opacity: a }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close menu" />
      </Animated.View>
      <Animated.View {...swipe.panHandlers} style={[s.panel, { width: panelW, backgroundColor: c.surface, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16,
        transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [panelW, 0] }) }] }]}>
        <View style={[s.header, { borderBottomColor: c.border }]}>
          <View style={[s.avatar, { backgroundColor: c.primary }]}><Text style={[s.avatarText, { color: c.onPrimary }]}>{initials}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={[s.name, { color: c.text }]} numberOfLines={1}>{user.name}</Text>
            <Text style={[s.sub, { color: c.textSoft }]}>Employee ID: {user.id}</Text>
          </View>
        </View>
        <Item icon={notificationsOn ? 'notifications-outline' : 'notifications-off-outline'}
          label={notificationsOn ? 'Notifications: ON' : 'Notifications: OFF'} onPress={onToggleNotifications} />
        <Item icon={c.dark ? 'sunny-outline' : 'moon-outline'} label={c.dark ? 'Switch to Light Mode' : 'Switch to Dark Mode'} onPress={onToggleTheme} />
        <View style={{ flex: 1 }} />
        <Item icon="log-out-outline" label="Log Out" onPress={onLogout} color={c.danger} />
        <View style={s.brand}>
          <Image source={require('../../assets/doghri-logo.png')} style={s.logo} resizeMode="contain" />
          <Text style={[s.brandText, { color: c.textFaint }]}>Doghri Chat · v2</Text>
        </View>
      </Animated.View>
    </Modal>
  );
}

const s = StyleSheet.create({
  panel: { position: 'absolute', right: 0, top: 0, bottom: 0, paddingHorizontal: 12, borderTopLeftRadius: 22, borderBottomLeftRadius: 22,
    shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 16, elevation: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, paddingBottom: 18, marginBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  avatar: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 17, fontWeight: '800' },
  name: { fontSize: 17, fontWeight: '700' },
  sub: { fontSize: 13, marginTop: 2 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 10, paddingVertical: 14, borderRadius: 12 },
  itemText: { fontSize: 16, fontWeight: '500' },
  brand: { alignItems: 'center', marginTop: 14, gap: 6 },
  logo: { width: 44, height: 48 },
  brandText: { fontSize: 12 },
});
