import type { VerificationGrade } from "../types";

export function formatDate(value: string) {
  if (!value) return "날짜 없음";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium" }).format(parsed);
}

export function verificationClass(grade: VerificationGrade) {
  if (grade === "A") return "bg-emerald-100 text-emerald-800 ring-emerald-200";
  if (grade === "B") return "bg-blue-100 text-blue-800 ring-blue-200";
  if (grade === "C") return "bg-slate-100 text-slate-800 ring-slate-200";
  if (grade === "D") return "bg-amber-100 text-amber-800 ring-amber-200";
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

