import type { Article } from "./types";
import { unique } from "./parser";

type GdeltArticle = {
  title?: string;
  url?: string;
  domain?: string;
  seendate?: string;
  socialimage?: string;
};

export async function searchGdelt(query: string, relatedCompany: string, relatedPerson?: string, maxrecords = 10): Promise<Article[]> {
  try {
    const url = new URL("https://api.gdeltproject.org/api/v2/doc/doc");
    url.searchParams.set("query", query);
    url.searchParams.set("mode", "artlist");
    url.searchParams.set("format", "json");
    url.searchParams.set("maxrecords", String(maxrecords));
    url.searchParams.set("sort", "datedesc");

    const response = await fetch(url.toString(), {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return [];

    const data = (await response.json()) as { articles?: GdeltArticle[] };
    const articles = (data.articles ?? [])
      .filter((article) => article.title && article.url)
      .map((article) => ({
        title: article.title ?? "",
        url: article.url ?? "",
        source: article.domain ?? "",
        publishedDate: article.seendate ?? "",
        relatedPerson,
        relatedCompany,
      }));

    return unique(articles, (article) => article.url).slice(0, maxrecords);
  } catch {
    return [];
  }
}

export async function searchPersonArticles(personName: string, companyName: string): Promise<Article[]> {
  const queries = [
    `"${personName}" "${companyName}"`,
    `"${personName}" "${companyName}" founder`,
    `"${personName}" "${companyName}" CEO`,
    `"${companyName}" funding founder`,
    `"${companyName}" investment CEO`,
  ];
  const results = await Promise.all(queries.map((query) => searchGdelt(query, companyName, personName, 10)));
  return unique(results.flat(), (article) => article.url)
    .sort((a, b) => Date.parse(b.publishedDate) - Date.parse(a.publishedDate))
    .slice(0, 10);
}
