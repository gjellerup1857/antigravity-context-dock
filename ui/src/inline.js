/**
 * Context Dock Dedicated Compact Inline Chat Card (`/context` & `/handoff`)
 *
 * Purpose-built for the chat stream (NOT a copy of the full side panel):
 *  - `/context` (`health` mode): ~180px tall, zero vertical scroll, instant pulse bar,
 *    auto-fit full-width color-coded Turn Minimap (even 90+ turns visible at once),
 *    1-line interactive turn inspector, collapsible 1-line top culprit, and direct CTAs.
 *  - `/handoff` (`handoff` mode): ~310px tall, compact checkboxes, editable prompt preview,
 *    token savings pill, and 1-click fresh conversation launcher (`target: "new"`).
 */

import { App } from "@modelcontextprotocol/ext-apps";
import {
  DEFAULT_UI_COLORS,
  LOGO_SVG,
  applyCustomAppearance,
  bandColorVar,
  bandLabel,
  copyToClipboard,
  createTranslator,
  detectLocale,
  dispatchSmartHandoff,
  escapeHtml,
  fmtTok,
  syncHostTheme,
} from "./shared.js";

const rootEl = document.getElementById("app");
const isMockMode = Boolean(window.__CONTEXT_DOCK_MOCK__);

let app = null;
let state = {
  loading: !isMockMode,
  error: "",
  mode: "health", // "health" | "handoff"
  selectedTurnIndex: -1,
  culpritsExpanded: false,
  locale: "zh-TW",
  settings: {
    barStyle: "rounded",
    colors: { ...DEFAULT_UI_COLORS },
    locale: "auto",
  },
  analysis: null,
  handoff: null,
  compactCommand: "/compact",
  handoffOpts: {
    includeGoal: true,
    includeRecentRequests: true,
    includeFiles: true,
    includeGit: true,
    includeTranscriptRef: true,
    customNote: "",
  },
  handoffPromptEdited: "",
  toastMsg: "",
};

let toastTimer = null;

function showToast(msg) {
  state.toastMsg = msg;
  const existing = document.getElementById("cd-toast");
  if (existing) existing.remove();
  const div = document.createElement("div");
  div.id = "cd-toast";
  div.className = "toast";
  div.textContent = msg;
  document.body.appendChild(div);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    const el = document.getElementById("cd-toast");
    if (el) el.remove();
  }, 2800);
}

function applyPayload(payload, preserveMode = false) {
  if (!payload || payload.ok === false) {
    state.loading = false;
    state.error = payload?.error || "Failed to load conversation health";
    render();
    return;
  }
  state.loading = false;
  state.error = "";
  if (payload.settings) {
    state.settings = {
      ...state.settings,
      ...payload.settings,
      colors: { ...DEFAULT_UI_COLORS, ...(payload.settings.colors || {}) },
    };
  }
  state.locale = detectLocale(state.settings.locale);
  applyCustomAppearance(state.settings);

  if (payload.analysis) {
    state.analysis = payload.analysis;
    if (
      state.selectedTurnIndex < 0 ||
      state.selectedTurnIndex >= (payload.analysis.turns?.length || 0)
    ) {
      state.selectedTurnIndex = Math.max(0, (payload.analysis.turns?.length || 1) - 1);
    }
  }
  if (payload.handoff) {
    state.handoff = payload.handoff;
    state.handoffPromptEdited = payload.handoff.prompt || "";
  }
  if (payload.compactCommand) state.compactCommand = payload.compactCommand;
  if (!preserveMode && (payload.initialTab === "handoff" || payload.initialTab === "health")) {
    state.mode = payload.initialTab;
  }
  render();
}

async function callServer(name, args = {}) {
  if (isMockMode) return { ok: true };
  if (!app) return null;
  const res = await app.callServerTool({ name, arguments: args });
  return res?.structuredContent || null;
}

async function rebuildHandoff() {
  const payload = await callServer("cd_build_handoff", {
    conversationId: state.analysis?.conversationId || undefined,
    ...state.handoffOpts,
  });
  if (payload?.handoff) {
    state.handoff = payload.handoff;
    state.handoffPromptEdited = payload.handoff.prompt || "";
    render();
  }
}

