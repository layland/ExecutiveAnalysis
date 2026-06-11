import type { ExternalSource } from "./types";
import { unique } from "./parser";

type GdeltArticle = {
  title?: string;
  url?: string;
  domain?: string;
  seendate?: string;
  snippet?: string;
};

function classifySource(query: string): ExternalSource["sourceType"] {
  const q = query.toLowerCase();
  if (q.includes("funding") || q.includes("series") || q.includes("raises")) return "funding_article";
  if (q.includes("interview")) return "interview_article";
  return "news_article";
}

export async function searchGdelt(
  query: string,
  relatedCompany: string,
  relatedPerson?: string,
  maxrecords = 10,
): Promise<ExternalSource[]> {
  try {
    console.log("[gdelt] request", { query, relatedCompany, relatedPerson, maxrecords });
    const url = new URL("https://api.gdeltproject.org/api/v2/doc/doc");
    url.searchParams.set("query", query);
    url.searchParams.set("mode", "artlist");
    url.searchParams.set("format", "json");
    url.searchParams.set("maxrecords", String(maxrecords));
    url.searchParams.set("sort", "datedesc");

    const response = await fetch(url.toString(), {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      console.warn("[gdelt] request_failed", { query, status: response.status, statusText: response.statusText });
      return [];
    }

    const data = (await response.json()) as { articles?: GdeltArticle[] };
    const sources = (data.articles ?? [])
      .filter((article) => article.title && article.url)
      .map((article) => ({
        title: article.title ?? "",
        url: article.url ?? "",
        sourceName: article.domain ?? "",
        sourceDomain: article.domain ?? "",
        publishedDate: article.seendate ?? "",
        snippet: article.snippet ?? "",
        sourceType: classifySource(query),
        sourceGrade: "news_search" as const,
        matchedKeywords: [relatedCompany, relatedPerson].filter(Boolean) as string[],
        relatedPerson,
      }));

    const uniqueSources = unique(sources, (source) => source.url).slice(0, maxrecords);
    console.log("[gdelt] response", {
      query,
      status: response.status,
      rawArticleCount: data.articles?.length ?? 0,
      articleCount: uniqueSources.length,
    });
    return uniqueSources;
  } catch (error) {
    console.error("[gdelt] error", {
      query,
      message: error instanceof Error ? error.message : String(error),
    });
    return [];
  }
}

export async function searchExternalSources(companyName: string, keywords: string[], maxrecords = 8): Promise<ExternalSource[]> {
  const baseQueries = [
    `"${companyName}" founder`,
    `"${companyName}" CEO`,
    `"${companyName}" "founder and CEO"`,
    `"${companyName}" co-founder`,
    `"${companyName}" raises CEO`,
    `"${companyName}" funding founder`,
    `"${companyName}" Series A founder`,
    `"${companyName}" interview CEO`,
  ];
  const keywordQueries = keywords.flatMap((keyword) => [
    `"${companyName}" "${keyword}" founder`,
    `"${companyName}" "${keyword}" CEO`,
    `"${companyName}" "${keyword}" funding`,
    `"${companyName}" "${keyword}" interview`,
  ]);
  const queries = [...baseQueries, ...keywordQueries].slice(0, 16);
  const results = await Promise.all(queries.map((query) => searchGdelt(query, companyName, undefined, maxrecords)));
  return unique(results.flat(), (source) => source.url).slice(0, 30);
}

