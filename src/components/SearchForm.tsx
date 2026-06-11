import { RefreshCcw, Search } from "lucide-react";
import type { CompanyInput } from "../types";

type Props = {
  input: CompanyInput;
  loading: boolean;
  hasCachedResult: boolean;
  onChange: (input: CompanyInput) => void;
  onSubmit: (forceRefresh?: boolean) => void;
};

export function SearchForm({ input, loading, hasCachedResult, onChange, onSubmit }: Props) {
  return (
    <form
      className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm lg:grid-cols-[1fr_1fr_auto_auto]"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(false);
      }}
    >
      <label className="grid gap-1">
        <span className="text-sm font-medium text-slate-700">회사명</span>
        <input
          className="h-11 rounded-md border border-slate-300 px-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          placeholder="Rosebud AI"
          value={input.companyName}
          onChange={(event) => onChange({ ...input, companyName: event.target.value })}
        />
      </label>
      <label className="grid gap-1">
        <span className="text-sm font-medium text-slate-700">공식 홈페이지 URL</span>
        <input
          className="h-11 rounded-md border border-slate-300 px-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          placeholder="https://example.com"
          value={input.officialUrl ?? ""}
          onChange={(event) => onChange({ ...input, officialUrl: event.target.value })}
        />
      </label>
      <button
        className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-md bg-ink px-4 font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-400"
        type="submit"
        disabled={loading}
      >
        <Search size={18} />
        분석 실행
      </button>
      <button
        className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-md border border-slate-300 px-4 font-semibold text-slate-700 disabled:cursor-not-allowed disabled:text-slate-400"
        type="button"
        disabled={loading || !hasCachedResult}
        onClick={() => onSubmit(true)}
      >
        <RefreshCcw size={18} />
        새로 분석
      </button>
    </form>
  );
}