function renderCompactHealth(t) {
  const a = state.analysis || {};
  const band = a.band || "healthy";
  const isDanger = band === "rot" || band === "fatigued";
  const turns = Array.isArray(a.turns) ? a.turns : [];
  const activeIdx =
    state.selectedTurnIndex >= 0 && state.selectedTurnIndex < turns.length
      ? state.selectedTurnIndex
      : turns.length - 1;
  const activeTurn = turns[activeIdx] || null;
  const culprits = Array.isArray(a.topCulprits) ? a.topCulprits.slice(0, 3) : [];
  const top1 = culprits[0] || null;
  const isZh = state.locale === "zh-TW";

  const metricsLine = isZh
    ? `${fmtTok(a.totalCtxTokens)} / ${fmtTok(a.contextWindowTokens || 1000000)} · ${a.userTurns || 0} 輪 · ${a.compactions || 0} 壓縮 · ${a.cacheHitRate || 0}% 快取`
    : `${fmtTok(a.totalCtxTokens)} / ${fmtTok(a.contextWindowTokens || 1000000)} · ${a.userTurns || 0} turns · ${a.compactions || 0} compact · ${a.cacheHitRate || 0}% cache`;

  const stripHtml =
    turns.length > 0
      ? turns
          .map((turn, idx) => {
            const before = turn.hadCompactionBefore
              ? `<span class="inline-comp-line" title="${escapeHtml(t("legendCompaction"))}"></span>`
              : "";
            const during = turn.hadCompactionDuring
              ? `<span class="inline-comp-line" title="${escapeHtml(t("legendCompaction"))}"></span>`
              : "";
            return `${before}<button type="button" class="inline-seg ${idx === activeIdx ? "selected" : ""}" style="background:${bandColorVar(turn.band)}" data-action="select-turn" data-idx="${idx}" title="#${turn.turnIndex} · ${fmtTok(turn.endTokens)} tok (+${fmtTok(turn.deltaTokens)})"></button>${during}`;
          })
          .join("")
      : `<span class="card-subtitle">${escapeHtml(t("noTurnsYet"))}</span>`;

  const turnLineHtml = activeTurn
    ? `
      <div class="inline-turn-bar">
        <div class="inline-turn-bar-text" title="${escapeHtml(activeTurn.preview || "")}">
          <strong>#${activeTurn.turnIndex}</strong> (${activeTurn.scoreAtTurn ?? "--"}/100) · ${escapeHtml(activeTurn.preview || "")}
        </div>
        <div class="inline-turn-bar-stats">
          ${fmtTok(activeTurn.endTokens)} (+${fmtTok(activeTurn.deltaTokens)})${activeTurn.topTool ? ` · ${escapeHtml(activeTurn.topTool)}` : ""}
        </div>
      </div>
    `
    : "";

  const footerHtml = top1
    ? `
      <div class="inline-footer-row">
        <div class="inline-turn-bar-text">
          <strong>⚡ ${isZh ? "最大膨脹" : "Top Spike"}:</strong>
          <code>#${top1.turnIndex} ${escapeHtml(top1.toolName || "step")}</code>
          <span class="culprit-delta" style="padding:1px 5px;font-size:11px;">+${fmtTok(top1.deltaTokens)}</span>
          ${top1.targetHint ? `<span style="margin-left:4px;opacity:0.85;">${escapeHtml(top1.targetHint)}</span>` : ""}
        </div>
        ${
          culprits.length > 1
            ? `<button type="button" class="inline-culprit-toggle" data-action="toggle-culprits">
                ${state.culpritsExpanded ? (isZh ? "收合 ▴" : "Hide ▴") : (isZh ? `Top ${culprits.length} ▾` : `Top ${culprits.length} ▾`)}
              </button>`
            : ""
        }
      </div>
      ${
        state.culpritsExpanded && culprits.length > 1
          ? `
            <div class="inline-culprit-drawer">
              ${culprits
                .map(
                  (c) => `
                  <div class="inline-culprit-mini">
                    <span class="inline-culprit-mini-main" title="${escapeHtml(c.targetHint || "")}">
                      #${c.turnIndex} ${escapeHtml(c.toolName || "step")}${c.targetHint ? ` — ${escapeHtml(c.targetHint)}` : ""}
                    </span>
                    <span class="culprit-delta" style="padding:1px 5px;font-size:11px;">+${fmtTok(c.deltaTokens)}</span>
                  </div>
                `
                )
                .join("")}
            </div>
          `
          : ""
      }
    `
    : "";

  return `
    <div class="inline-head">
      <div class="inline-head-left">
        <div class="inline-score-badge band-${escapeHtml(band)}">
          <span>${a.score ?? 100}</span><small>/100</small>
        </div>
        <div class="inline-summary-col">
          <div class="inline-status-row">
            <span class="band-badge band-${escapeHtml(band)}" style="padding:2px 8px;font-size:11px;">
              <span class="status-dot dot-${escapeHtml(band)}"></span>
              ${escapeHtml(bandLabel(band, t))}
            </span>
            <span class="inline-brand-tag">${LOGO_SVG} Context Dock</span>
          </div>
          <div class="inline-metrics">${escapeHtml(metricsLine)}</div>
        </div>
      </div>
      <div class="inline-head-actions">
        <button type="button" class="btn btn-sm ${isDanger ? "btn-danger-cta" : "btn-primary"}" data-action="switch-mode" data-mode="handoff">
          ${escapeHtml(t("btnHandoffShort"))}
        </button>
        <button type="button" class="btn btn-sm" data-action="copy-compact" title="${escapeHtml(state.compactCommand || "/compact")}">✂️ /compact</button>
        <button type="button" class="btn btn-ghost btn-sm" data-action="toggle-lang">${escapeHtml(t("langToggle"))}</button>
        <button type="button" class="btn btn-ghost btn-sm" data-action="refresh" title="${escapeHtml(t("refresh"))}">↻</button>
      </div>
    </div>

    <div class="inline-strip-wrap">
      <div class="inline-strip-meta">
        <span>${isZh ? `輪次健康條（${turns.length} 輪 · 點選色塊檢視）` : `Turn Minimap (${turns.length} turns · click any bar)`}</span>
        <span style="display:inline-flex;align-items:center;gap:4px;">
          <span class="legend-line"></span>${isZh ? "藍線＝自動壓縮" : "Blue = Compaction"}
        </span>
      </div>
      <div class="inline-strip">${stripHtml}</div>
      ${turnLineHtml}
    </div>

    ${footerHtml}
  `;
}

