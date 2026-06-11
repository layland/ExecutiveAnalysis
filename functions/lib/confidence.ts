import type { Article, ExecutiveCandidate } from "./types";

export function confidenceLevel(score: number): "높음" | "보통" | "낮음" | "확인 필요" {
  if (score >= 85) return "높음";
  if (score >= 60) return "보통";
  if (score >= 40) return "낮음";
  return "확인 필요";
}

export function calculateConfidence(
  candidate: ExecutiveCandidate,
  articles: Article[],
  allCandidates: ExecutiveCandidate[],
  wikidataMatched = false,
) {
  let score = 0;
  const name = candidate.name.toLowerCase();
  const title = candidate.title.toLowerCase();
  const officialHits = allCandidates.filter((item) => item.name.toLowerCase() === name);
  const hasRecentArticle = articles.some((article) => {
    const published = Date.parse(article.publishedDate);
    return Number.isFinite(published) && Date.now() - published <= 730 * 24 * 60 * 60 * 1000;
  });
  const hasPersonCompanyArticle = articles.some((article) => {
    const haystack = `${article.title} ${article.snippet ?? ""}`.toLowerCase();
    return haystack.includes(name);
  });
  const possibleNamesake = articles.length > 0 && !hasPersonCompanyArticle;

  if (candidate.source_url) score += 40; // 공식 홈페이지에서 후보가 확인됨
  if (candidate.evidence) score += 10; // 직책 근거 문장이 있음
  if (new Set(officialHits.map((item) => item.source_url)).size > 1) score += 10; // 복수 공식 페이지에서 확인됨
  if (hasPersonCompanyArticle) score += 20; // 기사 제목/메타데이터에 인물명과 회사명이 함께 확인됨
  if (hasRecentArticle) score += 10; // 최근 2년 이내 기사 존재
  if (wikidataMatched) score += 10; // Wikidata의 공식 웹사이트와 일치함
  if (articles.length === 0 && officialHits.length <= 1) score -= 15; // 출처가 1개뿐이거나 기사 보강이 없음
  if (candidate.current_or_past === "past" || title.includes("former")) score -= 20; // 과거 직책만 확인됨
  if (possibleNamesake) score -= 30; // 동명이인 가능성

  return Math.max(0, Math.min(100, Math.round(score)));
}
