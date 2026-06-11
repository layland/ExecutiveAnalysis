import type { CompanyAnalysis } from "../types";
import { compactUrl, formatDate } from "../lib/format";

export function CompanySummary({ analysis }: { analysis: CompanyAnalysis }) {
  const sourceSummary = analysis.sourceSummary;
  return (
    <section className="grid gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm lg:grid-cols-[1.2fr_0.8fr]">
      <div>
        <h2 className="text-xl font-semibold text-ink">{analysis.company.companyName}</h2>
        {analysis.company.officialUrl && (
          <a className="mt-1 block text-sm font-medium text-blue-700" href={analysis.company.officialUrl} target="_blank" rel="noreferrer">
            {compactUrl(analysis.company.officialUrl)}
          </a>
        )}
        <p className="mt-4 text-sm leading-6 text-slate-700">{analysis.companySummary.oneLineSummary || "확인 필요"}</p>
        {analysis.warnings.length > 0 && (
          <ul className="mt-3 grid gap-1 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
            {analysis.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        )}
      </div>
      <dl className="grid gap-3 rounded-md bg-panel p-4 text-sm">
        <div>
          <dt className="text-slate-500">회사 식별 상태</dt>
          <dd className="font-semibold text-ink">{analysis.company.identityStatus}</dd>
        </div>
        <div>
          <dt className="text-slate-500">출처 현황</dt>
          <dd className="font-semibold text-ink">
            공식 {sourceSummary.officialSourceCount} · 외부 {sourceSummary.externalSourceCount} · 수동 {sourceSummary.manualSourceCount}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">분석 생성 시간</dt>
          <dd className="font-semibold text-ink">{formatDate(analysis.createdAt)}</dd>
        </div>
        <div>
          <dt className="text-slate-500">인물 분류</dt>
          <dd className="font-semibold text-ink">
            경영진 {analysis.executives.length} · 리더십 {analysis.leadership.length} · 자문 {analysis.advisors.length} · 투자자 {analysis.investors.length}
          </dd>
        </div>
      </dl>
    </section>
  );
}