function renderCompactHandoff(t) {
  const h = state.handoff || { prompt: "", estimatedPromptTokens: 0, estimatedSavedTokens: 0 };
  const isZh = state.locale === "zh-TW";
  return `
    <div class="inline-head">
      <div class="inline-head-left" style="gap:7px;">
        <span class="inline-brand-tag" style="color:var(--cd-text);font-size:13px;">${LOGO_SVG} Smart Handoff</span>
        <span class="saving-pill">${escapeHtml(t("handoffSaving", { saved: fmtTok(h.estimatedSavedTokens) }))}</span>
        <span class="card-subtitle">(${escapeHtml(t("handoffPromptSize", { size: fmtTok(h.estimatedPromptTokens) }))})</span>
      </div>
      <div class="inline-head-actions">
        <button type="button" class="btn btn-sm" data-action="switch-mode" data-mode="health">${isZh ? "← 健康條" : "← Health"}</button>
        <button type="button" class="btn btn-ghost btn-sm" data-action="toggle-lang">${escapeHtml(t("langToggle"))}</button>
      </div>
    </div>

    <div class="inline-handoff-chips">
      <label class="check-label"><input type="checkbox" data-handoff-opt="includeGoal" ${state.handoffOpts.includeGoal ? "checked" : ""}/> ${escapeHtml(t("optGoal"))}</label>
      <label class="check-label"><input type="checkbox" data-handoff-opt="includeRecentRequests" ${state.handoffOpts.includeRecentRequests ? "checked" : ""}/> ${escapeHtml(t("optRecent"))}</label>
      <label class="check-label"><input type="checkbox" data-handoff-opt="includeFiles" ${state.handoffOpts.includeFiles ? "checked" : ""}/> ${escapeHtml(t("optFiles"))}</label>
      <label class="check-label"><input type="checkbox" data-handoff-opt="includeGit" ${state.handoffOpts.includeGit ? "checked" : ""}/> ${escapeHtml(t("optGit"))}</label>
      <label class="check-label"><input type="checkbox" data-handoff-opt="includeTranscriptRef" ${state.handoffOpts.includeTranscriptRef ? "checked" : ""}/> ${escapeHtml(t("optRef"))}</label>
    </div>

    <textarea class="textarea inline-textarea" id="handoff-prompt-box">${escapeHtml(state.handoffPromptEdited || h.prompt)}</textarea>

    <div class="action-bar">
      <button type="button" class="btn btn-primary btn-grow" data-action="launch-handoff">${escapeHtml(t("btnLaunchNew"))}</button>
      <button type="button" class="btn" data-action="copy-handoff">${escapeHtml(t("btnCopyHandoff"))}</button>
    </div>
  `;
}

