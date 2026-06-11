import { RefreshCcw, Search } from "lucide-react";
import type { AnalysisMode, CompanyInput } from "../types";

type Props = {
  input: CompanyInput;
  loading: boolean;
  hasCachedResult: boolean;
  onChange: (input: CompanyInput) => void;
  onSubmit: (forceRefresh?: boolean) => void;
};

function splitLines(value: string) {
  return value
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function SearchForm({ input, loading, hasCachedResult, onChange, onSubmit }: Props) {
  return (
    <form
      className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm lg:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(false);
      }}
    >
      <label className="grid gap-1">
        <span className="text-sm font-medium text-slate-700">회사명</span>
        <input
          className="h-11 rounded-md border border-slate-300 px-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          placeholder="Backbone"
          value={input.companyName}
          onChange={(event) => onChange({ ...input, companyName: event.target.value })}
        />
      </label>
      <label className="grid gap-1">
        <span className="text-sm font-medium text-slate-700">공식 홈페이지 URL</span>
        <input
          className="h-11 rounded-md border border-slate-300 px-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          placeholder="https://playbackbone.com"
          value={input.officialUrl ?? ""}
          onChange={(event) => onChange({ ...input, officialUrl: event.target.value })}
        />
      </label>
      <label className="grid gap-1">
        <span className="text-sm font-medium text-slate-700">회사 식별 키워드</span>
        <textarea
          className="min-h-24 rounded-md border border-slate-300 px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          placeholder="Backbone One&#10;mobile gaming controller"
          value={(input.disambiguationKeywords ?? []).join("\n")}
          onChange={(event) => onChange({ ...input, disambiguationKeywords: splitLines(event.target.value) })}
        />
      </label>
      <label className="grid gap-1">
        <span className="text-sm font-medium text-slate-700">추가 출처 URL</span>
        <textarea
          className="min-h-24 rounded-md border border-slate-300 px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          placeholder="https://example.com/article"
          value={(input.manualSourceUrls ?? []).join("\n")}
          onChange={(event) => onChange({ ...input, manualSourceUrls: splitLines(event.target.value) })}
        />
      </label>
      <label className="grid gap-1">
        <span className="text-sm font-medium text-slate-700">분석 모드</span>
        <select
          className="h-11 rounded-md border border-slate-300 px-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          value={input.analysisMode ?? "source_based"}
          onChange={(event) => onChange({ ...input, analysisMode: event.target.value as AnalysisMode })}
        >
          <option value="source_based">출처 기반 분석</option>
          <option value="quick_llm">빠른 LLM 초안</option>
          <option value="compare">비교</option>
        </select>
      </label>
      <div className="flex items-end gap-3">
        <button
          className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-ink px-4 font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-400"
          type="submit"
          disabled={loading}
        >
          <Search size={18} />
          분석 실행
        </button>
        <button
          className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-slate-300 px-4 font-semibold text-slate-700 disabled:cursor-not-allowed disabled:text-slate-400"
          type="button"
          disabled={loading || !hasCachedResult}
          onClick={() => onSubmit(true)}
        >
          <RefreshCcw size={18} />
          새로 분석
        </button>
      </div>
    </form>
  );
}

