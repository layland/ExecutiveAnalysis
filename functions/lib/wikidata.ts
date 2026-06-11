import { normalizeUrl } from "./normalize";

export async function findOfficialWebsite(companyName: string): Promise<string | null> {
  try {
    const query = `
      SELECT ?item ?itemLabel ?website WHERE {
        ?item rdfs:label "${companyName.replace(/"/g, '\\"')}"@en.
        OPTIONAL { ?item wdt:P856 ?website. }
        SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
      }
      LIMIT 5
    `;
    const url = new URL("https://query.wikidata.org/sparql");
    url.searchParams.set("query", query);
    url.searchParams.set("format", "json");

    const response = await fetch(url.toString(), {
      headers: {
        Accept: "application/sparql-results+json",
        "User-Agent": "startup-exec-dashboard/0.1",
      },
    });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      results?: { bindings?: Array<{ website?: { value?: string } }> };
    };
    const website = data.results?.bindings?.find((item) => item.website?.value)?.website?.value;
    return normalizeUrl(website) ?? null;
  } catch {
    return null;
  }
}
