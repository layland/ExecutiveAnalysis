import { crawlOfficialPages } from "../lib/crawler";
import { generateJson } from "../lib/gemini";
import { searchExternalSources } from "../lib/gdelt";
import { findOfficialWebsite } from "../lib/wikidata";
import { normalizeCompanyName, normalizeUrl } from "../lib/normalize";
import { unique } from "../lib/parser";
import type {
  AnalysisMode,
  AnalyzeInput,
  CompanyAnalysisResult,
  CompanyIdentity,
  ConfidenceLabel,
  CrawledPage,
  CurrentOrPast,
  ExternalPersonEvidence,
  ExternalSource,
  PersonAnalysis,
  PersonCandidate,
  PersonEvidence,
  PersonProfile,
  PersonType,
  SourceGrade,
  VerificationGrade,
} from "../lib/types";

type Env = {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
};

type PersonSummaryJson = {
  confirmedFacts?: string[];
  interpretation?: string[];
  risksOrUnknowns?: string[];
};

type CompanySummaryJson = {
  oneLineSummary?: string;
  managementStrengths?: string[];
  potentialRisks?: string[];
  questionsToVerify?: string[];
};

function json(data: unknown, status = 200) {
  return Response.json(data, { status });
}

function toArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => String(item)).filter(Boolean) : [];
}

function uniqueStrings(values: string[]) {
  return [...new Set(values.filter(Boolean))];
}

function domainFromUrl(url?: string) {
  if (!url) return undefined;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return undefined;
  }
}

function normalizeStatus(value: unknown): CurrentOrPast {
  return value === "current" || value === "past" || value === "unclear" ? value : "unclear";
}

function normalizePersonType(value: unknown, title = ""): PersonType {
  if (value === "executive" || value === "leadership" || value === "advisor" || value === "investor" || value === "unknown") {
    return value;
  }
  const lowered = title.toLowerCase();
  if (/(founder|co-founder|ceo|chief executive|cto|coo|cfo|president)/.test(lowered)) return "executive";
  if (/(advisor|board member|scientific advisor)/.test(lowered)) return "advisor";
  if (/(investor|backer|vc|venture partner|angel)/.test(lowered)) return "investor";
  if (/(vp|head of|general manager|lead)/.test(lowered)) return "leadership";
  return "unknown";
}

function normalizeConfidenceLabel(value: unknown): ConfidenceLabel {
  return value === "confirmed" || value === "likely" || value === "unclear" ? value : "unclear";
}

function sourceGrade(sourceType: ExternalSource["sourceType"] | "official_site"): SourceGrade {
  if (sourceType === "official_site") return "official";
  if (sourceType === "manual_url") return "manual";
  if (sourceType === "database_profile") return "database";
  if (sourceType === "funding_article" || sourceType === "interview_article" || sourceType === "partner_case_study") {
    return "external_verified";
  }
  if (sourceType === "news_article") return "news_search";
  return "low_confidence";
}

function buildCompanyIdentity(input: AnalyzeInput, officialUrl?: string): CompanyIdentity {
  const normalizedName = normalizeCompanyName(input.companyName);
  const domain = domainFromUrl(officialUrl);
  const productKeywords = uniqueStrings([...(input.disambiguationKeywords ?? []), domain ?? ""]);
  const identityWarnings: string[] = [];
  if (!officialUrl) identityWarnings.push("Official URL could not be resolved.");
  if (normalizedName.length <= 4 && productKeywords.length === 0) {
    identityWarnings.push("Company name is short or generic; add disambiguation keywords.");
  }
  return {
    companyName: normalizedName,
    normalizedName: normalizedName.toLowerCase(),
    officialUrl,
    domain,
    productKeywords,
    identityStatus: input.officialUrl ? "confirmed" : officialUrl ? "likely" : "unclear",
    identityWarnings,
  };
}

function buildOfficialPeoplePrompt(company: CompanyIdentity, page: CrawledPage) {
  return `You are extracting people from official startup/company pages.

Return JSON only. Extract executives, leadership, advisors, investors, and unknown people from the page text.
Do not infer facts not supported by the page. Angel investors and advisors must not be classified as executives.

Output:
[
  {
    "name": "",
    "title": "",
    "personType": "executive|leadership|advisor|investor|unknown",
    "currentOrPast": "current|past|unclear",
    "evidence": "",
    "sourceUrl": "",
    "sourceType": "official_site",
    "confidenceLabel": "confirmed|likely|unclear"
  }
]

Company: ${company.companyName}
Official URL: ${company.officialUrl ?? ""}
Page URL: ${page.url}
Page text:
${page.text}`;
}

