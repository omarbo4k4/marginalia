import type { Lang } from "../types";
export { wikiHost } from "../sources/wikipedia";

export interface Dict {
  greeting: string;
  another: string;
  explore: string;
  explorePlaceholder: string;
  exploreHint: string;
  exploreSuggestionsLabel: string;
  addInterest: string;
  interestsLabel: string;
  interestAddPlaceholder: string;
  interestAdd: string;
  interestRemove: string;
  settingsTitle: string;
  settingsSub: string;
  language: string;
  learnInterests: string;
  learnInterestsDesc: string;
  aiMode: string;
  aiModeDesc: string;
  aiOn: string;
  aiOff: string;
  aiConnectCli: string;
  aiConnectApi: string;
  aiApiKeyPlaceholder: string;
  aiDisclaimerApi: string;
  aiDisclaimerCli: string;
  aiUsageLabel: string;
  aiSearchesLabel: string;
  aiTokensLabel: string;
  aiEstCostLabel: string;
  aiCapLabel: string;
  aiFreePickNote: string;
  aiReconnectNote: string;
  aiDisconnect: string;
  aiConnected: string;
  aiCliNotFound: string;
  aiGuideInstall: string;
  aiGuidePath: string;
  aiTestCli: string;
  aiCliPathPlaceholder: string;
  aiSetCliPath: string;
  aiSourceClaude: string;
  exploreSearching: string;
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
  exploreSuggestionsLabel: "Try a topic",
  exploreHint: "Finds real, cited pieces on a topic you choose — only when you ask.",
  addInterest: "Add to my interests",
  interestsLabel: "Topics you like",
  interestAddPlaceholder: "Add a topic…",
  interestAdd: "Add",
  interestRemove: "Remove",
  settingsTitle: "Settings",
  settingsSub: "Yours, kept on this device only.",
  language: "Language",
  learnInterests: "Learn from what I like",
  learnInterestsDesc:
    "Leans toward the genres you star. Turn off any time for a pure surprise.",
  aiMode: "AI mode — search the whole web",
  aiModeDesc:
    "Connect your own Claude to search the web for you — always cited and re-checked, never invented.",
  aiOn: "AI on",
  aiOff: "AI off",
  aiConnectCli: "Use my Claude",
  aiConnectApi: "Connect with an API key",
  aiApiKeyPlaceholder: "Paste your API key",
  aiDisclaimerApi: "Using an API key spends real money — roughly 1–2¢ per card, billed to your account.",
  aiDisclaimerCli: "Uses your Claude plan's allowance — no extra charge.",
  aiUsageLabel: "AI usage",
  aiSearchesLabel: "Searches",
  aiTokensLabel: "Tokens",
  aiEstCostLabel: "Est. cost",
  aiCapLabel: "Daily cap",
  aiFreePickNote: "A free pick — your Claude was unreachable.",
  aiReconnectNote: "No stored key found — connect again to turn AI back on.",
  aiDisconnect: "Disconnect",
  aiConnected: "Connected · using your Claude",
  aiCliNotFound: "Claude CLI not found",
  aiGuideInstall: "Install Claude Code",
  aiGuidePath: "If it's installed, make sure `claude` is on your PATH — or set the path below.",
  aiTestCli: "Test again",
  aiCliPathPlaceholder: "Path to the claude binary",
  aiSetCliPath: "Use this path",
  aiSourceClaude: "from your Claude · web",
  exploreSearching: "Searching…",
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
  exploreSuggestionsLabel: "جرّب موضوعًا",
  exploreHint: "يجلب لك معلومات حقيقية موثّقة عن موضوع تختاره — عند الطلب فقط.",
  addInterest: "أضِف إلى اهتماماتي",
  interestsLabel: "مواضيع تعجبك",
  interestAddPlaceholder: "أضِف موضوعًا…",
  interestAdd: "إضافة",
  interestRemove: "إزالة",
  settingsTitle: "الإعدادات",
  settingsSub: "خاصة بك، ومحفوظة على هذا الجهاز فقط.",
  language: "اللغة",
  learnInterests: "تعلّم ممّا يعجبني",
  learnInterestsDesc:
    "يميل إلى التصنيفات التي تضع لها نجمة. أوقفه متى شئت لمفاجأة خالصة.",
  aiMode: "وضع الذكاء الاصطناعي — ابحث في كل الويب",
  aiModeDesc:
    "اربط حساب Claude الخاص بك ليبحث لك في الويب — دائمًا موثّق ومُعاد التحقق منه، ولا يُختلق أبدًا.",
  aiOn: "الذكاء الاصطناعي مفعّل",
  aiOff: "الذكاء الاصطناعي متوقف",
  aiConnectCli: "استخدم Claude الخاص بي",
  aiConnectApi: "اربط بمفتاح API",
  aiApiKeyPlaceholder: "الصق مفتاح API هنا",
  aiDisclaimerApi: "استخدام مفتاح API يكلّف مالًا حقيقيًا — نحو سنت إلى سنتين لكل بطاقة، يُحتسب على حسابك.",
  aiDisclaimerCli: "يستخدم حصة اشتراكك في Claude — دون أي رسوم إضافية.",
  aiUsageLabel: "استخدام الذكاء الاصطناعي",
  aiSearchesLabel: "عمليات البحث",
  aiTokensLabel: "الرموز",
  aiEstCostLabel: "التكلفة التقديرية",
  aiCapLabel: "الحد اليومي",
  aiFreePickNote: "اختيار مجاني — تعذّر الوصول إلى Claude الخاص بك.",
  aiReconnectNote: "لا يوجد مفتاح محفوظ — أعد الربط لتفعيل الذكاء الاصطناعي من جديد.",
  aiDisconnect: "قطع الاتصال",
  aiConnected: "متصل · يستخدم Claude الخاص بك",
  aiCliNotFound: "تعذّر العثور على أداة Claude",
  aiGuideInstall: "ثبّت Claude Code",
  aiGuidePath: "إن كان مثبّتًا، فتأكّد أن `claude` ضمن مسار PATH — أو حدّد المسار أدناه.",
  aiTestCli: "أعد المحاولة",
  aiCliPathPlaceholder: "مسار ملف claude التنفيذي",
  aiSetCliPath: "استخدم هذا المسار",
  aiSourceClaude: "من Claude الخاص بك · الويب",
  exploreSearching: "جارٍ البحث…",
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
