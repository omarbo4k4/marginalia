import type { Piece, Settings } from "../types";
import { dir, formatDate, type Dict } from "../i18n/strings";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const MARK = `<svg class="mark" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><g stroke="#9E2B25" stroke-width="1.7" stroke-linecap="round"><line x1="9" y1="2" x2="9" y2="16"/><line x1="2.7" y1="5.5" x2="15.3" y2="12.5"/><line x1="15.3" y1="5.5" x2="2.7" y2="12.5"/></g></svg>`;

const UNDERLINE = `<svg viewBox="0 0 200 13" preserveAspectRatio="none"><path d="M3 8 C40 2, 80 12, 120 6 S185 4, 197 7"/></svg>`;

/** Build the daily card. `now` is injected so the date is testable. */
export function buildCard(
  piece: Piece,
  settings: Settings,
  s: Dict,
  now: Date,
  suggestions: string[] = [],
): string {
  const starred = settings.interests.includes((piece.title ?? "").trim());
  const starFill = starred ? "#9E2B25" : "none";
  // Underline only the opening sentence — the "marked" hook — so a long story
  // doesn't get a full-paragraph underline.
  const m = piece.text.match(/^([\s\S]*?[.!?؟])(\s+)([\s\S]*)$/);
  const head = m ? m[1] : piece.text;
  const rest = m ? m[3] : "";
  const factHtml = `<span class="mk">${esc(head)}${UNDERLINE}</span>${rest ? " " + esc(rest) : ""}`;
  return `
  <div class="page main" dir="${dir(settings.lang)}">
    <div class="rail">
      ${MARK}
      <div class="genre">${esc(piece.genre)}</div>
    </div>
    <div class="body">
      <div class="masthead">
        <div class="mh-drag">
          <div class="wordmark"><span class="wm-text">Marginalia</span></div>
          <div class="date">${esc(formatDate(now, settings.lang))}</div>
        </div>
        <span class="winclose" data-action="close" title="${esc(s.close)}" role="button">×</span>
      </div>
      <div class="scroll">
        <p class="greeting">${esc(s.greeting)}</p>
        ${piece.imageUrl ? `<img class="art" src="${esc(piece.imageUrl)}" alt="" loading="lazy">` : ""}
        <p class="fact">${factHtml}</p>
        ${piece.quote ? `<p class="proof">“${esc(piece.quote)}”</p>` : ""}
        ${settings.ai.enabled && settings.ai.connection !== null && piece.origin !== "ai" ? `<p class="free-pick">${esc(s.aiFreePickNote)}</p>` : ""}
        ${piece.origin === "ai" ? `<p class="ai-pick">${esc(s.aiSourceClaude)}</p>` : ""}
      </div>
      <div class="foot">
        <div class="source">
          <span class="dagger">†</span>
          <span>${esc(s.sourceLabel)}: <a href="${esc(piece.sourceUrl)}" target="_blank" rel="noopener">${esc(piece.sourceName)}</a></span>
          <span class="verify"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.3 L5 8.6 L9.6 3.4" fill="none" stroke="#3f6b4a" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg> ${esc(s.verified)}</span>
        </div>
      </div>
      <div class="explore" data-explore>
        <input id="explore-input" type="text" placeholder="${esc(s.explorePlaceholder)}" />
        <div class="hint">${esc(s.exploreHint)}</div>
        ${suggestions.length ? `<div class="suggest-label">${esc(s.exploreSuggestionsLabel)}</div><div class="suggest-chips">${suggestions.map((t) => `<button class="chip" data-action="explore-topic" data-topic="${esc(t)}">${esc(t)}</button>`).join("")}</div>` : ""}
      </div>
      <div class="actions">
        <span class="star" data-action="star" role="button" title="${esc(s.addInterest)}">
          <svg width="20" height="20" viewBox="0 0 24 24"><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.3l6.1-.7z" fill="${starFill}" stroke="#9E2B25" stroke-width="1.5" stroke-linejoin="round"/></svg>
        </span>
        <button class="btn" data-action="another">
          <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h10l4 4v10H5z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M15 5v4h4" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>
          ${esc(s.another)}
        </button>
        <button class="btn" data-action="explore-toggle">
          <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6"/><line x1="15.5" y1="15.5" x2="20" y2="20" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
          ${esc(s.explore)}
        </button>
        <span class="spacer"></span>
        <span class="lang">
          <span data-action="lang-en" class="${settings.lang === "en" ? "on" : ""}">EN</span>
          <span data-action="lang-ar" class="${settings.lang === "ar" ? "on" : ""}">ع</span>
        </span>
        <span class="gear" data-action="settings" title="${esc(s.settingsTitle)}">
          <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1M18.4 18.4l-2.1-2.1M7.7 7.7 5.6 5.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
        </span>
      </div>
    </div>
  </div>`;
}

const LENGTHS: { key: Settings["length"]; label: (s: Dict) => string }[] = [
  { key: "short", label: (s) => s.lengthShort },
  { key: "paragraph", label: (s) => s.lengthParagraph },
  { key: "full", label: (s) => s.lengthFull },
];

const THEMES: { key: Settings["theme"]; label: (s: Dict) => string }[] = [
  { key: "light", label: (s) => s.themeLight },
  { key: "dark", label: (s) => s.themeDark },
];