function buildExternalEvidencePrompt(company: CompanyIdentity, sources: ExternalSource[]) {
  return `You are extracting founder/CEO and role evidence from source metadata.

Use only the provided titles, snippets, dates, and URLs. Do not invent facts. Separate advisors and investors from executives.
Return JSON only.

Output:
[
  {
    "name": "",
    "title": "",
    "personType": "executive|leadership|advisor|investor|unknown",
    "evidence": "",
    "sourceUrl": "",
    "sourceType": "funding_article|interview_article|partner_case_study|database_profile|news_article|manual_url|unknown",
    "confidenceLabel": "confirmed|likely|unclear"
  }
]

Company: ${company.companyName}
Disambiguation keywords: ${company.productKeywords.join(", ")}
Sources:
${JSON.stringify(
  sources.map((source) => ({
    title: source.title,
    url: source.url,
    sourceDomain: source.sourceDomain,
    publishedDate: source.publishedDate,
    snippet: source.snippet,
    sourceType: source.sourceType,
  })),
  null,
  2,
)}`;
}

function buildPersonSummaryPrompt(profile: PersonProfile, grade: VerificationGrade) {
  return `You are writing a conservative source-based executive intelligence summary.

Use only the evidence below. Separate confirmed facts from interpretation and risks/unknowns. Return JSON only.

Output:
{
  "confirmedFacts": [],
  "interpretation": [],
  "risksOrUnknowns": []
}

Person:
${JSON.stringify({ ...profile, verificationGrade: grade }, null, 2)}`;
}

function buildCompanySummaryPrompt(company: CompanyIdentity, people: PersonAnalysis[], sources: ExternalSource[], warnings: string[]) {
  return `Write a conservative company management summary from source-based findings.
Do not recommend investment. Do not overstate weak signals. Return JSON only.

Output:
{
  "oneLineSummary": "",
  "managementStrengths": [],
  "potentialRisks": [],
  "questionsToVerify": []
}

Company:
${JSON.stringify(company, null, 2)}
People:
${JSON.stringify(people, null, 2)}
Sources:
${JSON.stringify(sources.slice(0, 30), null, 2)}
Warnings:
${JSON.stringify(warnings, null, 2)}`;
}

function normalizeOfficialCandidate(item: Partial<PersonCandidate>, fallbackUrl: string): PersonCandidate | null {
  if (!item?.name || !item?.title) return null;
  const title = String(item.title).trim();
  return {
    name: String(item.name).trim(),
    title,
    personType: normalizePersonType(item.personType, title),
    currentOrPast: normalizeStatus(item.currentOrPast),
    evidence: String(item.evidence ?? "").trim(),
    sourceUrl: normalizeUrl(item.sourceUrl) ?? fallbackUrl,
    sourceType: "official_site",
    confidenceLabel: normalizeConfidenceLabel(item.confidenceLabel),
  };
}

function normalizeExternalEvidence(item: Partial<ExternalPersonEvidence>): ExternalPersonEvidence | null {
  if (!item?.name || !item?.title || !item?.sourceUrl) return null;
  const title = String(item.title).trim();
  const sourceUrl = normalizeUrl(item.sourceUrl);
  if (!sourceUrl) return null;
  const sourceType = item.sourceType && item.sourceType !== "official_site" ? item.sourceType : "unknown";
  return {
    name: String(item.name).trim(),
    title,
    personType: normalizePersonType(item.personType, title),
    evidence: String(item.evidence ?? "").trim(),
    sourceUrl,
    sourceType,
    confidenceLabel: normalizeConfidenceLabel(item.confidenceLabel),
  };
}

async function extractOfficialCandidates(env: Env, company: CompanyIdentity, pages: CrawledPage[]) {
  const candidates: PersonCandidate[] = [];
  for (const page of pages) {
    const result = await generateJson<Partial<PersonCandidate>[]>(env, buildOfficialPeoplePrompt(company, page));
    for (const item of result) {
      const normalized = normalizeOfficialCandidate(item, page.url);
      if (normalized) candidates.push(normalized);
    }
  }
  return unique(candidates, (candidate) => `${candidate.name.toLowerCase()}::${candidate.title.toLowerCase()}::${candidate.sourceUrl}`);
}

async function extractExternalEvidence(env: Env, company: CompanyIdentity, sources: ExternalSource[]) {
  if (sources.length === 0) return [];
  const result = await generateJson<Partial<ExternalPersonEvidence>[]>(env, buildExternalEvidencePrompt(company, sources));
  return unique(
    result.map(normalizeExternalEvidence).filter((item): item is ExternalPersonEvidence => Boolean(item)),
    (item) => `${item.name.toLowerCase()}::${item.title.toLowerCase()}::${item.sourceUrl}`,
  );
}

