export function normalizeCompanyName(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export function normalizeUrl(value?: string | null) {
  if (!value?.trim()) return undefined;
  const candidate = value.trim();
  try {
    const parsed = new URL(candidate.startsWith("http") ? candidate : `https://${candidate}`);
    parsed.hash = "";
    return parsed.toString().replace(/\/$/, "");
  } catch {
    return undefined;
  }
}

export function isBlockedHost(url: string) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host.includes("linkedin.com") || host.includes("crunchbase.com");
  } catch {
    return true;
  }
}
