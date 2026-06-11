export type AnalysisMode = "source_based" | "quick_llm" | "compare";

export type PersonType = "executive" | "leadership" | "advisor" | "investor" | "unknown";

export type CurrentOrPast = "current" | "past" | "unclear";

export type ConfidenceLabel = "confirmed" | "likely" | "unclear";

export type SourceGrade = "official" | "external_verified" | "database" | "news_search" | "manual" | "low_confidence";

export type VerificationGrade = "A" | "B" | "C" | "D" | "E";

export type AnalyzeInput = {
  companyName: string;
  officialUrl?: string;
  disambiguationKeywords?: string[];
  manualSourceUrls?: string[];
  analysisMode?: AnalysisMode;
};

export type CompanyInput = AnalyzeInput;

export type CompanyIdentity = {
  companyName: string;
  normalizedName: string;
  officialUrl?: string;
  domain?: string;
  productKeywords: string[];
  description?: string;
  identityStatus: "confirmed" | "likely" | "unclear";
  identityWarnings: string[];
};

export type CrawledPage = {
  url: string;
  title?: string;
  text: string;
  sourceType: "official_site";
  fetchStatus: "success" | "failed";
  errorMessage?: string;
};

export type PageText = CrawledPage;

export type PersonCandidate = {
  name: string;
  title: string;
  personType: PersonType;
  currentOrPast: CurrentOrPast;
  evidence: string;
  sourceUrl: string;
  sourceType: "official_site";
  confidenceLabel?: ConfidenceLabel;
};

export type ExternalSource = {
  title: string;
  url: string;
  sourceName?: string;
  sourceDomain: string;
  publishedDate?: string;
  snippet?: string;
  sourceType:
    | "funding_article"
    | "interview_article"
    | "partner_case_study"
    | "database_profile"
    | "news_article"
    | "manual_url"
    | "unknown";
  matchedKeywords: string[];
  sourceGrade?: SourceGrade;
  relatedPerson?: string;
};

export type ExternalPersonEvidence = {
  name: string;
  title: string;
  personType: PersonType;
  evidence: string;
  sourceUrl: string;
  sourceType: ExternalSource["sourceType"] | "official_site";
  confidenceLabel?: ConfidenceLabel;
};

export type PersonEvidence = ExternalPersonEvidence & {
  sourceGrade: SourceGrade;
};

export type PersonProfile = {
  name: string;
  titles: string[];
  primaryTitle: string;
  personType: PersonType;
  currentOrPast: CurrentOrPast;
  evidences: PersonEvidence[];
  sourceUrls: string[];
  sourceTypes: string[];
  conflictWarnings: string[];
};

export type PersonAnalysis = {
  name: string;
  primaryTitle: string;
  personType: PersonType;
  verificationGrade: VerificationGrade;
  confirmedFacts: string[];
  interpretation: string[];
  risksOrUnknowns: string[];
  sourceUrls: string[];
};

export type CompanyAnalysisResult = {
  company: CompanyIdentity;
  analysisMode: AnalysisMode;
  sourceSummary: {
    officialSourceCount: number;
    externalSourceCount: number;
    manualSourceCount: number;
    failedSourceCount: number;
  };
  executives: PersonAnalysis[];
  leadership: PersonAnalysis[];
  advisors: PersonAnalysis[];
  investors: PersonAnalysis[];
  unknownPeople: PersonAnalysis[];
  companySummary: {
    oneLineSummary: string;
    managementStrengths: string[];
    potentialRisks: string[];
    questionsToVerify: string[];
  };
  articles: ExternalSource[];
  warnings: string[];
  createdAt: string;
};

export type CompanyAnalysis = CompanyAnalysisResult;