function manualSources(urls: string[] = []): ExternalSource[] {
  return urls
    .map((url) => normalizeUrl(url))
    .filter((url): url is string => Boolean(url))
    .map((url) => ({
      title: url,
      url,
      sourceDomain: domainFromUrl(url) ?? "",
      sourceName: domainFromUrl(url) ?? "",
      sourceType: "manual_url" as const,
      sourceGrade: "manual" as const,
      matchedKeywords: [],
    }));
}

function mergeProfiles(officialCandidates: PersonCandidate[], externalEvidence: ExternalPersonEvidence[]): PersonProfile[] {
  const grouped = new Map<string, PersonProfile>();
  const addEvidence = (evidence: PersonEvidence) => {
    const key = evidence.name.toLowerCase();
    const existing = grouped.get(key);
    if (!existing) {
      grouped.set(key, {
        name: evidence.name,
        titles: [evidence.title],
        primaryTitle: evidence.title,
        personType: evidence.personType,
        currentOrPast: evidence.sourceType === "official_site" ? (evidence as PersonEvidence & { currentOrPast?: CurrentOrPast }).currentOrPast ?? "unclear" : "unclear",
        evidences: [evidence],
        sourceUrls: [evidence.sourceUrl],
        sourceTypes: [evidence.sourceType],
        conflictWarnings: [],
      });
      return;
    }
    if (!existing.titles.includes(evidence.title)) existing.titles.push(evidence.title);
    if (!existing.sourceUrls.includes(evidence.sourceUrl)) existing.sourceUrls.push(evidence.sourceUrl);
    if (!existing.sourceTypes.includes(evidence.sourceType)) existing.sourceTypes.push(evidence.sourceType);
    existing.evidences.push(evidence);
    if (existing.personType !== evidence.personType && evidence.personType !== "unknown") {
      existing.conflictWarnings.push(`Conflicting role: ${existing.personType} vs ${evidence.personType}`);
    }
    if (existing.personType === "unknown" || evidence.personType === "executive") existing.personType = evidence.personType;
    if (existing.primaryTitle === "unknown" || /founder|ceo/i.test(evidence.title)) existing.primaryTitle = evidence.title;
  };

  for (const candidate of officialCandidates) {
    addEvidence({
      name: candidate.name,
      title: candidate.title,
      personType: candidate.personType,
      evidence: candidate.evidence,
      sourceUrl: candidate.sourceUrl,
      sourceType: "official_site",
      sourceGrade: "official",
      confidenceLabel: candidate.confidenceLabel,
      currentOrPast: candidate.currentOrPast,
    } as PersonEvidence & { currentOrPast: CurrentOrPast });
  }
  for (const evidence of externalEvidence) {
    addEvidence({ ...evidence, sourceGrade: sourceGrade(evidence.sourceType) });
  }
  return [...grouped.values()];
}

function verificationGrade(profile: PersonProfile): VerificationGrade {
  const officialCount = profile.evidences.filter((item) => item.sourceGrade === "official").length;
  const externalCount = profile.evidences.filter((item) => item.sourceGrade !== "official").length;
  if (officialCount > 0 && externalCount >= 2) return "A";
  if (officialCount > 0 && externalCount >= 1) return "B";
  if (officialCount > 0) return "C";
  if (externalCount > 0) return "D";
  return "E";
}

async function summarizeProfile(env: Env, profile: PersonProfile): Promise<PersonAnalysis> {
  const grade = verificationGrade(profile);
  const summary = await generateJson<PersonSummaryJson>(env, buildPersonSummaryPrompt(profile, grade));
  return {
    name: profile.name,
    primaryTitle: profile.primaryTitle,
    personType: profile.personType,
    verificationGrade: grade,
    confirmedFacts: toArray(summary.confirmedFacts),
    interpretation: toArray(summary.interpretation),
    risksOrUnknowns: uniqueStrings([...toArray(summary.risksOrUnknowns), ...profile.conflictWarnings]),
    sourceUrls: profile.sourceUrls,
  };
}

