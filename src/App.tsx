import { useEffect, useMemo, useState } from "react";
import { ArticleTable } from "./components/ArticleTable";
import { CompanySummary } from "./components/CompanySummary";
import { DownloadButtons } from "./components/DownloadButtons";
import { ExecutiveCard } from "./components/ExecutiveCard";
import { LoadingSteps } from "./components/LoadingSteps";
import { SearchForm } from "./components/SearchForm";
import type { CompanyAnalysis, CompanyInput } from "./types";

const CACHE_TTL = 7 * 24 * 60 * 60 * 1000;

function cacheKey(input: CompanyInput) {
  return `startup-exec:${input.companyName.trim().toLowerCase()}:${(input.officialUrl ?? "").trim().toLowerCase()}`;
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

export default function App() {
  const [input, setInput] = useState<CompanyInput>({ companyName: "", officialUrl: "" });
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

    if (!forceRefresh) {
      const cached = readCache({ companyName, officialUrl });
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
        body: JSON.stringify({ companyName, officialUrl }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error ?? "분석 요청에 실패했습니다.");
      }
      setAnalysis(payload as CompanyAnalysis);
      writeCache({ companyName, officialUrl }, payload as CompanyAnalysis);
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
            <p className="mt-2 text-sm text-slate-600">
              공식 웹페이지와 공개 뉴스 메타데이터 기반 경영진 분석 대시보드
            </p>
          </div>
        </header>

        <SearchForm input={input} loading={loading} hasCachedResult={hasCachedResult} onChange={setInput} onSubmit={analyze} />

        {loading && <LoadingSteps active={step} />}
        {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800">{error}</div>}

        {analysis && (
          <>
            <CompanySummary analysis={analysis} />
            <DownloadButtons analysis={analysis} />
            <section className="grid gap-4 xl:grid-cols-2">
              {analysis.key_executives.map((executive) => (
                <ExecutiveCard key={`${executive.name}-${executive.current_title}`} executive={executive} />
              ))}
            </section>
            <ArticleTable articles={analysis.articles} />
          </>
        )}
      </div>
    </main>
  );
}