function render() {
  const t = createTranslator(state.locale);
  if (state.loading) {
    rootEl.innerHTML = `<div class="loading-state" style="padding:14px;">Analyzing context...</div>`;
    return;
  }

  let bodyHtml = "";
  if (state.error) {
    bodyHtml = `<div class="inline-footer-row">${escapeHtml(t("errorPrefix"))}${escapeHtml(state.error)}</div>`;
  } else if (state.mode === "handoff") {
    bodyHtml = renderCompactHandoff(t);
  } else {
    bodyHtml = renderCompactHealth(t);
  }

  rootEl.innerHTML = `<div class="inline-shell">${bodyHtml}</div>`;
}

rootEl.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const action = el.getAttribute("data-action");
  const t = createTranslator(state.locale);

  if (action === "switch-mode") {
    state.mode = el.getAttribute("data-mode") || "health";
    render();
  } else if (action === "toggle-culprits") {
    state.culpritsExpanded = !state.culpritsExpanded;
    render();
  } else if (action === "toggle-lang") {
    state.locale = state.locale === "zh-TW" ? "en" : "zh-TW";
    render();
    await callServer("cd_update_settings", { locale: state.locale });
  } else if (action === "refresh") {
    const payload = await callServer("cd_get_state", {
      conversationId: state.analysis?.conversationId || undefined,
      includeSessions: false,
    });
    if (payload) applyPayload(payload, true);
    showToast(t("toastRefreshed"));
  } else if (action === "select-turn") {
    state.selectedTurnIndex = Number(el.getAttribute("data-idx"));
    render();
  } else if (action === "launch-handoff") {
    const ta = document.getElementById("handoff-prompt-box");
    const text = ta ? ta.value : state.handoffPromptEdited;
    await dispatchSmartHandoff(app, text, showToast, t);
  } else if (action === "copy-handoff") {
    const ta = document.getElementById("handoff-prompt-box");
    const text = ta ? ta.value : state.handoffPromptEdited;
    await copyToClipboard(text);
    showToast(t("toastCopied"));
  } else if (action === "copy-compact") {
    await copyToClipboard(state.compactCommand || "/compact");
    showToast(t("toastCopied"));
  }
});

rootEl.addEventListener("change", async (e) => {
  const opt = e.target.getAttribute?.("data-handoff-opt");
  if (opt) {
    state.handoffOpts[opt] = Boolean(e.target.checked);
    await rebuildHandoff();
  }
});

rootEl.addEventListener("input", (e) => {
  if (e.target.id === "handoff-prompt-box") {
    state.handoffPromptEdited = e.target.value;
  }
});

async function init() {
  if (isMockMode) {
    const mock = window.__CONTEXT_DOCK_MOCK__;
    if (mock.theme) document.documentElement.setAttribute("data-theme", mock.theme);
    applyPayload(mock.payload, false);
    if (mock.mode) {
      state.mode = mock.mode;
      render();
    }
    return;
  }

  app = new App({ name: "Context Dock Inline", version: "1.2.0" });
  app.ontoolresult = (result) => {
    if (result?.structuredContent) {
      applyPayload(result.structuredContent, false);
    }
  };
  app.onhostcontextchanged = (ctx) => {
    syncHostTheme(ctx);
    applyCustomAppearance(state.settings);
  };

  try {
    await app.connect();
    syncHostTheme(app.getHostContext?.());
    setTimeout(async () => {
      if (state.loading) {
        const payload = await callServer("cd_get_state", { includeSessions: false });
        if (payload) applyPayload(payload, true);
      }
    }, 250);
  } catch (err) {
    state.loading = false;
    state.error = err?.message || String(err);
    render();
  }
}

init();