function splitPeople(people: PersonAnalysis[]) {
  return {
    executives: people.filter((person) => person.personType === "executive"),
    leadership: people.filter((person) => person.personType === "leadership"),
    advisors: people.filter((person) => person.personType === "advisor"),
    investors: people.filter((person) => person.personType === "investor"),
    unknownPeople: people.filter((person) => person.personType === "unknown"),
  };
}

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  let stage = "start";
  try {
    const body = (await request.json().catch(() => null)) as AnalyzeInput | null;
    const companyName = normalizeCompanyName(body?.companyName ?? "");
    if (!companyName) return json({ error: "회사명을 입력해 주세요." }, 400);

    const input: AnalyzeInput = {
      companyName,
      officialUrl: body?.officialUrl,
      disambiguationKeywords: body?.disambiguationKeywords ?? [],
      manualSourceUrls: body?.manualSourceUrls ?? [],
      analysisMode: body?.analysisMode ?? "source_based",
    };
    const analysisMode: AnalysisMode = input.analysisMode ?? "source_based";
    const warnings: string[] = [];
    if (analysisMode !== "source_based") {
      warnings.push(`${analysisMode} mode is accepted but currently handled by the source_based pipeline.`);
    }

    console.log("[analyze] start", {
      companyName,
      hasProvidedOfficialUrl: Boolean(input.officialUrl),
      disambiguationKeywordCount: input.disambiguationKeywords?.length ?? 0,
      manualSourceCount: input.manualSourceUrls?.length ?? 0,
      analysisMode,
    });

    stage = "identity";
    const requestedOfficialUrl = normalizeUrl(input.officialUrl);
    const wikidataUrl = requestedOfficialUrl ? null : await findOfficialWebsite(companyName);
    const officialUrl = requestedOfficialUrl ?? wikidataUrl ?? undefined;
    const company = buildCompanyIdentity(input, officialUrl);
    warnings.push(...company.identityWarnings);
    console.log("[analyze] identity_complete", { companyName, officialUrl, identityStatus: company.identityStatus });

    stage = "crawl";
    const pages = officialUrl ? await crawlOfficialPages(officialUrl) : [];
    console.log("[analyze] pages_collected", { companyName, count: pages.length, urls: pages.map((page) => page.url) });

    stage = "official_people";
    const officialCandidates = pages.length > 0 ? await extractOfficialCandidates(env, company, pages) : [];
    console.log("[analyze] official_people_extracted", {
      companyName,
      count: officialCandidates.length,
      people: officialCandidates.map((candidate) => ({ name: candidate.name, title: candidate.title, personType: candidate.personType })),
    });

    const hasOfficialExecutive = officialCandidates.some(
      (candidate) => candidate.personType === "executive" && candidate.currentOrPast !== "past" && Boolean(candidate.evidence),
    );
    if (!hasOfficialExecutive) warnings.push("No current executive was confirmed from official sources; external fallback was used.");

    stage = "external_sources";
    const discoveredSources = await searchExternalSources(companyName, company.productKeywords);
    const manual = manualSources(input.manualSourceUrls);
    const externalSources = unique([...discoveredSources, ...manual], (source) => source.url).map((source) => ({
      ...source,
      sourceGrade: source.sourceGrade ?? sourceGrade(source.sourceType),
    }));
    console.log("[analyze] external_sources_collected", {
      companyName,
      discoveredCount: discoveredSources.length,
      manualCount: manual.length,
      totalCount: externalSources.length,
    });

    stage = "external_evidence";
    const externalEvidence = await extractExternalEvidence(env, company, externalSources);
    console.log("[analyze] external_evidence_extracted", {
      companyName,
      count: externalEvidence.length,
      people: externalEvidence.map((item) => ({ name: item.name, title: item.title, personType: item.personType })),
    });

    stage = "merge_profiles";
    const profiles = mergeProfiles(officialCandidates, externalEvidence);
    console.log("[analyze] profiles_merged", { companyName, count: profiles.length });
    if (profiles.length === 0) {
      return json({ error: "분석 가능한 인물 정보를 찾지 못했습니다.", warnings }, 422);
    }

    stage = "person_summaries";
    const people = await Promise.all(profiles.map((profile) => summarizeProfile(env, profile)));
    const grouped = splitPeople(people);

    stage = "company_summary";
    const companySummary = await generateJson<CompanySummaryJson>(
      env,
      buildCompanySummaryPrompt(company, people, externalSources, warnings),
    );

    const result: CompanyAnalysisResult = {
      company,
      analysisMode,
      sourceSummary: {
        officialSourceCount: pages.length,
        externalSourceCount: externalSources.filter((source) => source.sourceType !== "manual_url").length,
        manualSourceCount: manual.length,
        failedSourceCount: 0,
      },
      ...grouped,
      companySummary: {
        oneLineSummary: String(companySummary.oneLineSummary ?? "확인 필요"),
        managementStrengths: toArray(companySummary.managementStrengths),
        potentialRisks: toArray(companySummary.potentialRisks),
        questionsToVerify: uniqueStrings([...toArray(companySummary.questionsToVerify), ...warnings]),
      },
      articles: externalSources,
      warnings,
      createdAt: new Date().toISOString(),
    };

    console.log("[analyze] complete", {
      companyName,
      executiveCount: result.executives.length,
      leadershipCount: result.leadership.length,
      advisorCount: result.advisors.length,
      investorCount: result.investors.length,
      sourceCount: result.articles.length,
    });
    return json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "분석 중 알 수 없는 오류가 발생했습니다.";
    console.error("[analyze] failed", { stage, message });
    return json({ error: message }, 500);
  }
};

