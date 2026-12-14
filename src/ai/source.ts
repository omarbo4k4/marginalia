import type { Storage } from "../store/storage";
import type { Lang, Piece, Settings } from "../types";
import type { AiBridge } from "./bridge";
import { parseApiResult, parseCandidates, parseCliResult } from "./parse";
import { buildPrompt } from "./prompt";
import { REPUTABLE_DOMAINS } from "./reputable";
import { capReached, recordUsage } from "./usage";
import { verifyCandidate } from "./verify";

export interface AiDeps {
  bridge: AiBridge;
  store: Storage;
  getSettings: () => Settings;
  verify?: typeof verifyCandidate;
  now?: () => Date;
}

async function run(deps: AiDeps, lang: Lang, topic?: string): Promise<Piece[]> {
  const now = deps.now ?? (() => new Date());
  const s = deps.getSettings();
  if (capReached(deps.store, s, now())) return [];
  if (!s.ai.connection) return [];

  const prompt = buildPrompt(
    lang,
    { interests: s.learnInterests ? s.interests : [], ...(topic !== undefined ? { topic } : {}) },
    REPUTABLE_DOMAINS,
  );

  let parsed: ReturnType<typeof parseCliResult>;
  try {
    parsed = s.ai.connection === "cli"
      ? parseCliResult(await deps.bridge.askCli(prompt, s.ai.model, s.ai.cliPath))
      : parseApiResult(await deps.bridge.askApi(prompt, s.ai.model));
  } catch {
    return [];
  }

  recordUsage(deps.store, parsed.usage, now());

  const verify = deps.verify ?? verifyCandidate;
  const out: Piece[] = [];
  for (const c of parseCandidates(parsed.text)) {
    const p = await verify(c, lang, deps.bridge);
    if (p) out.push(p);
  }
  return out;
}

export function makeAiFetch(deps: AiDeps): (lang: Lang, date: Date) => Promise<Piece[]> {
  return (lang) => run(deps, lang);
}

export function makeAiSearch(deps: AiDeps): (lang: Lang, topic: string) => Promise<Piece[]> {
  return (lang, topic) => run(deps, lang, topic);
}
