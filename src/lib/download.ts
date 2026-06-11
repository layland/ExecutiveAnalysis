import type { CompanyAnalysis, PersonAnalysis } from "../types";

function downloadBlob(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function csvEscape(value: unknown) {
  const text = Array.isArray(value) ? value.join(" | ") : String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

function allPeople(analysis: CompanyAnalysis): PersonAnalysis[] {
  return [...analysis.executives, ...analysis.leadership, ...analysis.advisors, ...analysis.investors, ...analysis.unknownPeople];
}

export function downloadJson(analysis: CompanyAnalysis) {
  const safeName = analysis.company.companyName.replace(/[^\w가-힣]+/g, "_");
  downloadBlob(`${safeName}_executive_analysis.json`, JSON.stringify(analysis, null, 2), "application/json;charset=utf-8");
}

export function downloadCsv(analysis: CompanyAnalysis) {
  const rows = [
    [
      "company",
      "name",
      "title",
      "person_type",
      "verification_grade",
      "confirmed_facts",
      "interpretation",
      "risks_or_unknowns",
      "source_urls",
    ],
  ];

  for (const person of allPeople(analysis)) {
    rows.push([
      analysis.company.companyName,
      person.name,
      person.primaryTitle,
      person.personType,
      person.verificationGrade,
      person.confirmedFacts.join(" | "),
      person.interpretation.join(" | "),
      person.risksOrUnknowns.join(" | "),
      person.sourceUrls.join(" | "),
    ]);
  }

  const csv = "\uFEFF" + rows.map((row) => row.map(csvEscape).join(",")).join("\n");
  const safeName = analysis.company.companyName.replace(/[^\w가-힣]+/g, "_");
  downloadBlob(`${safeName}_executive_analysis.csv`, csv, "text/csv;charset=utf-8");
}

