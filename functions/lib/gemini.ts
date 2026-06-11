import { parseJsonFromText } from "./parser";

type Env = {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function generateJson<T>(env: Env, prompt: string): Promise<T> {
  const key = env.GEMINI_API_KEY;
  if (!key) {
    throw new Error("Gemini API key가 없습니다. Cloudflare Pages 환경변수 GEMINI_API_KEY를 설정해 주세요.");
  }

  const model = env.GEMINI_MODEL || "gemini-1.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
  let lastError = "Gemini API 호출에 실패했습니다.";

  for (let attempt = 0; attempt < 3; attempt += 1) {
    console.log("[gemini] request", { model, attempt: attempt + 1 });
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
        },
      }),
    });
    console.log("[gemini] response", { model, attempt: attempt + 1, status: response.status, ok: response.ok });

    if (response.ok) {
      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
      if (!text.trim()) throw new Error("Gemini API가 빈 응답을 반환했습니다.");
      return parseJsonFromText<T>(text);
    }

    const body = await response.text();
    if (response.status === 429) lastError = "Gemini quota가 초과되었거나 요청이 제한되었습니다.";
    else if (response.status === 503) lastError = "Gemini 서비스가 일시적으로 사용할 수 없습니다.";
    else lastError = `Gemini API 오류(${response.status}): ${body.slice(0, 240)}`;

    if (response.status !== 429 && response.status !== 503) break;
    await sleep(700 * 2 ** attempt);
  }

  throw new Error(lastError);
}
