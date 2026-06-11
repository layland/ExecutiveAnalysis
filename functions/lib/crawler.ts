import type { PageText } from "./types";
import { isBlockedHost, normalizeUrl } from "./normalize";

const PATHS = ["/", "/about", "/about-us", "/team", "/leadership", "/company", "/people", "/press", "/news", "/blog"];

function stripHtml(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
    .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
    .replace(/<header[\s\S]*?<\/header>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export async function crawlOfficialPages(officialUrl: string): Promise<PageText[]> {
  const base = normalizeUrl(officialUrl);
  if (!base || isBlockedHost(base)) return [];

  const pages: PageText[] = [];
  for (const path of PATHS) {
    if (pages.length >= 10) break;
    try {
      const pageUrl = new URL(path, base).toString();
      const response = await fetch(pageUrl, {
        headers: {
          Accept: "text/html,application/xhtml+xml",
          "User-Agent": "startup-exec-dashboard/0.1",
        },
      });
      const contentType = response.headers.get("content-type") ?? "";
      if (!response.ok || !contentType.includes("text/html")) continue;
      const text = stripHtml(await response.text()).slice(0, 20_000);
      if (text.length < 200) continue;
      pages.push({ url: pageUrl, text });
    } catch {
      continue;
    }
  }
  return pages;
}
