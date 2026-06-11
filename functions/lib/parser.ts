export function parseJsonFromText<T>(text: string): T {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstArray = cleaned.indexOf("[");
    const lastArray = cleaned.lastIndexOf("]");
    const firstObject = cleaned.indexOf("{");
    const lastObject = cleaned.lastIndexOf("}");
    if (firstArray !== -1 && lastArray > firstArray) {
      return JSON.parse(cleaned.slice(firstArray, lastArray + 1)) as T;
    }
    if (firstObject !== -1 && lastObject > firstObject) {
      return JSON.parse(cleaned.slice(firstObject, lastObject + 1)) as T;
    }
    throw new Error("Gemini 응답 JSON 파싱에 실패했습니다.");
  }
}

export function unique<T>(items: T[], key: (item: T) => string) {
  const seen = new Set<string>();
  return items.filter((item) => {
    const id = key(item).toLowerCase();
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}
