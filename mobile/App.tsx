import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { clearToken, getCurrent, getHistory, getToken, login, register, type Reading } from "./src/api";
import TemperatureHistory from "./src/TemperatureHistory";
import { backgroundFor, describe, formatReadingTime, formatTopic, formatValue } from "./src/weather";

const colors = {
  background: "#0B1423",
  panel: "#111F33",
  raised: "#17273D",
  border: "#2A3D57",
  text: "#F4F8FF",
  muted: "#B8C6D9",
  accent: "#ADDCFF",
  buttonText: "#102641",
  danger: "#FFB9BD",
};

export default function App() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<string | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);

  useEffect(() => {
    getToken()
      .then((token) => { if (token) setUser("utilizator"); })
      .catch(() => setSessionError("Sesiunea salvată nu a putut fi citită. Autentifică-te din nou."))
      .finally(() => setBooting(false));
  }, []);

  const logout = async () => {
    setSessionError(null);
    try {
      await clearToken();
      setUser(null);
    } catch {
      setSessionError("Deconectarea a eșuat. Încearcă din nou.");
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar barStyle="light-content" />
      {booting ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : user ? (
        <WeatherScreen user={user} onLogout={logout} sessionError={sessionError} />
      ) : (
        <LoginScreen onLogin={setUser} sessionError={sessionError} />
      )}
    </SafeAreaView>
  );
}

