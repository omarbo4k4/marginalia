export type Lang = "en" | "ar";

export type LengthPref = "short" | "paragraph" | "full";

export type Theme = "light" | "dark";

/** One cited item shown on a card. `text` is what is displayed; it is always
 *  drawn from `sourceExtract` (never generated), so it can be grounded. */
export interface Piece {
  id: string;
  genre: string;
  lang: Lang;
  title: string;
  text: string;
  sourceName: string;
  sourceUrl: string;
  sourceExtract: string;
  /** Where the piece came from. Absent means "free" (legacy/free mode). */
  origin?: "ai" | "free";
  /** Verbatim quote from the source backing an AI-written piece. */
  quote?: string;
  /** Optional artwork image (e.g. from The Met); shown above the fact. */
  imageUrl?: string;
}

export type AiModel = "sonnet" | "haiku";

export interface AiSettings {
  enabled: boolean;
  connection: "cli" | "api" | null;
  model: AiModel;
  dailyCap: number;
  /** Optional explicit path to the `claude` binary, when auto-detection
   *  misses it (e.g. a GUI app with a stripped-down PATH). Not secret. */
  cliPath?: string;
}

export interface Settings {
  lang: Lang;
  learnInterests: boolean;
  length: LengthPref;
  interests: string[];
  theme: Theme;
  ai: AiSettings;
}

export const DEFAULT_SETTINGS: Settings = {
  lang: "en",
  learnInterests: true,
  length: "paragraph",
  interests: [],
  theme: "light",
  ai: { enabled: false, connection: null, model: "sonnet", dailyCap: 50 },
};
