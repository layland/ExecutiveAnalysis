import { calculateConfidence, confidenceLevel } from "../lib/confidence";
import { crawlOfficialPages } from "../lib/crawler";
import { generateJson } from "../lib/gemini";
import { searchGdelt, searchPersonArticles } from "../lib/gdelt";
import { findOfficialWebsite } from "../lib/wikidata";
import { normalizeCompanyName, normalizeUrl } from "../lib/normalize";
import { unique } from "../lib/parser";
import type { Article, CompanyAnalysis, ExecutiveAnalysis, ExecutiveCandidate, PageText } from "../lib/types";

type Env = {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
};

type CompanySummaryJson = {
  company_overview?: string;
  key_executives?: string[];
  management_strengths?: string[];
  potential_risks?: string[];
  questions_to_verify?: string[];
  one_line_summary?: string;
};

function json(data: unknown, status = 200) {
  return Response.json(data, { status });
}

function toArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => String(item)).filter(Boolean) : [];
}

function buildExecutivePrompt(companyName: string, page: PageText) {
  return `너는 스타트업 리서치 애널리스트다.

아래 웹페이지 텍스트에서 회사의 경영진 또는 핵심 인물을 추출해라.

규칙:
- Founder, Co-founder, CEO, CTO, COO, CFO, President, VP, Head of, Advisor, Board Member를 우선 추출한다.
- 이름, 직책, 현재/과거 여부, 근거 문장, 출처 URL, confidence를 반환한다.
- 확실하지 않으면 current_or_past를 unclear로 표시한다.
- 출처에 없는 내용은 추정하지 않는다.
- JSON 배열만 반환한다.
- 설명 문장은 붙이지 마라.

출력 형식:
[
  {
    "name": "",
    "title": "",
    "current_or_past": "current|past|unclear",
    "evidence": "",
    "source_url": "",
    "confidence": 0.0
  }
]

회사명:
${companyName}

URL:
${page.url}

본문:
${page.text}`;
}

function buildPersonSummaryPrompt(companyName: string, candidate: ExecutiveCandidate, sources: Array<ExecutiveCandidate | Article>) {
  return `너는 스타트업 투자 검토를 지원하는 리서치 애널리스트다.

아래 출처 정보를 기반으로 특정 경영진의 이력과 최근 기사 내용을 요약해라.

규칙:
- 확인된 사실과 추정을 구분한다.
- 출처 없는 내용은 작성하지 않는다.
- 동명이인 가능성이 있으면 명시한다.
- 투자/사업개발 관점에서 의미 있는 내용을 정리한다.
- 과장하지 않는다.
- 한국어로 작성한다.
- JSON만 반환한다.
- 설명 문장은 붙이지 마라.

출력 형식:
{
  "name": "",
  "current_title": "",
  "career_summary": [],
  "recent_news_summary": [],
  "business_implications": [],
  "risks_or_unknowns": [],
  "source_urls": []
}

회사명:
${companyName}

인물명:
${candidate.name}

직책 후보:
${candidate.title}

출처 목록:
${JSON.stringify(sources, null, 2)}`;
}

function buildCompanySummaryPrompt(companyName: string, officialUrl: string, executives: ExecutiveAnalysis[], articles: Article[]) {
  return `너는 CVC/M&A 검토용 스타트업 분석 보고서를 작성하는 전략기획 담당자다.

아래 회사 정보와 경영진 정보를 바탕으로 회사의 경영진 관점 요약을 작성해라.

규칙:
- 근거가 부족한 내용은 “확인 필요”로 표시한다.
- 출처가 있는 정보만 사실로 작성한다.
- 투자 추천 여부를 단정하지 않는다.
- 한국어로 간결하게 작성한다.
- JSON만 반환한다.

출력 형식:
{
  "company_overview": "",
  "key_executives": [],
  "management_strengths": [],
  "potential_risks": [],
  "questions_to_verify": [],
  "one_line_summary": ""
}

입력:
${JSON.stringify({ companyName, officialUrl }, null, 2)}
${JSON.stringify(executives, null, 2)}
${JSON.stringify(articles.slice(0, 30), null, 2)}`;
}

function normalizeCandidate(candidate: ExecutiveCandidate, sourceUrl: string): ExecutiveCandidate | null {
  if (!candidate?.name || !candidate?.title) return null;
  const status = ["current", "past", "unclear"].includes(candidate.current_or_past)
    ? candidate.current_or_past
    : "unclear";
  return {
    name: String(candidate.name).trim(),
    title: String(candidate.title).trim(),
    current_or_past: status,
    evidence: String(candidate.evidence ?? "").trim(),
    source_url: normalizeUrl(candidate.source_url) ?? sourceUrl,
    confidence: Number.isFinite(Number(candidate.confidence)) ? Number(candidate.confidence) : 0,
  };
}

