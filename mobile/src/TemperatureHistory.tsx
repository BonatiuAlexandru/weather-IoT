import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Reading } from "./api";
import { formatReadingTime, formatTopic, formatValue } from "./weather";

const plotHeight = 111;
const plotInset = 7;

export default function TemperatureHistory({ readings, loading }: { readings: Reading[]; loading: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const recent = readings.slice(-12);
  const newestFirst = recent.slice().reverse();
  const shown = expanded ? newestFirst : newestFirst.slice(0, 4);

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.title}>Istoric temperatură</Text>
      {recent.length > 0 ? (
        <>
          <Text style={styles.caption}>{recent.length === 1 ? "O citire recentă" : "Ultimele " + recent.length + " citiri"}</Text>
          <Trend readings={recent} />
          <View style={styles.list}>
            {shown.map((reading, index) => (
              <View
                key={reading.ts + "/" + reading.topic + "/" + reading.source + "/" + index}
                style={[styles.row, index < shown.length - 1 && styles.rowBorder]}
              >
                <View style={styles.rowDetails}>
                  <Text style={styles.rowDate}>{formatReadingTime(reading.ts)}</Text>
                  <Text style={styles.caption}>{formatTopic(reading.topic)} · {reading.source || "sursă necunoscută"}</Text>
                </View>
                <Text style={styles.rowTemperature}>{formatValue(reading.temp, "°C")}</Text>
              </View>
            ))}
          </View>
          {recent.length > 4 && (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              onPress={() => setExpanded(!expanded)}
              style={({ pressed }) => [styles.moreButton, pressed && styles.pressed]}
            >
              <Text style={styles.linkText}>{expanded ? "Arată mai puține" : "Arată toate citirile"}</Text>
            </Pressable>
          )}
        </>
      ) : (
        <Text style={[styles.caption, styles.empty]}>
          {loading ? "Se încarcă istoricul…" : "Nu sunt măsurări în istoric."}
        </Text>
      )}
    </View>
  );
}

function Trend({ readings }: { readings: Reading[] }) {
  const [width, setWidth] = useState(0);
  const temperatures = readings.map(({ temp }) => (
    typeof temp === "number" && Number.isFinite(temp) ? temp : null
  ));
  const valid = temperatures.filter((value): value is number => value !== null);
  if (valid.length < 2) return null;

  const min = Math.min(...valid);
  const max = Math.max(...valid);
  const range = max - min;
  const minLabel = formatValue(min, "°C");
  const maxLabel = formatValue(max, "°C");
  const plotWidth = width - 2 * plotInset;
  const points = plotWidth > 0 ? temperatures.map((temperature, index) => (
    temperature === null ? null : {
      x: plotInset + index * plotWidth / (temperatures.length - 1),
      y: plotInset + (range > 0 ? (max - temperature) / range : 0.5) * (plotHeight - 2 * plotInset),
    }
  )) : [];

  return (
    <View
      accessible
      accessibilityLabel={"Grafic temperatură. Minim " + minLabel + ". Maxim " + maxLabel + "."}
      style={styles.trend}
    >
      <View style={styles.scale}>
        <Text style={styles.caption}>Minim <Text style={styles.rangeValue}>{minLabel}</Text></Text>
        <Text style={styles.caption}>Maxim <Text style={styles.rangeValue}>{maxLabel}</Text></Text>
      </View>
      <View
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        style={styles.plot}
      >
        {[plotInset, plotHeight / 2, plotHeight - plotInset].map((top) => (
          <View key={top} style={[styles.gridLine, { top }]} />
        ))}
        {points.map((point, index) => {
          const previous = points[index - 1];
          if (!point || !previous) return null;
          const dx = point.x - previous.x;
          const dy = point.y - previous.y;
          const length = Math.hypot(dx, dy);

          return (
            <View
              key={index}
              style={[
                styles.segment,
                {
                  left: (point.x + previous.x - length) / 2,
                  top: (point.y + previous.y) / 2 - 1,
                  width: length,
                  transform: [{ rotate: Math.atan2(dy, dx) + "rad" }],
                },
              ]}
            />
          );
        })}
        {points.map((point, index) => point ? (
          <View key={index} style={[styles.dot, { left: point.x - 3.5, top: point.y - 3.5 }]} />
        ) : null)}
      </View>
      <View style={styles.scale}>
        <Text style={styles.caption}>{formatReadingTime(readings[0].ts, true)}</Text>
        <Text style={styles.caption}>{formatReadingTime(readings[readings.length - 1].ts, true)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { backgroundColor: "#111F33", borderColor: "#2A3D57", borderWidth: 1, borderRadius: 20, padding: 15 },
  title: { color: "#F4F8FF", fontSize: 20, fontWeight: "700", marginBottom: 4 },
  caption: { color: "#B8C6D9", fontSize: 12, lineHeight: 17 },
  empty: { paddingVertical: 8 },
  trend: { backgroundColor: "#0D192B", borderRadius: 13, padding: 10, marginTop: 12, gap: 5 },
  scale: { flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", gap: 6 },
  rangeValue: { color: "#DCEEFF", fontWeight: "700" },
  plot: { height: plotHeight, position: "relative" },
  gridLine: { position: "absolute", left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: "#2A3D57" },
  segment: { position: "absolute", height: 2, borderRadius: 1, backgroundColor: "#9BD4FF" },
  dot: { position: "absolute", width: 7, height: 7, borderRadius: 3.5, backgroundColor: "#C9E9FF" },
  list: { marginTop: 5 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 9 },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#2A3D57" },
  rowDetails: { flex: 1, gap: 2, minWidth: 0 },
  rowDate: { color: "#F4F8FF", fontSize: 14, fontWeight: "600" },
  rowTemperature: { color: "#C9E9FF", fontSize: 15, fontWeight: "700", fontVariant: ["tabular-nums"] },
  moreButton: { minHeight: 44, alignItems: "center", justifyContent: "center", marginTop: 3 },
  linkText: { color: "#ADDCFF", fontSize: 14, fontWeight: "700" },
  pressed: { opacity: 0.65 },
});
