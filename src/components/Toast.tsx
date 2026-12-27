// A small toast message (Android Toast replacement that also works on iOS).
import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const Ctx = createContext<(msg: string) => void>(() => undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState('');
  const a = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();
  const show = useCallback((m: string) => {
    setMsg(m);
    if (timer.current) clearTimeout(timer.current);
    Animated.timing(a, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    timer.current = setTimeout(() => Animated.timing(a, { toValue: 0, duration: 220, useNativeDriver: true }).start(), m.length > 40 ? 3500 : 2200);
  }, [a]);
  return (
    <Ctx.Provider value={show}>
      {children}
      <Animated.View pointerEvents="none" style={[s.wrap, { bottom: insets.bottom + 96, opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }]}>
        <Text style={s.text} accessibilityLiveRegion="polite">{msg}</Text>
      </Animated.View>
    </Ctx.Provider>
  );
}
export const useToast = () => useContext(Ctx);

const s = StyleSheet.create({
  wrap: { position: 'absolute', alignSelf: 'center', maxWidth: '86%', backgroundColor: 'rgba(15,23,42,0.92)', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10 },
  text: { color: '#fff', fontSize: 14, textAlign: 'center' },
});