function mergeCandidates(candidates: ExecutiveCandidate[]) {
  const grouped = new Map<string, ExecutiveCandidate>();
  for (const candidate of candidates) {
    const key = `${candidate.name.toLowerCase()}::${candidate.title.toLowerCase()}`;
    const existing = grouped.get(key);
    if (!existing || candidate.confidence > existing.confidence) {
      grouped.set(key, candidate);
    }
  }
  return [...grouped.values()]
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 8);
}

async function extractCandidates(env: Env, companyName: string, pages: PageText[]) {
  const extracted: ExecutiveCandidate[] = [];
  for (const page of pages) {
    const result = await generateJson<ExecutiveCandidate[]>(env, buildExecutivePrompt(companyName, page));
    for (const item of result) {
      const normalized = normalizeCandidate(item, page.url);
      if (normalized) extracted.push(normalized);
    }
  }
  return mergeCandidates(extracted);
}

async function summarizeExecutive(
  env: Env,
  companyName: string,
  candidate: ExecutiveCandidate,
  articles: Article[],
  allCandidates: ExecutiveCandidate[],
  wikidataMatched: boolean,
): Promise<ExecutiveAnalysis> {
  const sourceCandidates = allCandidates.filter((item) => item.name.toLowerCase() === candidate.name.toLowerCase());
  const summary = await generateJson<Partial<ExecutiveAnalysis>>(
    env,
    buildPersonSummaryPrompt(companyName, candidate, [...sourceCandidates, ...articles]),
  );
  const sourceUrls = unique(
    [...toArray(summary.source_urls), ...sourceCandidates.map((item) => item.source_url), ...articles.map((article) => article.url)],
    (url) => url,
  );
  const score = calculateConfidence(candidate, articles, allCandidates, wikidataMatched);

  return {
    name: String(summary.name || candidate.name),
    current_title: String(summary.current_title || candidate.title),
    career_summary: toArray(summary.career_summary),
    recent_news_summary: toArray(summary.recent_news_summary),
    business_implications: toArray(summary.business_implications),
    risks_or_unknowns: toArray(summary.risks_or_unknowns),
    source_urls: sourceUrls,
    confidence_score: score,
    confidence_level: confidenceLevel(score),
    articles,
  };
}

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  try {
    const body = (await request.json().catch(() => null)) as { companyName?: string; officialUrl?: string } | null;
    const companyName = normalizeCompanyName(body?.companyName ?? "");
    if (!companyName) return json({ error: "회사명을 입력해 주세요." }, 400);

    const wikidataUrl = await findOfficialWebsite(companyName);
    const officialUrl = normalizeUrl(body?.officialUrl) ?? wikidataUrl ?? undefined;
    if (!officialUrl) {
      return json({ error: "공식 홈페이지를 찾지 못했습니다. 공식 홈페이지 URL을 직접 입력해 주세요." }, 422);
    }

    const pages = await crawlOfficialPages(officialUrl);
    if (pages.length === 0) {
      return json({ error: "공식 홈페이지에서 분석 가능한 본문을 가져오지 못했습니다." }, 422);
    }

    const allCandidates = await extractCandidates(env, companyName, pages);
    if (allCandidates.length === 0) {
      return json({ error: "공식 페이지에서 경영진 후보를 찾지 못했습니다." }, 422);
    }

    const companyArticles = await searchGdelt(`"${companyName}"`, companyName, undefined, 10);
    const executives: ExecutiveAnalysis[] = [];
    for (const candidate of allCandidates) {
      const articles = await searchPersonArticles(candidate.name, companyName);
      const executive = await summarizeExecutive(env, companyName, candidate, articles, allCandidates, Boolean(wikidataUrl));
      executives.push(executive);
    }

    const allArticles = unique([...companyArticles, ...executives.flatMap((item) => item.articles)], (article) => article.url).sort(
      (a, b) => Date.parse(b.publishedDate) - Date.parse(a.publishedDate),
    );

    const companySummary = await generateJson<CompanySummaryJson>(
      env,
      buildCompanySummaryPrompt(companyName, officialUrl, executives, allArticles),
    );

    const sources = unique(
      [...pages.map((page) => page.url), ...executives.flatMap((item) => item.source_urls), ...allArticles.map((article) => article.url)],
      (url) => url,
    );

    const result: CompanyAnalysis = {
      companyName,
      officialUrl,
      company_overview: String(companySummary.company_overview ?? "확인 필요"),
      key_executives: executives,
      management_strengths: toArray(companySummary.management_strengths),
      potential_risks: toArray(companySummary.potential_risks),
      questions_to_verify: toArray(companySummary.questions_to_verify),
      one_line_summary: String(companySummary.one_line_summary ?? "확인 필요"),
      articles: allArticles,
      sources,
      createdAt: new Date().toISOString(),
    };

    return json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "분석 중 알 수 없는 오류가 발생했습니다.";
    return json({ error: message }, 500);
  }
};
