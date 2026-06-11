export type CompanyInput = {
  companyName: string;
  officialUrl?: string;
};

export type ExecutiveCandidate = {
  name: string;
  title: string;
  current_or_past: "current" | "past" | "unclear";
  evidence: string;
  source_url: string;
  confidence: number;
};

export type Article = {
  title: string;
  url: string;
  source: string;
  publishedDate: string;
  snippet?: string;
  relatedPerson?: string;
  relatedCompany: string;
};

export type ExecutiveAnalysis = {
  name: string;
  current_title: string;
  career_summary: string[];
  recent_news_summary: string[];
  business_implications: string[];
  risks_or_unknowns: string[];
  source_urls: string[];
  confidence_score: number;
  confidence_level: "높음" | "보통" | "낮음" | "확인 필요";
  articles: Article[];
};

export type CompanyAnalysis = {
  companyName: string;
  officialUrl?: string;
  company_overview: string;
  key_executives: ExecutiveAnalysis[];
  management_strengths: string[];
  potential_risks: string[];
  questions_to_verify: string[];
  one_line_summary: string;
  articles: Article[];
  sources: string[];
  createdAt: string;
};

export type PageText = {
  url: string;
  text: string;
};
