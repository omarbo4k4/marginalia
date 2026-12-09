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
}

export interface Settings {
  lang: Lang;
  learnInterests: boolean;
  length: LengthPref;
  interests: string[];
  theme: Theme;
}

export const DEFAULT_SETTINGS: Settings = {
  lang: "en",
  learnInterests: true,
  length: "paragraph",
  interests: [],
  theme: "light",
};
