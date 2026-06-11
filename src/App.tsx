import { useEffect, useMemo, useState } from "react";
import { ArticleTable } from "./components/ArticleTable";
import { CompanySummary } from "./components/CompanySummary";
import { DownloadButtons } from "./components/DownloadButtons";
import { ExecutiveCard } from "./components/ExecutiveCard";
import { LoadingSteps } from "./components/LoadingSteps";
import { SearchForm } from "./components/SearchForm";
import type { CompanyAnalysis, CompanyInput, PersonAnalysis } from "./types";

const CACHE_TTL = 7 * 24 * 60 * 60 * 1000;

function cacheKey(input: CompanyInput) {
  return `startup-exec:${input.companyName.trim().toLowerCase()}:${(input.officialUrl ?? "").trim().toLowerCase()}:${(input.disambiguationKeywords ?? []).join("|").toLowerCase()}:${(input.manualSourceUrls ?? []).join("|").toLowerCase()}:${input.analysisMode ?? "source_based"}`;
}

function readCache(input: CompanyInput): CompanyAnalysis | null {
  try {
    const raw = localStorage.getItem(cacheKey(input));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt: number; data: CompanyAnalysis };
    if (Date.now() - parsed.savedAt > CACHE_TTL) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCache(input: CompanyInput, data: CompanyAnalysis) {
  localStorage.setItem(cacheKey(input), JSON.stringify({ savedAt: Date.now(), data }));
}

function PersonSection({ title, people }: { title: string; people: PersonAnalysis[] }) {
  if (people.length === 0) return null;
  return (
    <section className="grid gap-3">
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      <div className="grid gap-4 xl:grid-cols-2">
        {people.map((person) => (
          <ExecutiveCard key={`${title}-${person.name}-${person.primaryTitle}`} person={person} />
        ))}
      </div>
    </section>
  );
}

export default function App() {
  const [input, setInput] = useState<CompanyInput>({ companyName: "", officialUrl: "", analysisMode: "source_based" });
  const [analysis, setAnalysis] = useState<CompanyAnalysis | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);

  const hasCachedResult = useMemo(() => Boolean(input.companyName.trim() && readCache(input)), [input]);

  useEffect(() => {
    if (!loading) return;
    const id = window.setInterval(() => setStep((current) => Math.min(current + 1, 5)), 1400);
    return () => window.clearInterval(id);
  }, [loading]);

  async function analyze(forceRefresh = false) {
    setError("");
    const companyName = input.companyName.trim();
    const officialUrl = input.officialUrl?.trim();
    if (!companyName) {
      setError("회사명을 입력해 주세요.");
      return;
    }

    const requestInput: CompanyInput = {
      companyName,
      officialUrl,
      disambiguationKeywords: input.disambiguationKeywords ?? [],
      manualSourceUrls: input.manualSourceUrls ?? [],
      analysisMode: input.analysisMode ?? "source_based",
    };

    if (!forceRefresh) {
      const cached = readCache(requestInput);
      if (cached) {
        setAnalysis(cached);
        return;
      }
    }

    setLoading(true);
    setStep(0);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestInput),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error ?? "분석 요청에 실패했습니다.");
      }
      setAnalysis(payload as CompanyAnalysis);
      writeCache(requestInput, payload as CompanyAnalysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : "알 수 없는 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-white">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="text-2xl font-bold text-ink sm:text-3xl">Startup Executive Intelligence</h1>
            <p className="mt-2 text-sm text-slate-600">공개 출처 기반 경영진, 리더십, 자문, 투자자 분석 대시보드</p>
          </div>
        </header>

        <SearchForm input={input} loading={loading} hasCachedResult={hasCachedResult} onChange={setInput} onSubmit={analyze} />

        {loading && <LoadingSteps active={step} />}
        {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800">{error}</div>}

        {analysis && (
          <>
            <CompanySummary analysis={analysis} />
            <DownloadButtons analysis={analysis} />
            <PersonSection title="경영진" people={analysis.executives} />
            <PersonSection title="리더십" people={analysis.leadership} />
            <PersonSection title="어드바이저" people={analysis.advisors} />
            <PersonSection title="투자자" people={analysis.investors} />
            <PersonSection title="확인 필요 인물" people={analysis.unknownPeople} />
            <ArticleTable articles={analysis.articles} />
          </>
        )}
      </div>
    </main>
  );
}

