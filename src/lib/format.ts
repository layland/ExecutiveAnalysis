import type { ExecutiveAnalysis } from "../types";

export function formatDate(value: string) {
  if (!value) return "날짜 없음";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium" }).format(parsed);
}

export function confidenceClass(level: ExecutiveAnalysis["confidence_level"]) {
  if (level === "높음") return "bg-emerald-100 text-emerald-800 ring-emerald-200";
  if (level === "보통") return "bg-blue-100 text-blue-800 ring-blue-200";
  if (level === "낮음") return "bg-amber-100 text-amber-800 ring-amber-200";
  return "bg-rose-100 text-rose-800 ring-rose-200";
}

export function compactUrl(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, "") + parsed.pathname.replace(/\/$/, "");
  } catch {
    return url;
  }
}
