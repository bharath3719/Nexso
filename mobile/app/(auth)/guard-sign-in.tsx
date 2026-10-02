/**
 * Guard sign-in — username and password against /api/guard/login.
 *
 * Guards are the one role that does NOT live in auth_accounts. They have their
 * own guard_accounts table, one row per society, created by the secretary during
 * onboarding, and their own login endpoint. So this cannot reuse the staff
 * screen: the same credentials posted to /api/auth/login would come back 401.
 *
 * The gate phone is usually a shared device, so nothing here remembers a
 * username between sessions — the token in SecureStore is the only thing kept,
 * and it lasts 12h, roughly a shift.
 */

import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ScreenScroll } from '../../src/components/Screen';
import { Button, ErrorNotice, Field } from '../../src/components/ui';
import { useAuth } from '../../src/lib/auth';
import { errorMessage } from '../../src/lib/api';
import { COLORS, RADIUS, SPACING } from '../../src/theme/tokens';
import { TYPE } from '../../src/theme/type';

export default function GuardSignIn() {
  const router = useRouter();
  const { signInAsGuard } = useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canSubmit = username.trim().length > 0 && password.length > 0;

  async function handleSubmit() {
    if (!canSubmit || busy) return;
    setBusy(true);
    setError(null);
    try {
      await signInAsGuard(username, password);
      // The root auth gate routes from here into the guard tabs.
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
      <ScreenScroll keyboardAware contentStyle={s.content}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={12}
          style={s.back}
        >
          <Ionicons name="arrow-back" size={22} color={COLORS.textPrimary} />
        </Pressable>

        <View style={s.header}>
          <View style={s.badge}>
            <Ionicons name="shield-checkmark" size={26} color={COLORS.primary} />
          </View>
          <Text style={TYPE.pageTitle}>Gate sign-in</Text>
          <Text style={TYPE.pageSubtitle}>
            Use the gate account your society secretary set up. One account covers the whole gate.
          </Text>
        </View>

        <View style={s.form}>
          <Field
            label="Gate username"
            required
            value={username}
            onChangeText={setUsername}
            placeholder="gate.greenwood"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            textContentType="username"
            returnKeyType="next"
            editable={!busy}
          />

          <Field
            label="Password"
            required
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={handleSubmit}
            editable={!busy}
          />

          <Pressable
            onPress={() => setShowPassword((v) => !v)}
            accessibilityRole="switch"
            accessibilityState={{ checked: showPassword }}
            hitSlop={8}
            style={s.toggle}
          >
            <Ionicons
              name={showPassword ? 'eye-off-outline' : 'eye-outline'}
              size={17}
              color={COLORS.textSecondary}
            />
            <Text style={TYPE.rowMeta}>{showPassword ? 'Hide password' : 'Show password'}</Text>
          </Pressable>

          {error ? <ErrorNotice message={error} /> : null}

          <Button title="Sign in" onPress={handleSubmit} loading={busy} disabled={!canSubmit} fullWidth />
        </View>

        <View style={s.footer}>
          <Text style={[TYPE.caption, { textAlign: 'center' }]}>
            A gate session lasts about 12 hours, so you will sign in roughly once a shift. Ask your
            secretary if the password needs resetting.
          </Text>
        </View>
      </ScreenScroll>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.card },
  content: { backgroundColor: COLORS.card, paddingHorizontal: SPACING.xl, gap: SPACING.xl, flexGrow: 1 },
  back: { width: 40, height: 40, justifyContent: 'center' },
  header: { gap: SPACING.xs },
  badge: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
  },
  form: { gap: SPACING.lg },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, alignSelf: 'flex-start' },
  footer: { marginTop: 'auto', paddingTop: SPACING.xl },
});
