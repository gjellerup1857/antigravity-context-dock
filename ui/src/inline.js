/**
 * Context Dock Dedicated Micro Inline Chat Card (`/context` & `/handoff`)
 *
 * Crafted editorial typography (minimum 14px), zero emoji (1.5px vector icons),
 * bounded width (max-width: 404px for status card, 540px for handoff) on a transparent canvas.
 */

import { App } from "@modelcontextprotocol/ext-apps";
import {
  DEFAULT_UI_COLORS,
  ICONS,
  LOGO_SVG,
  applyCustomAppearance,
  bandAdvice,
  bandColorVar,
  bandFgColorVar,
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
  selectedSegIndex: -1,
  culpritsExpanded: false,
  locale: "zh-TW",
  settings: {
    barStyle: "rounded",
    colors: { ...DEFAULT_UI_COLORS },
    locale: "auto",
  },
  analysis: null,
  hostConversationId: "",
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
};

let toastTimer = null;

function showToast(msg) {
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
  }, 2600);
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

  if (typeof payload.hostConversationId === "string" && payload.hostConversationId) {
    state.hostConversationId = payload.hostConversationId;
  }
  if (payload.analysis) state.analysis = payload.analysis;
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
    hostConversationId: state.hostConversationId || undefined,
    ...state.handoffOpts,
  });
  if (payload?.handoff) {
    state.handoff = payload.handoff;
    state.handoffPromptEdited = payload.handoff.prompt || "";
    render();
  }
}

function buildMicroSegments(turns = []) {
  const TOTAL = 12;
  if (!Array.isArray(turns) || turns.length === 0) {
    return Array.from({ length: TOTAL }, () => ({ empty: true }));
  }
  if (turns.length <= TOTAL) {
    const out = turns.map((turn) => ({
      empty: false,
      band: turn.band || "healthy",
      compacted: Boolean(turn.hadCompactionBefore || turn.hadCompactionDuring),
      label: `#${turn.turnIndex}`,
      score: turn.scoreAtTurn ?? "--",
      endTokens: turn.endTokens,
      deltaTokens: turn.deltaTokens,
      topTool: turn.topTool || "",
      preview: turn.preview || "",
    }));
    while (out.length < TOTAL) out.push({ empty: true });
    return out;
  }

  const buckets = [];
  for (let i = 0; i < TOTAL; i++) {
    const start = Math.floor((i * turns.length) / TOTAL);
    const end = Math.max(start + 1, Math.floor(((i + 1) * turns.length) / TOTAL));
    const slice = turns.slice(start, end);
    const last = slice[slice.length - 1];
    const compacted = slice.some((x) => x.hadCompactionBefore || x.hadCompactionDuring);
    const maxDeltaTurn = slice.reduce((best, cur) =>
      (cur.deltaTokens || 0) > (best.deltaTokens || 0) ? cur : best
    );
    buckets.push({
      empty: false,
      band: last.band || "healthy",
      compacted,
      label: `#${slice[0].turnIndex}–#${last.turnIndex}`,
      score: last.scoreAtTurn ?? "--",
      endTokens: last.endTokens,
      deltaTokens: maxDeltaTurn.deltaTokens || 0,
      topTool: maxDeltaTurn.topTool || last.topTool || "",
      preview: last.preview || "",
    });
  }
  return buckets;
}

function bandHeading(band, isZh) {
  if (isZh) {
    if (band === "rot") return "建議開新對話";
    if (band === "fatigued") return "注意力疲勞";
    if (band === "drifting") return "開始膨脹";
    return "健康清晰";
  }
  if (band === "rot") return "Context Rot";
  if (band === "fatigued") return "Fatigued";
  if (band === "drifting") return "Drifting";
  return "Healthy";
}

