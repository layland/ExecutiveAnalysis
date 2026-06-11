import type { PersonAnalysis } from "../types";
import { compactUrl, verificationClass } from "../lib/format";

function ListBlock({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h4 className="mb-1 text-sm font-semibold text-slate-800">{title}</h4>
      {items.length > 0 ? (
        <ul className="grid gap-1 text-sm leading-6 text-slate-700">
          {items.map((item, index) => (
            <li key={`${title}-${index}`}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-500">확인 필요</p>
      )}
    </div>
  );
}

export function ExecutiveCard({ person }: { person: PersonAnalysis }) {
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-ink">{person.name}</h3>
          <p className="text-sm text-slate-600">{person.primaryTitle || "직함 확인 필요"}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ring-1 ${verificationClass(person.verificationGrade)}`}>
          검증 {person.verificationGrade}
        </span>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <ListBlock title="확인된 사실" items={person.confirmedFacts} />
        <ListBlock title="해석" items={person.interpretation} />
        <ListBlock title="리스크 및 확인 필요" items={person.risksOrUnknowns} />
      </div>
      <div className="mt-4">
        <h4 className="mb-2 text-sm font-semibold text-slate-800">출처 URL</h4>
        <div className="flex flex-wrap gap-2">
          {person.sourceUrls.map((url) => (
            <a
              key={url}
              className="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-blue-700"
              href={url}
              target="_blank"
              rel="noreferrer"
            >
              {compactUrl(url)}
            </a>
          ))}
        </div>
      </div>
    </article>
  );
}

