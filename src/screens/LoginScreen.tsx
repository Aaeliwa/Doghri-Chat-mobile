// Payroll ID + password sign-in (same accounts and password rule as the Kotlin app).
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { TextInputInstance } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/theme';
import { attemptLogin, User } from '../data/users';

export function LoginScreen({ onLogin }: { onLogin: (u: User) => void }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pwRef = useRef<TextInputInstance>(null);
  const errTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (errTimer.current) clearTimeout(errTimer.current); }, []);

  const fail = (msg: string) => {
    setError(msg);
    if (errTimer.current) clearTimeout(errTimer.current);
    errTimer.current = setTimeout(() => setError(''), 3500);
  };
  const submit = () => {
    const r = attemptLogin(id, pw);
    if (!r.ok) { fail(r.error); if (r.error.startsWith('Invalid ID')) { setPw(''); pwRef.current?.focus(); } return; }
    setBusy(true);
    onLogin(r.user);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior="padding">
      <ScrollView contentContainerStyle={[s.scroll, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <View style={s.brand}>
          <View style={[s.logoWrap, { backgroundColor: c.surface, shadowColor: c.shadow }]}>
            <Image source={require('../../assets/doghri-logo.png')} style={s.logo} resizeMode="contain" accessibilityIgnoresInvertColors />
          </View>
          <Text style={[s.title, { color: c.text }]}>Doghri Chat Mobile</Text>
          <Text style={[s.subtitle, { color: c.textSoft }]}>Access your messages on mobile</Text>
        </View>

        <View style={[s.card, { backgroundColor: c.surface, borderColor: c.border, shadowColor: c.shadow }]}>
          <Text style={[s.label, { color: c.textSoft }]}>Payroll ID</Text>
          <View style={[s.field, { backgroundColor: c.input, borderColor: c.border }]}>
            <Ionicons name="person-outline" size={20} color={c.textFaint} />
            <TextInput value={id} onChangeText={setId} placeholder="e.g. 10740" placeholderTextColor={c.textFaint} keyboardType="number-pad"
              returnKeyType="next" onSubmitEditing={() => pwRef.current?.focus()} style={[s.input, { color: c.text }]} accessibilityLabel="Payroll ID" maxLength={10} />
          </View>
          <Text style={[s.label, { color: c.textSoft, marginTop: 14 }]}>Password</Text>
          <View style={[s.field, { backgroundColor: c.input, borderColor: c.border }]}>
            <Ionicons name="lock-closed-outline" size={20} color={c.textFaint} />
            <TextInput ref={pwRef} value={pw} onChangeText={setPw} placeholder="Password" placeholderTextColor={c.textFaint} secureTextEntry={!show}
              autoCapitalize="none" autoCorrect={false} returnKeyType="go" onSubmitEditing={submit} style={[s.input, { color: c.text }]} accessibilityLabel="Password" />
            <Pressable onPress={() => setShow((v) => !v)} hitSlop={10} accessibilityRole="button" accessibilityLabel={show ? 'Hide password' : 'Show password'}>
              <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={20} color={c.textFaint} />
            </Pressable>
          </View>
          {error ? (
            <View style={[s.error, { backgroundColor: c.dangerSoft }]} accessibilityLiveRegion="assertive">
              <Ionicons name="alert-circle" size={18} color={c.danger} />
              <Text style={[s.errorText, { color: c.danger }]}>{error}</Text>
            </View>
          ) : null}
          <Pressable onPress={submit} disabled={busy} accessibilityRole="button"
            style={({ pressed }) => [s.button, { backgroundColor: c.primary }, pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] }]}>
            {busy ? <ActivityIndicator color={c.onPrimary} /> : <><Ionicons name="lock-open-outline" size={20} color={c.onPrimary} /><Text style={[s.buttonText, { color: c.onPrimary }]}>Unlock Chat</Text></>}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  scroll: { flexGrow: 1, paddingHorizontal: 22, justifyContent: 'center' },
  brand: { alignItems: 'center', marginBottom: 26 },
  logoWrap: { width: 112, height: 112, borderRadius: 32, alignItems: 'center', justifyContent: 'center', shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 4 },
  logo: { width: 86, height: 92 },
  title: { fontSize: 26, fontWeight: '800', marginTop: 18, letterSpacing: -0.3 },
  subtitle: { fontSize: 15, marginTop: 4 },
  card: { borderRadius: 22, padding: 20, borderWidth: StyleSheet.hairlineWidth, shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 3 },
  label: { fontSize: 13, fontWeight: '700', marginBottom: 6 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, height: 52 },
  input: { flex: 1, minWidth: 0, fontSize: 16, height: '100%' },
  error: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, padding: 10, marginTop: 14 },
  errorText: { fontSize: 14, flex: 1 },
  button: { marginTop: 20, height: 52, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  buttonText: { fontSize: 16, fontWeight: '700' },
});
