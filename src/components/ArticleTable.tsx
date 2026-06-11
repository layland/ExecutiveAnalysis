import type { Article } from "../types";
import { compactUrl, formatDate } from "../lib/format";

export function ArticleTable({ articles }: { articles: Article[] }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="mb-4 text-lg font-semibold text-ink">관련 기사</h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2 pr-3">날짜</th>
              <th className="py-2 pr-3">매체</th>
              <th className="py-2 pr-3">제목</th>
              <th className="py-2 pr-3">관련 인물</th>
              <th className="py-2">URL</th>
            </tr>
          </thead>
          <tbody>
            {articles.map((article) => (
              <tr key={`${article.url}-${article.relatedPerson}`} className="border-b border-slate-100">
                <td className="py-3 pr-3 text-slate-600">{formatDate(article.publishedDate)}</td>
                <td className="py-3 pr-3 text-slate-700">{article.source || "미상"}</td>
                <td className="py-3 pr-3 font-medium text-ink">{article.title}</td>
                <td className="py-3 pr-3 text-slate-700">{article.relatedPerson || "-"}</td>
                <td className="py-3">
                  <a className="text-blue-700" href={article.url} target="_blank" rel="noreferrer">
                    {compactUrl(article.url)}
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {articles.length === 0 && <p className="py-6 text-sm text-slate-500">GDELT 기사 결과가 없습니다.</p>}
      </div>
    </section>
  );
}