function renderMicroHealth(t) {
  const a = state.analysis || {};
  const band = a.band || "healthy";
  const isDanger = band === "rot" || band === "fatigued";
  const isZh = state.locale === "zh-TW";
  const segments = buildMicroSegments(a.turns || []);
  const selectedSeg =
    state.selectedSegIndex >= 0 &&
    state.selectedSegIndex < segments.length &&
    !segments[state.selectedSegIndex]?.empty
      ? segments[state.selectedSegIndex]
      : null;
  const culprits = Array.isArray(a.topCulprits) ? a.topCulprits.slice(0, 3) : [];

  const segHtml = segments
    .map((seg, idx) => {
      if (seg.empty) return `<span class="micro-seg empty"></span>`;
      const tick = seg.compacted
        ? `<span class="micro-comp-tick" title="${escapeHtml(t("legendCompaction"))}"></span>`
        : "";
      return `<button type="button" class="micro-seg ${state.selectedSegIndex === idx ? "selected" : ""}" style="background:${bandColorVar(seg.band)}" data-action="toggle-seg" data-idx="${idx}" title="${escapeHtml(seg.label)} · ${fmtTok(seg.endTokens)} tok"></button>${tick}`;
    })
    .join("");

  const detailHtml = selectedSeg
    ? `
      <div class="micro-turn-detail">
        <div style="display:flex;justify-content:space-between;gap:8px;font-weight:700;color:var(--cd-text);">
          <span>${escapeHtml(selectedSeg.label)} · ${selectedSeg.score}/100</span>
          <span style="font-family:var(--cd-mono);font-weight:600;">${fmtTok(selectedSeg.endTokens)} (+${fmtTok(selectedSeg.deltaTokens)})</span>
        </div>
        <div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
          ${selectedSeg.topTool ? `<code>${escapeHtml(selectedSeg.topTool)}</code> · ` : ""}${escapeHtml(selectedSeg.preview)}
        </div>
      </div>
    `
    : "";

  const culpritsHtml =
    state.culpritsExpanded && culprits.length > 0
      ? `
        <div class="micro-culprits">
          ${culprits
            .map(
              (c) => `
              <div class="micro-culprit-row">
                <span class="micro-culprit-text" title="${escapeHtml(c.targetHint || "")}">
                  #${c.turnIndex} ${escapeHtml(c.toolName || "step")}${c.targetHint ? ` · ${escapeHtml(c.targetHint)}` : ""}
                </span>
                <span class="culprit-delta">+${fmtTok(c.deltaTokens)}</span>
              </div>
            `
            )
            .join("")}
        </div>
      `
      : "";

  const displayTitle = a.officialTitle || a.title || "";
  const projName = a.projectName || "";
  const sessionIdHtml =
    projName || displayTitle
      ? `
      <div class="micro-session-id" title="${escapeHtml(projName ? `${projName} · ${displayTitle}` : displayTitle)}">
        ${projName ? `<span class="micro-proj-pill">${ICONS.folder}<span>${escapeHtml(projName)}</span></span>` : ""}
        <span class="micro-session-title">${escapeHtml(displayTitle)}</span>
      </div>
    `
      : "";

  return `
    <div class="inline-micro-card card-band-${escapeHtml(band)}">
      <div class="micro-eyebrow">
        <span class="micro-sub-brand">${LOGO_SVG}<span>Context Dock</span></span>
        <div class="micro-util-btns">
          <button type="button" class="micro-icon-btn" data-action="toggle-lang" title="Switch language">${escapeHtml(t("langToggle"))}</button>
          <button type="button" class="micro-icon-btn" data-action="refresh" title="${escapeHtml(t("refresh"))}">${ICONS.refresh}</button>
        </div>
      </div>

      ${sessionIdHtml}

      <div class="micro-hero-row">
        <div class="micro-status-title" style="color:${bandFgColorVar(band)}">
          <span class="status-dot dot-${escapeHtml(band)}"></span>
          <span>${escapeHtml(bandHeading(band, isZh))}</span>
        </div>
        <div class="micro-score-figure">
          <span class="micro-score" style="color:${bandFgColorVar(band)}">${a.score ?? 100}</span>
          <span class="micro-score-den">/100</span>
        </div>
      </div>

      <div class="micro-segments">${segHtml}</div>

      <div class="micro-kpi-trio">
        <div class="micro-kpi-cell">
          <span class="micro-kpi-num">${fmtTok(a.totalCtxTokens)}</span>
          <span class="micro-kpi-lbl">${escapeHtml(t("kpiTokens"))}</span>
        </div>
        <div class="micro-kpi-cell">
          <span class="micro-kpi-num">${a.userTurns || 0}</span>
          <span class="micro-kpi-lbl">${escapeHtml(t("kpiTurns"))}</span>
        </div>
        <div class="micro-kpi-cell">
          <span class="micro-kpi-num">${a.compactions || 0}</span>
          <span class="micro-kpi-lbl">${escapeHtml(t("kpiCompactions"))}</span>
        </div>
      </div>

      <div class="micro-advice">${escapeHtml(bandAdvice(band, t))}</div>

      ${detailHtml}

      <div class="micro-action-strip">
        <button type="button" class="micro-btn ${isDanger ? "micro-btn-danger" : "micro-btn-cta"}" data-action="switch-mode" data-mode="handoff">
          ${ICONS.handoff}
          <span>Smart Handoff</span>
        </button>
        <div class="micro-action-right">
          <button type="button" class="micro-btn" data-action="copy-compact" title="${escapeHtml(state.compactCommand || "/compact")}">
            ${ICONS.compact}
            <span>/compact</span>
          </button>
          ${
            culprits.length > 0
              ? `<button type="button" class="micro-btn micro-btn-icon-only" data-action="toggle-culprits" title="${escapeHtml(t("culpritsTitle"))}">
                  ${ICONS.spike}
                  ${state.culpritsExpanded ? ICONS.chevronUp : ICONS.chevronDown}
                </button>`
              : ""
          }
        </div>
      </div>

      ${culpritsHtml}
    </div>
  `;
}

