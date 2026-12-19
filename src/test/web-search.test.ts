import { afterEach, describe, expect, it, vi } from "vitest";
import { searchWeb, shouldSearchWeb } from "@/lib/web-search";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("web search", () => {
  it("uses Tavily and returns safe sources with a summary", async () => {
    vi.stubEnv("TAVILY_API_KEY", "test-key");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          answer: "React is a UI library.",
          results: [
            {
              url: "https://react.dev/learn",
              title: "React docs",
              content: "Official React documentation.",
            },
            { url: "javascript:alert(1)", title: "Invalid", content: "Ignored." },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await searchWeb("latest React docs");

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.tavily.com/search",
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining('"api_key":"test-key"'),
        signal: expect.any(AbortSignal),
      }),
    );
    expect(result.sources).toEqual([{ url: "https://react.dev/learn", title: "React docs" }]);
    expect(result.summary).toContain("React is a UI library.");
    expect(result.summary).toContain("Official React documentation.");
  });

  it("parses DuckDuckGo results when no Tavily key is configured", async () => {
    vi.stubEnv("TAVILY_API_KEY", "");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          `<div class="result results_links">
            <a class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.com%2Fdocs"><b>Example</b> docs</a>
            <a class="result__snippet">Useful &amp; current documentation.</a>
          </div>`,
          { status: 200 },
        ),
      ),
    );

    const result = await searchWeb("Example documentation");

    expect(result.sources).toEqual([{ url: "https://example.com/docs", title: "Example docs" }]);
    expect(result.summary).toContain("Useful & current documentation.");
  });

  it("returns empty results when the search provider fails", async () => {
    vi.stubEnv("TAVILY_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network error")));

    await expect(searchWeb("current weather")).resolves.toEqual({ sources: [], summary: "" });
  });

  it("recognizes current information and factual questions as search intent", () => {
    expect(shouldSearchWeb("What is the current React version?")).toBe(true);
    expect(shouldSearchWeb("Who won the latest election?")).toBe(true);
    expect(shouldSearchWeb("Add a button to this app")).toBe(false);
  });
});
