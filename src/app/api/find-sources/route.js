import { measure } from "../../../lib/measure";
import { getSignedInUser } from "../../../lib/auth/server";

export const maxDuration = 120;

function rebuildAbstract(index) {
  if (!index || typeof index !== "object") return "";
  const words = [];
  for (const [word, positions] of Object.entries(index)) {
    if (Array.isArray(positions)) positions.forEach((position) => (words[position] = word));
  }
  return words.filter(Boolean).join(" ").slice(0, 1500);
}

async function searchIndex(url) {
  const request = () => fetch(url, { cache: "no-store", signal: AbortSignal.timeout(6000), headers: { Accept: "application/json" } });
  const first = await request().catch(() => null);
  if (first && first.status < 500) return first;
  await first?.body?.cancel();
  await new Promise(resolve => setTimeout(resolve, 300));
  return request();
}

async function handleGET(request) {
  const account = await getSignedInUser();
  if (account.error) return Response.json({ error: account.error }, { status: account.status });
  const query = new URL(request.url).searchParams.get("q")?.trim();
  if (!query || query.length < 3 || query.length > 200) {
    return Response.json({ error: "Enter a search of 3 to 200 characters." }, { status: 400 });
  }

  const url = new URL("https://api.openalex.org/works");
  url.searchParams.set("search", query);
  url.searchParams.set("per-page", "10");
  url.searchParams.set("filter", "has_doi:true,type:article|book|book-chapter|dissertation");
  url.searchParams.set("select", "id,title,publication_year,doi,authorships,primary_location,abstract_inverted_index");

  const crossref = new URL(request.url).searchParams.get("index") === "crossref";
  if (crossref) {
    url.href = "https://api.crossref.org/works";
    url.searchParams.set("query.bibliographic", query);
    url.searchParams.set("rows", "10");
  } else if (process.env.OPENALEX_API_KEY) {
    url.searchParams.set("api_key", process.env.OPENALEX_API_KEY);
  }
  try {
    const response = await searchIndex(url);
    if (!response.ok) {
      return Response.json({ error: `The scholarly index returned status ${response.status}. Try again shortly.` }, { status: 502 });
    }
    const data = await response.json();
    if (crossref) {
      const results = data.message.items.filter(item => item.DOI && item.title?.[0]).map(item => ({
        id: "https://doi.org/" + item.DOI,
        doi: item.DOI,
        title: item.title[0].slice(0, 300),
        authors: (item.author || []).slice(0,20).map(a => [a.given, a.family || a.name].filter(Boolean).join(" ")).filter(Boolean),
        year: item.issued?.["date-parts"]?.[0]?.[0] || "",
        venue: item["container-title"]?.[0] || "",
        abstract: ""
      }));
      return Response.json({ results });
    }
    const results = data.results
      .filter((work) => work.title && work.doi)
      .map((work) => ({
        id: work.id,
        title: String(work.title).slice(0, 300),
        year: work.publication_year || "",
        doi: String(work.doi).replace(/^https?:\/\/doi\.org\//i, ""),
        authors: (work.authorships || []).map((entry) => entry.author?.display_name).filter(Boolean).slice(0, 20),
        venue: work.primary_location?.source?.display_name || "",
        abstract: rebuildAbstract(work.abstract_inverted_index)
      }));
    return Response.json({ results });
  } catch {
    return Response.json({ error: "Could not reach the scholarly index. Please retry in a moment." }, { status: 502 });
  }
}

export const GET = measure("find-sources GET", handleGET);
