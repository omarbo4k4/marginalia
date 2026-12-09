import type { Lang } from "../types";
export { wikiHost } from "../sources/wikipedia";

export interface Dict {
  greeting: string;
  another: string;
  explore: string;
  explorePlaceholder: string;
  exploreHint: string;
  addInterest: string;
  settingsTitle: string;
  settingsSub: string;
  language: string;
  learnInterests: string;
  learnInterestsDesc: string;
  aiMode: string;
  aiModeDesc: string;
  connect: string;
  lengthLabel: string;
  lengthShort: string;
  lengthParagraph: string;
  lengthFull: string;
  themeLabel: string;
  themeLight: string;
  themeDark: string;
  verified: string;
  sourceLabel: string;
  offline: string;
  close: string;
}

const EN: Dict = {
  greeting: "Good morning — one thing worth knowing today.",
  another: "Another",
  explore: "Explore a topic",
  explorePlaceholder: "Tell me something interesting about…  e.g. the Ottoman Empire",
  exploreHint: "Finds real, cited pieces on a topic you choose — only when you ask.",
  addInterest: "Add to my interests",
  settingsTitle: "Settings",
  settingsSub: "Yours, kept on this device only.",
  language: "Language",
  learnInterests: "Learn from what I like",
  learnInterestsDesc:
    "Leans toward the genres you star. Turn off any time for a pure surprise.",
  aiMode: "AI mode — search the whole web",
  aiModeDesc:
    "Coming soon. Connect your own Claude to let it search wider — always cited, never invented.",
  connect: "Connect",
  lengthLabel: "How much to show",
  lengthShort: "A few lines",
  lengthParagraph: "A paragraph",
  lengthFull: "Full",
  themeLabel: "Theme",
  themeLight: "Day",
  themeDark: "Night",
  verified: "checked against the source",
  sourceLabel: "Source",
  offline: "Couldn't reach the shelves just now. Try again in a moment.",
  close: "Close",
};

const AR: Dict = {
  greeting: "صباح الخير — معلومة واحدة تستحق أن تُعرف اليوم.",
  another: "التالي",
  explore: "استكشف موضوعًا",
  explorePlaceholder: "أخبرني بشيء مثير عن…  مثلاً: الدولة العثمانية",
  exploreHint: "يجلب لك معلومات حقيقية موثّقة عن موضوع تختاره — عند الطلب فقط.",
  addInterest: "أضِف إلى اهتماماتي",
  settingsTitle: "الإعدادات",
  settingsSub: "خاصة بك، ومحفوظة على هذا الجهاز فقط.",
  language: "اللغة",
  learnInterests: "تعلّم ممّا يعجبني",
  learnInterestsDesc:
    "يميل إلى التصنيفات التي تضع لها نجمة. أوقفه متى شئت لمفاجأة خالصة.",
  aiMode: "وضع الذكاء الاصطناعي — ابحث في كل الويب",
  aiModeDesc:
    "قريبًا. اربط حساب Claude الخاص بك ليبحث أوسع — دائمًا موثّق، ولا يُختلق أبدًا.",
  connect: "اربط",
  lengthLabel: "مقدار ما يُعرض",
  lengthShort: "بضعة أسطر",
  lengthParagraph: "فقرة",
  lengthFull: "كامل",
  themeLabel: "المظهر",
  themeLight: "نهاري",
  themeDark: "ليلي",
  verified: "جرى التحقق من المصدر",
  sourceLabel: "المصدر",
  offline: "تعذّر الوصول إلى المصادر الآن. أعد المحاولة بعد لحظة.",
  close: "إغلاق",
};

export function t(lang: Lang): Dict {
  return lang === "ar" ? AR : EN;
}

export function dir(lang: Lang): "ltr" | "rtl" {
  return lang === "ar" ? "rtl" : "ltr";
}

export function formatDate(d: Date, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === "ar" ? "ar" : "en", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(d);
}
