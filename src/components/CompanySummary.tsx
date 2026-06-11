import type { CompanyAnalysis } from "../types";
import { compactUrl, formatDate } from "../lib/format";

export function CompanySummary({ analysis }: { analysis: CompanyAnalysis }) {
  return (
    <section className="grid gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm lg:grid-cols-[1.2fr_0.8fr]">
      <div>
        <h2 className="text-xl font-semibold text-ink">{analysis.companyName}</h2>
        {analysis.officialUrl && (
          <a className="mt-1 block text-sm font-medium text-blue-700" href={analysis.officialUrl} target="_blank" rel="noreferrer">
            {compactUrl(analysis.officialUrl)}
          </a>
        )}
        <p className="mt-4 text-sm leading-6 text-slate-700">{analysis.company_overview || "회사 설명은 확인 필요입니다."}</p>
        <p className="mt-3 rounded-md bg-panel p-3 text-sm font-medium text-slate-800">{analysis.one_line_summary || "한 줄 요약 확인 필요"}</p>
      </div>
      <dl className="grid gap-3 rounded-md bg-panel p-4 text-sm">
        <div>
          <dt className="text-slate-500">주요 출처 수</dt>
          <dd className="font-semibold text-ink">{analysis.sources.length}</dd>
        </div>
        <div>
          <dt className="text-slate-500">분석 생성 시간</dt>
          <dd className="font-semibold text-ink">{formatDate(analysis.createdAt)}</dd>
        </div>
        <div>
          <dt className="text-slate-500">경영진 후보</dt>
          <dd className="font-semibold text-ink">{analysis.key_executives.length}명</dd>
        </div>
      </dl>
    </section>
  );
}
