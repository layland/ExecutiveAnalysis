import type { CompanyAnalysis } from "../types";

function downloadBlob(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function csvEscape(value: unknown) {
  const text = Array.isArray(value) ? value.join(" | ") : String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

export function downloadJson(analysis: CompanyAnalysis) {
  const safeName = analysis.companyName.replace(/[^\w가-힣-]+/g, "_");
  downloadBlob(
    `${safeName}_executive_analysis.json`,
    JSON.stringify(analysis, null, 2),
    "application/json;charset=utf-8",
  );
}

export function downloadCsv(analysis: CompanyAnalysis) {
  const rows = [
    [
      "company",
      "name",
      "title",
      "confidence_score",
      "confidence_level",
      "career_summary",
      "recent_news_summary",
      "business_implications",
      "risks_or_unknowns",
      "source_urls",
      "article_title",
      "article_source",
      "article_date",
      "article_url",
    ],
  ];

  for (const executive of analysis.key_executives) {
    if (executive.articles.length === 0) {
      rows.push([
        analysis.companyName,
        executive.name,
        executive.current_title,
        String(executive.confidence_score),
        executive.confidence_level,
        executive.career_summary.join(" | "),
        executive.recent_news_summary.join(" | "),
        executive.business_implications.join(" | "),
        executive.risks_or_unknowns.join(" | "),
        executive.source_urls.join(" | "),
        "",
        "",
        "",
        "",
      ]);
      continue;
    }

    for (const article of executive.articles) {
      rows.push([
        analysis.companyName,
        executive.name,
        executive.current_title,
        String(executive.confidence_score),
        executive.confidence_level,
        executive.career_summary.join(" | "),
        executive.recent_news_summary.join(" | "),
        executive.business_implications.join(" | "),
        executive.risks_or_unknowns.join(" | "),
        executive.source_urls.join(" | "),
        article.title,
        article.source,
        article.publishedDate,
        article.url,
      ]);
    }
  }

  const csv = "\uFEFF" + rows.map((row) => row.map(csvEscape).join(",")).join("\n");
  const safeName = analysis.companyName.replace(/[^\w가-힣-]+/g, "_");
  downloadBlob(`${safeName}_executive_analysis.csv`, csv, "text/csv;charset=utf-8");
}
