import { Download } from "lucide-react";
import type { CompanyAnalysis } from "../types";
import { downloadCsv, downloadJson } from "../lib/download";

export function DownloadButtons({ analysis }: { analysis: CompanyAnalysis }) {
  return (
    <section className="flex flex-wrap gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <button
        className="inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2 font-semibold text-white"
        onClick={() => downloadJson(analysis)}
      >
        <Download size={18} />
        JSON 다운로드
      </button>
      <button
        className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-4 py-2 font-semibold text-slate-700"
        onClick={() => downloadCsv(analysis)}
      >
        <Download size={18} />
        CSV 다운로드
      </button>
    </section>
  );
}

