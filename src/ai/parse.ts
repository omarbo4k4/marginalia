export interface Candidate { title: string; genre: string; fact: string; sourceUrl: string; quote: string; }
export interface AiUsage { inputTokens: number; outputTokens: number; searches: number; }

const FIELDS = ["title", "genre", "fact", "sourceUrl", "quote"] as const;
const zero = (): AiUsage => ({ inputTokens: 0, outputTokens: 0, searches: 0 });
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** Find the end index of the balanced array starting at `start`, respecting strings. */
function arrayEnd(s: string, start: number): number {
  let depth = 0;
  let inStr = false;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (c === "\\") i++;
      else if (c === '"') inStr = false;
    } else if (c === '"') inStr = true;
    else if (c === "[") depth++;
    else if (c === "]" && --depth === 0) return i;
  }
  return -1;
}

export function parseCandidates(modelText: string): Candidate[] {
  try {
    for (let i = modelText.indexOf("["); i !== -1; i = modelText.indexOf("[", i + 1)) {
      const end = arrayEnd(modelText, i);
      if (end === -1) continue;
      let parsed: unknown;
      try {
        parsed = JSON.parse(modelText.slice(i, end + 1));
      } catch {
        continue;
      }
      if (!Array.isArray(parsed)) continue;
      return parsed.filter(
        (x): x is Candidate =>
          !!x && typeof x === "object" && FIELDS.every((f) => typeof (x as Record<string, unknown>)[f] === "string"),
      ).map((x) => ({ title: x.title, genre: x.genre, fact: x.fact, sourceUrl: x.sourceUrl, quote: x.quote }));
    }
  } catch {
    // fall through
  }
  return [];
}

function parseJson(raw: string): Record<string, any> | null {
  try {
    const v = JSON.parse(raw);
    return v && typeof v === "object" ? v : null;
  } catch {
    return null;
  }
}

export function parseCliResult(raw: string): { text: string; usage: AiUsage } {
  const o = parseJson(raw);
  if (!o) return { text: "", usage: zero() };
  const usage = zero();
  const mu = o.modelUsage;
  if (mu && typeof mu === "object") {
    for (const m of Object.values<any>(mu)) {
      usage.inputTokens += num(m?.inputTokens);
      usage.outputTokens += num(m?.outputTokens);
      usage.searches += num(m?.webSearchRequests);
    }
  } else {
    usage.inputTokens = num(o.usage?.input_tokens);
    usage.outputTokens = num(o.usage?.output_tokens);
    usage.searches = num(o.usage?.server_tool_use?.web_search_requests);
  }
  return { text: typeof o.result === "string" ? o.result : "", usage };
}

export function parseApiResult(raw: string): { text: string; usage: AiUsage } {
  const o = parseJson(raw);
  if (!o) return { text: "", usage: zero() };
  const text = Array.isArray(o.content)
    ? o.content.filter((b: any) => b?.type === "text" && typeof b.text === "string").map((b: any) => b.text).join("")
    : "";
  return {
    text,
    usage: {
      inputTokens: num(o.usage?.input_tokens),
      outputTokens: num(o.usage?.output_tokens),
      searches: num(o.usage?.server_tool_use?.web_search_requests),
    },
  };
}
