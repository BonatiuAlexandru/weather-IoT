// Coduri WMO folosite de Open-Meteo -> text + emoji + culoare de fundal
export function describe(code: number | null): { label: string; icon: string } {
  if (code === null) return { label: "—", icon: "❔" };
  if (code === 0) return { label: "Cer senin", icon: "☀️" };
  if (code <= 3) return { label: "Parțial noros", icon: "⛅" };
  if (code <= 48) return { label: "Ceață", icon: "🌫️" };
  if (code <= 57) return { label: "Burniță", icon: "🌦️" };
  if (code <= 67) return { label: "Ploaie", icon: "🌧️" };
  if (code <= 77) return { label: "Ninsoare", icon: "❄️" };
  if (code <= 82) return { label: "Averse", icon: "🌧️" };
  if (code <= 86) return { label: "Ninsoare puternică", icon: "🌨️" };
  return { label: "Furtună", icon: "⛈️" };
}

export function backgroundFor(temp: number | null): string {
  if (temp === null || !Number.isFinite(temp)) return "#1B3148";
  if (temp < 0) return "#21395A";
  if (temp < 12) return "#204563";
  if (temp < 24) return "#235578";
  return "#60442F";
}

export function formatTopic(topic?: string): string {
  const label = topic?.trim();
  if (!label) return "Stație meteo";
  if (["cluj", "cluj-napoca"].includes(label.toLowerCase())) return "Cluj-Napoca";
  return label;
}

export function formatValue(value: number | null | undefined, unit: string): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return value.toLocaleString("ro-RO", { maximumFractionDigits: 1 }) + " " + unit;
}

export function formatReadingTime(timestamp: string, timeOnly = false): string {
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return "—";

  return date.toLocaleString("ro-RO", {
    ...(timeOnly ? {} : { day: "2-digit", month: "short" }),
    hour: "2-digit",
    minute: "2-digit",
  });
}