/** Build the settings panel. */
export function buildSettings(
  settings: Settings,
  s: Dict,
  usage: { searches: number; tokens: number; costUSD: number } = { searches: 0, tokens: 0, costUSD: 0 },
  apiKeyPresent?: boolean,
  cliDetected?: boolean,
): string {
  const ai = settings.ai;
  const chips = settings.interests
    .map(
      (i) =>
        `<span class="interest-chip">${esc(i)}<span class="interest-x" data-action="interest-remove" data-interest="${esc(i)}" role="button" title="${esc(s.interestRemove)}" aria-label="${esc(s.interestRemove)}">×</span></span>`,
    )
    .join("");
  // Show the not-connected controls when there is no connection, or when the
  // API path claims to be connected but the keychain has no stored key — an
  // "API ✓" pill with no key would silently serve free forever (I2).
  const needsConnect =
    ai.connection === null || (ai.connection === "api" && apiKeyPresent === false);
  const guide = `<div class="ai-guide">
          <a href="https://claude.com/claude-code" target="_blank" rel="noopener">${esc(s.aiGuideInstall)}</a>
          <p class="desc">${esc(s.aiGuidePath)}</p>
          <button class="btn" data-action="ai-test-cli">${esc(s.aiTestCli)}</button>
          <input id="ai-cli-path" type="text" placeholder="${esc(s.aiCliPathPlaceholder)}" value="${esc(ai.cliPath ?? "")}" />
          <button class="btn" data-action="ai-set-cli-path">${esc(s.aiSetCliPath)}</button>
        </div>`;
  const cliStatus =
    ai.connection !== "cli"
      ? ""
      : cliDetected === true
        ? `<p class="ai-status ok">${esc(s.aiConnected)}</p>`
        : `<p class="ai-status warn">${esc(s.aiCliNotFound)}</p>${guide}`;
  const connect = needsConnect
    ? `<div class="ai-connect">
          <button class="btn" data-action="ai-connect-cli">${esc(s.aiConnectCli)}</button>
          <input id="ai-key-input" type="password" placeholder="${esc(s.aiApiKeyPlaceholder)}" />
          <button class="btn" data-action="ai-connect-api">${esc(s.aiConnectApi)}</button>
          ${ai.connection === "api" ? `<p class="desc ai-reconnect">${esc(s.aiReconnectNote)}</p>` : ""}
        </div>${ai.connection === null ? guide : ""}`
    : `<div class="ai-connect"><span class="pill">${esc(ai.connection === "cli" ? s.aiConnectCli : s.aiConnectApi)} ✓</span><button class="btn ai-disconnect" data-action="ai-disconnect">${esc(s.aiDisconnect)}</button></div>`;
  const disclaimer = ai.connection === "cli" ? s.aiDisclaimerCli : s.aiDisclaimerApi;
  const aiSection = `<div class="row ai-section">
        <div class="row-head">
          <span class="lbl">${esc(s.aiMode)}</span>
          <span class="toggle ${ai.enabled ? "on" : ""}" data-action="ai-toggle"></span>
        </div>
        <p class="desc">${esc(s.aiModeDesc)}</p>
        ${connect}
        ${cliStatus}
        <p class="desc ai-disclaimer">${esc(disclaimer)}</p>
        <div class="ai-usage">
          <span class="lbl">${esc(s.aiUsageLabel)}</span>
          <span>${esc(s.aiSearchesLabel)}: ${esc(String(usage.searches))}</span>
        </div>
        <div class="ai-cap">
          <span class="lbl">${esc(s.aiCapLabel)}</span>
          <span class="btn" data-action="ai-cap-dec" role="button">−</span>
          <span class="ai-cap-val">${esc(String(ai.dailyCap))}</span>
          <span class="btn" data-action="ai-cap-inc" role="button">+</span>
        </div>
      </div>`;
  const lengthSeg = LENGTHS.map(
    (l) =>
      `<span data-action="length-${l.key}" class="${settings.length === l.key ? "on" : ""}">${esc(l.label(s))}</span>`,
  ).join("");
  const themeSeg = THEMES.map(
    (th) =>
      `<span data-action="theme-${th.key}" class="${settings.theme === th.key ? "on" : ""}">${esc(th.label(s))}</span>`,
  ).join("");
  return `
  <div class="page small settings" dir="${dir(settings.lang)}">
    <div class="set-body">
      <h3 class="set-title">${esc(s.settingsTitle)}</h3>
      <p class="set-sub">${esc(s.settingsSub)}</p>
      <div class="row">
        <div class="row-head">
          <span class="lbl">${esc(s.themeLabel)}</span>
          <span class="seg">${themeSeg}</span>
        </div>
      </div>
      <div class="row">
        <div class="row-head">
          <span class="lbl">${esc(s.lengthLabel)}</span>
          <span class="seg">${lengthSeg}</span>
        </div>
      </div>
      <div class="row">
        <div class="row-head">
          <span class="lbl">${esc(s.learnInterests)}</span>
          <span class="toggle ${settings.learnInterests ? "on" : ""}" data-action="learn-toggle"></span>
        </div>
        <p class="desc">${esc(s.learnInterestsDesc)}</p>
      </div>
      <div class="row">
        <div class="row-head"><span class="lbl">${esc(s.interestsLabel)}</span></div>
        <div class="interest-chips">${chips}</div>
        <div class="interest-add">
          <input id="interest-input" type="text" placeholder="${esc(s.interestAddPlaceholder)}" />
          <button class="btn" data-action="interest-add">${esc(s.interestAdd)}</button>
        </div>
      </div>
      ${aiSection}
    </div>
  </div>`;
}
