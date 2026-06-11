import { CheckCircle2, Loader2 } from "lucide-react";

const steps = [
  "회사명 정규화",
  "공식 웹사이트 확인",
  "공식 페이지 본문 추출",
  "Gemini 경영진 후보 추출",
  "GDELT 기사 검색",
  "인물별 요약 및 신뢰도 계산",
];

export function LoadingSteps({ active }: { active: number }) {
  return (
    <div className="rounded-lg border border-blue-100 bg-blue-50 p-4">
      <div className="mb-3 flex items-center gap-2 font-semibold text-blue-900">
        <Loader2 className="animate-spin" size={18} />
        분석 진행 중
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {steps.map((step, index) => (
          <div
            key={step}
            className={`flex items-center gap-2 text-sm ${index <= active ? "text-blue-950" : "text-slate-500"}`}
          >
            {index < active ? <CheckCircle2 size={16} /> : <span className="h-4 w-4 rounded-full border border-current" />}
            {step}
          </div>
        ))}
      </div>
    </div>
  );
}
