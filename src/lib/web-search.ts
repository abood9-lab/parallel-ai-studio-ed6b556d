import { safeWebSource, type WebSource } from "@/lib/chat-features";

const SEARCH_TIMEOUT_MS = 4_000;
const MAX_RESULTS = 5;
const MAX_QUERY_LENGTH = 500;

interface SearchResult {
  url: string;
  title: string;
  content: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function decodeHtml(value: string): string {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:amp|lt|gt|quot|apos|nbsp);/gi, (entity) => {
      const decoded: Record<string, string> = {
        "&amp;": "&",
        "&lt;": "<",
        "&gt;": ">",
        "&quot;": '"',
        "&apos;": "'",
        "&nbsp;": " ",
      };
      return decoded[entity.toLowerCase()] ?? entity;
    })
    .replace(/&#(x[\da-f]+|\d+);/gi, (entity, code: string) => {
      const point = code.toLowerCase().startsWith("x")
        ? Number.parseInt(code.slice(1), 16)
        : Number.parseInt(code, 10);
      try {
        return String.fromCodePoint(point);
      } catch {
        return entity;
      }
    })
    .replace(/\s+/g, " ")
    .trim();
}

function attribute(attributes: string, name: string): string {
  const match = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(
    attributes,
  );
  return match?.[1] ?? match?.[2] ?? match?.[3] ?? "";
}

function externalSource(href: string, title: string): WebSource | null {
  try {
    const link = new URL(decodeHtml(href), "https://duckduckgo.com");
    if (link.hostname.endsWith("duckduckgo.com") && link.pathname.startsWith("/l/")) {
      const target = link.searchParams.get("uddg");
      if (target) return safeWebSource(target, title);
    }
    if (link.hostname.endsWith("duckduckgo.com")) return null;
    return safeWebSource(link.href, title);
  } catch {
    return null;
  }
}

function parseDuckDuckGo(html: string): { sources: WebSource[]; summary: string } {
  const blocks =
    html.match(
      /<div\b[^>]*class=["'][^"']*\bresult\b[^"']*["'][^>]*>[\s\S]*?(?=<div\b[^>]*class=["'][^"']*\bresult\b[^"']*["']|$)/gi,
    ) ?? [];
  const sources = new Map<string, WebSource>();
  const summaries: string[] = [];

  for (const block of blocks) {
    const links = [...block.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)];
    const resultLink = links.find(([, attributes]) =>
      /\bclass=["'][^"']*\bresult__a\b[^"']*["']/i.test(attributes ?? ""),
    );
    if (!resultLink) continue;

    const title = decodeHtml(resultLink[2] ?? "");
    const source = externalSource(attribute(resultLink[1] ?? "", "href"), title);
    if (!source || sources.has(source.url)) continue;
    sources.set(source.url, source);

    const snippetMatch =
      /<(?:a|div)\b([^>]*)\bclass=["'][^"']*\bresult__snippet\b[^"']*["'][^>]*>([\s\S]*?)<\/(?:a|div)>/i.exec(
        block,
      );
    const snippet = decodeHtml(snippetMatch?.[2] ?? "");
    if (snippet) summaries.push(`- ${source.title}: ${snippet} (${source.url})`);
    if (sources.size >= MAX_RESULTS) break;
  }

  const results = [...sources.values()];
  return {
    sources: results,
    summary: results.length ? summaries.join("\n") : "",
  };
}

function tavilySummary(payloadAnswer: string, results: SearchResult[]): string {
  return [
    payloadAnswer.trim(),
    ...results.map(
      (result) => `- ${result.title}: ${result.content}${result.content ? " " : ""}(${result.url})`,
    ),
  ]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 12_000);
}

export async function searchWeb(
  query: string,
): Promise<{ sources: Array<{ url: string; title: string }>; summary: string }> {
  try {
    if (typeof query !== "string") return { sources: [], summary: "" };
    const normalizedQuery = query.trim().slice(0, MAX_QUERY_LENGTH);
    if (!normalizedQuery) return { sources: [], summary: "" };

    const apiKey = process.env["TAVILY_API_KEY"]?.trim();
    if (apiKey) {
      const response = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: apiKey,
          query: normalizedQuery,
          search_depth: "basic",
          max_results: MAX_RESULTS,
        }),
        signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
      });
      if (!response.ok) return { sources: [], summary: "" };
      const payload: unknown = await response.json();
      if (!isRecord(payload) || !Array.isArray(payload["results"])) {
        return { sources: [], summary: "" };
      }

      const results: SearchResult[] = [];
      const seen = new Set<string>();
      for (const result of payload["results"]) {
        if (!isRecord(result)) continue;
        const source = safeWebSource(
          typeof result["url"] === "string" ? result["url"] : "",
          typeof result["title"] === "string" ? result["title"] : "",
        );
        if (!source || seen.has(source.url)) continue;
        seen.add(source.url);
        results.push({
          ...source,
          content: typeof result["content"] === "string" ? result["content"].slice(0, 2_000) : "",
        });
        if (results.length >= MAX_RESULTS) break;
      }
      if (!results.length) return { sources: [], summary: "" };

      const answer = typeof payload["answer"] === "string" ? payload["answer"] : "";
      return {
        sources: results.map(({ url, title }) => ({ url, title })),
        summary: tavilySummary(answer, results),
      };
    }

    const response = await fetch(
      `https://html.duckduckgo.com/html/?q=${encodeURIComponent(normalizedQuery)}`,
      {
        headers: { Accept: "text/html" },
        signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
      },
    );
    if (!response.ok) return { sources: [], summary: "" };
    return parseDuckDuckGo(await response.text());
  } catch {
    return { sources: [], summary: "" };
  }
}

const SEARCH_INTENT =
  /\b(?:current(?:ly)?|latest|today|tonight|now|live|real[\s-]?time|up-to-date|recent(?:ly)?|news|weather|forecast|stock|price|version|release|documentation|docs|source|sources|citation|citations|who|what|when|where|why|how|which|define|explain|compare|tell me about|information about|facts about)\b|(?:الآن|حالي[ًةا]|اليوم|أحدث|آخر|أخبار|طقس|سعر|إصدار|توثيق|من هو|ما هو|متى|أين|لماذا|كيف|معلومات عن|حقائق عن)/iu;

export function shouldSearchWeb(query: string): boolean {
  return SEARCH_INTENT.test(query);
}