function LoginScreen({
  onLogin,
  sessionError,
}: {
  onLogin: (username: string) => void;
  sessionError: string | null;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);

  const submit = async () => {
    if (submitting.current) return;
    if (!username.trim() || !password) {
      setError("Introdu utilizatorul și parola.");
      return;
    }
    submitting.current = true;
    setBusy(true);
    setError(null);
    try {
      if (creating) await register(username, password);
      onLogin(await login(username, password));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Cererea a eșuat. Încearcă din nou.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        contentContainerStyle={[styles.content, styles.loginContent]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.loginBrand}>
          <View style={styles.brandIcon}>
            <Text accessible={false} style={styles.brandEmoji}>🌤️</Text>
          </View>
          <Text style={styles.brandName}>WeatherIoT</Text>
        </View>
        <View style={styles.form}>
          <Text accessibilityRole="header" style={styles.formTitle}>
            {creating ? "Creează un cont" : "Autentificare"}
          </Text>
          <Text style={styles.fieldLabel}>Utilizator</Text>
          <TextInput
            accessibilityLabel="Utilizator"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
            onChangeText={setUsername}
            placeholder="Numele de utilizator"
            placeholderTextColor={colors.muted}
            style={styles.input}
            value={username}
          />
          <Text style={styles.fieldLabel}>Parolă</Text>
          <TextInput
            accessibilityLabel="Parolă"
            autoCapitalize="none"
            editable={!busy}
            onChangeText={setPassword}
            onSubmitEditing={submit}
            placeholder={creating ? "Cel puțin 6 caractere" : "Parola ta"}
            placeholderTextColor={colors.muted}
            returnKeyType="go"
            secureTextEntry
            style={styles.input}
            value={password}
          />
          {(error || sessionError) && (
            <Text accessibilityRole="alert" style={styles.errorText}>{error ?? sessionError}</Text>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ busy, disabled: busy }}
            disabled={busy}
            onPress={submit}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
          >
            {busy ? <ActivityIndicator color={colors.buttonText} /> : (
              <Text style={styles.primaryText}>{creating ? "Creează cont" : "Intră în cont"}</Text>
            )}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => { setCreating(!creating); setError(null); }}
            style={({ pressed }) => [styles.switchButton, pressed && styles.pressed]}
          >
            <Text style={styles.linkText}>{creating ? "Ai deja cont? Intră" : "Nu ai cont? Înregistrează-te"}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function WeatherScreen({
  user,
  onLogout,
  sessionError,
}: {
  user: string;
  onLogout: () => void;
  sessionError: string | null;
}) {
  const [current, setCurrent] = useState<Reading | null>(null);
  const [history, setHistory] = useState<Reading[]>([]);
  const [cached, setCached] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    setFailed(false);
    try {
      const [latest, readings] = await Promise.all([getCurrent(), getHistory()]);
      setCurrent(latest.data);
      setCached(latest.offline);
      setHistory(readings);
    } catch {
      setFailed(true);
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const temperature = current?.temp ?? null;
  const condition = describe(current?.code ?? null);
  const topic = formatTopic(current?.topic);
  const initialLoad = loading && !current && history.length === 0;
  const dataStatus = cached ? "Date din cache" : "Date curente";

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          colors={[colors.accent]}
          onRefresh={load}
          progressBackgroundColor={colors.raised}
          refreshing={loading}
          tintColor={colors.accent}
        />
      }
    >
      <View style={styles.topBar}>
        <View style={styles.topText}>
          <Text accessibilityRole="header" style={styles.wordmark}>Weather<Text style={styles.wordmarkAccent}>IoT</Text></Text>
          <Text style={styles.caption}>Salut, {user}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={onLogout}
          style={({ pressed }) => [styles.outlineButton, pressed && styles.pressed]}
        >
          <Text style={styles.outlineText}>Deconectare</Text>
        </Pressable>
      </View>
      {sessionError && <Text accessibilityRole="alert" style={styles.errorBox}>{sessionError}</Text>}
      {failed && (
        <Text accessibilityRole="alert" style={styles.errorBox}>Actualizarea a eșuat. Trage în jos sau încearcă din nou.</Text>
      )}
      <View style={[styles.hero, { backgroundColor: backgroundFor(temperature) }]}>
        <View pointerEvents="none" style={styles.orbitOuter} />
        <View pointerEvents="none" style={styles.orbitInner} />
        <View style={styles.heroHeader}>
          <Text accessibilityRole="header" style={styles.location}>{topic}</Text>
          {current && (
            <View style={[styles.status, cached && styles.cachedStatus]}>
              <View style={[styles.statusDot, cached && styles.cachedDot]} />
              <Text style={[styles.statusText, cached && styles.cachedText]}>{dataStatus}</Text>
            </View>
          )}
        </View>
        {current ? (
          <>
            <View style={styles.heroMain}>
              <Text style={styles.temperature}>{formatValue(temperature, "°C")}</Text>
              {condition.label !== "—" && <Text accessible={false} style={styles.weatherIcon}>{condition.icon}</Text>}
            </View>
            <Text style={styles.condition}>
              {condition.label === "—" ? "Stare meteo indisponibilă" : condition.label}
            </Text>
            <Text style={styles.heroCaption}>Măsurat la {formatReadingTime(current.ts)}</Text>
          </>
        ) : (
          <View style={styles.emptyHero}>
            {initialLoad && <ActivityIndicator color={colors.accent} />}
            <Text style={styles.condition}>{initialLoad ? "Se încarcă datele meteo…" : "Date curente indisponibile"}</Text>
          </View>
        )}
      </View>
      <View style={styles.metrics}>
        <Metric label="Umiditate" value={formatValue(current?.humidity, "%")} />
        <Metric label="Vânt" value={formatValue(current?.wind, "km/h")} />
      </View>
      <View style={styles.sourceRow}>
        <View style={styles.sourceText}>
          <Text style={styles.caption}>Sursa măsurării</Text>
          <Text style={styles.sourceValue}>{current?.source === "open-meteo" ? "Open-Meteo" : current?.source || "—"}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: loading, busy: loading }}
          disabled={loading}
          onPress={load}
          style={({ pressed }) => [styles.outlineButton, pressed && styles.pressed]}
        >
          <Text style={styles.outlineText}>{loading ? "Se actualizează…" : "Actualizează"}</Text>
        </Pressable>
      </View>
      <TemperatureHistory readings={history} loading={loading} />
    </ScrollView>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.caption}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight ?? 0) : 0,
  },
  fill: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  content: { width: "100%", maxWidth: 620, alignSelf: "center", padding: 18, paddingBottom: 38 },
  loginContent: { flexGrow: 1, justifyContent: "center", gap: 24 },
  loginBrand: { alignItems: "center", gap: 10 },
  brandIcon: {
    width: 58, height: 58, borderRadius: 19, backgroundColor: colors.raised,
    borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center",
  },
  brandEmoji: { fontSize: 28 },
  brandName: { color: colors.text, fontSize: 32, fontWeight: "800", letterSpacing: -1 },
  form: {
    padding: 20, borderRadius: 24, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.panel,
  },
  formTitle: { color: colors.text, fontSize: 24, fontWeight: "700", marginBottom: 18 },
  fieldLabel: { color: colors.text, fontSize: 14, fontWeight: "600", marginBottom: 7 },
  input: {
    color: colors.text, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.border,
    borderRadius: 12, fontSize: 16, minHeight: 50, paddingHorizontal: 13, paddingVertical: 11, marginBottom: 14,
  },
  primaryButton: {
    backgroundColor: colors.accent, borderRadius: 13, alignItems: "center", justifyContent: "center",
    minHeight: 50, paddingHorizontal: 12, marginTop: 4,
  },
  primaryText: { color: colors.buttonText, fontSize: 16, fontWeight: "800" },
  switchButton: { alignItems: "center", justifyContent: "center", minHeight: 44, marginTop: 8 },
  linkText: { color: colors.accent, textAlign: "center", fontSize: 14, fontWeight: "600" },
  pressed: { opacity: 0.72 },
  errorText: { color: colors.danger, fontSize: 14, marginBottom: 10 },
  errorBox: {
    color: colors.danger, backgroundColor: "#352333", fontSize: 14, lineHeight: 20,
    marginBottom: 12, padding: 12, borderRadius: 12,
  },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 18 },
  topText: { flex: 1, gap: 3 },
  wordmark: { color: colors.text, fontSize: 27, fontWeight: "800", letterSpacing: -0.8 },
  wordmarkAccent: { color: colors.accent },
  caption: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  outlineButton: {
    minHeight: 44, justifyContent: "center", borderWidth: 1, borderColor: colors.border,
    paddingHorizontal: 11, paddingVertical: 8, borderRadius: 11,
  },
  outlineText: { color: colors.accent, textAlign: "center", fontSize: 13, fontWeight: "700" },
  hero: { borderWidth: 1, borderColor: "#426485", borderRadius: 24, padding: 19, overflow: "hidden" },
  orbitOuter: {
    position: "absolute", right: -66, top: -63, width: 246, height: 246,
    borderRadius: 123, borderWidth: 1, borderColor: "#FFFFFF22", backgroundColor: "#FFFFFF08",
  },
  orbitInner: {
    position: "absolute", right: -24, top: -21, width: 162, height: 162,
    borderRadius: 81, borderWidth: 1, borderColor: "#FFFFFF2A",
  },
  heroHeader: { gap: 8, alignItems: "flex-start" },
  location: { color: colors.text, fontSize: 23, fontWeight: "700", flexShrink: 1 },
  status: {
    flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#142D46",
    paddingVertical: 5, paddingHorizontal: 9, borderRadius: 12,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#86E5C0" },
  statusText: { color: "#C8FAE5", fontSize: 12, fontWeight: "700" },
  cachedStatus: { backgroundColor: "#3A2D23" },
  cachedDot: { backgroundColor: "#FFC778" },
  cachedText: { color: "#FFE1AC" },
  heroMain: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 15 },
  temperature: { color: colors.text, fontSize: 47, fontWeight: "800", letterSpacing: -2, flex: 1 },
  weatherIcon: { fontSize: 39 },
  condition: { color: colors.text, fontSize: 17, fontWeight: "700", marginTop: 2 },
  heroCaption: { color: "#DEE9F7", fontSize: 13, lineHeight: 18, marginTop: 7 },
  emptyHero: { alignItems: "flex-start", gap: 8, paddingTop: 20, paddingBottom: 6 },
  metrics: { flexDirection: "row", gap: 10, marginTop: 11 },
  metric: {
    flex: 1, gap: 5, minWidth: 0, borderRadius: 16, backgroundColor: colors.panel, borderWidth: 1,
    borderColor: colors.border, paddingVertical: 13, paddingHorizontal: 12,
  },
  metricValue: { color: colors.text, fontSize: 21, fontWeight: "700", fontVariant: ["tabular-nums"] },
  sourceRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 13, marginBottom: 20 },
  sourceText: { flex: 1, minWidth: 0, paddingLeft: 2 },
  sourceValue: { color: colors.text, fontSize: 15, fontWeight: "600" },
});