function renderMicroHandoff(t) {
  const h = state.handoff || { prompt: "", estimatedPromptTokens: 0, estimatedSavedTokens: 0 };
  const isZh = state.locale === "zh-TW";
  return `
    <div class="inline-handoff-card">
      <div class="micro-header" style="align-items:center;">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;min-width:0;">
          <span class="handoff-brand-title">${LOGO_SVG}<span>Smart Handoff</span></span>
          <span class="saving-pill">${escapeHtml(t("handoffSaving", { saved: fmtTok(h.estimatedSavedTokens) }))}</span>
        </div>
        <div class="micro-util-btns">
          <button type="button" class="micro-btn micro-btn-compact" data-action="switch-mode" data-mode="health">
            ${ICONS.arrowLeft}
            <span>${isZh ? "返回" : "Back"}</span>
          </button>
          <button type="button" class="micro-icon-btn" data-action="toggle-lang">${escapeHtml(t("langToggle"))}</button>
        </div>
      </div>

      <div class="inline-handoff-chips">
        <label class="check-label check-pill ${state.handoffOpts.includeGoal ? "is-checked" : ""}"><input type="checkbox" data-handoff-opt="includeGoal" ${state.handoffOpts.includeGoal ? "checked" : ""}/> ${escapeHtml(t("optGoal"))}</label>
        <label class="check-label check-pill ${state.handoffOpts.includeRecentRequests ? "is-checked" : ""}"><input type="checkbox" data-handoff-opt="includeRecentRequests" ${state.handoffOpts.includeRecentRequests ? "checked" : ""}/> ${escapeHtml(t("optRecent"))}</label>
        <label class="check-label check-pill ${state.handoffOpts.includeFiles ? "is-checked" : ""}"><input type="checkbox" data-handoff-opt="includeFiles" ${state.handoffOpts.includeFiles ? "checked" : ""}/> ${escapeHtml(t("optFiles"))}</label>
        <label class="check-label check-pill ${state.handoffOpts.includeGit ? "is-checked" : ""}"><input type="checkbox" data-handoff-opt="includeGit" ${state.handoffOpts.includeGit ? "checked" : ""}/> ${escapeHtml(t("optGit"))}</label>
        <label class="check-label check-pill ${state.handoffOpts.includeTranscriptRef ? "is-checked" : ""}"><input type="checkbox" data-handoff-opt="includeTranscriptRef" ${state.handoffOpts.includeTranscriptRef ? "checked" : ""}/> ${escapeHtml(t("optRef"))}</label>
      </div>

      <textarea class="textarea inline-textarea" id="handoff-prompt-box">${escapeHtml(state.handoffPromptEdited || h.prompt)}</textarea>

      <div class="action-bar">
        <button type="button" class="btn btn-primary btn-grow" data-action="launch-handoff">
          ${ICONS.handoff}
          <span>${escapeHtml(t("btnLaunchNew"))}</span>
        </button>
        <button type="button" class="btn" data-action="copy-handoff">
          ${ICONS.copy}
          <span>${escapeHtml(t("btnCopyHandoff"))}</span>
        </button>
      </div>
    </div>
  `;
}

function render() {
  const t = createTranslator(state.locale);
  if (state.loading) {
    rootEl.innerHTML = `<div class="inline-canvas"><div class="inline-micro-card"><div class="micro-advice">Analyzing context...</div></div></div>`;
    return;
  }

  let bodyHtml = "";
  if (state.error) {
    bodyHtml = `<div class="inline-micro-card"><div class="micro-advice">${escapeHtml(t("errorPrefix"))}${escapeHtml(state.error)}</div></div>`;
  } else if (state.mode === "handoff") {
    bodyHtml = renderMicroHandoff(t);
  } else {
    bodyHtml = renderMicroHealth(t);
  }

  rootEl.innerHTML = `<div class="inline-canvas">${bodyHtml}</div>`;
}

rootEl.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const action = el.getAttribute("data-action");
  const t = createTranslator(state.locale);

  if (action === "switch-mode") {
    state.mode = el.getAttribute("data-mode") || "health";
    render();
  } else if (action === "toggle-seg") {
    const idx = Number(el.getAttribute("data-idx"));
    state.selectedSegIndex = state.selectedSegIndex === idx ? -1 : idx;
    render();
  } else if (action === "toggle-culprits") {
    state.culpritsExpanded = !state.culpritsExpanded;
    render();
  } else if (action === "toggle-lang") {
    state.locale = state.locale === "zh-TW" ? "en" : "zh-TW";
    render();
    await callServer("cd_update_settings", {
      locale: state.locale,
      conversationId: state.analysis?.conversationId || undefined,
      hostConversationId: state.hostConversationId || undefined,
    });
  } else if (action === "refresh") {
    const payload = await callServer("cd_get_state", {
      conversationId: state.analysis?.conversationId || undefined,
      hostConversationId: state.hostConversationId || undefined,
      includeSessions: false,
    });
    if (payload) applyPayload(payload, true);
    showToast(t("toastRefreshed"));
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

  app = new App({ name: "Context Dock Inline", version: "1.6.1" });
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
