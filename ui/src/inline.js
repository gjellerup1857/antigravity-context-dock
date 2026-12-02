/**
 * Context Dock Inline Chat Card UI (`/context` & `/handoff`)
 * Renders directly inside the Antigravity conversation stream (no aux_pane/global entrypoints).
 */

import { App } from "@modelcontextprotocol/ext-apps";
import {
  DEFAULT_UI_COLORS,
  LOGO_SVG,
  applyCustomAppearance,
  copyToClipboard,
  createTranslator,
  detectLocale,
  dispatchSmartHandoff,
  escapeHtml,
  fmtTok,
  renderCulpritsList,
  renderHealthHero,
  renderTurnMinimap,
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
  locale: "zh-TW",
  settings: {
    minimapOrientation: "horizontal",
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
  }, 3000);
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

function render() {
  const t = createTranslator(state.locale);
  if (state.loading) {
    rootEl.innerHTML = `<div class="loading-state">Analyzing conversation context...</div>`;
    return;
  }

  const a = state.analysis || {};
  const h = state.handoff || { prompt: "", estimatedPromptTokens: 0, estimatedSavedTokens: 0 };
  const isDanger = a.band === "rot" || a.band === "fatigued";

  let bodyHtml = "";
  if (state.error) {
    bodyHtml = `<div class="card">${escapeHtml(t("errorPrefix"))}${escapeHtml(state.error)}</div>`;
  } else if (state.mode === "handoff") {
    bodyHtml = `
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">${escapeHtml(t("handoffTitle"))}</div>
            <div class="card-subtitle">${escapeHtml(t("handoffPromptSize", { size: fmtTok(h.estimatedPromptTokens) }))}</div>
          </div>
          <span class="saving-pill">${escapeHtml(t("handoffSaving", { saved: fmtTok(h.estimatedSavedTokens) }))}</span>
        </div>
        <div class="toggle-row">
          <label class="check-label"><input type="checkbox" data-handoff-opt="includeGoal" ${state.handoffOpts.includeGoal ? "checked" : ""}/> ${escapeHtml(t("optGoal"))}</label>
          <label class="check-label"><input type="checkbox" data-handoff-opt="includeRecentRequests" ${state.handoffOpts.includeRecentRequests ? "checked" : ""}/> ${escapeHtml(t("optRecent"))}</label>
          <label class="check-label"><input type="checkbox" data-handoff-opt="includeFiles" ${state.handoffOpts.includeFiles ? "checked" : ""}/> ${escapeHtml(t("optFiles"))}</label>
          <label class="check-label"><input type="checkbox" data-handoff-opt="includeGit" ${state.handoffOpts.includeGit ? "checked" : ""}/> ${escapeHtml(t("optGit"))}</label>
          <label class="check-label"><input type="checkbox" data-handoff-opt="includeTranscriptRef" ${state.handoffOpts.includeTranscriptRef ? "checked" : ""}/> ${escapeHtml(t("optRef"))}</label>
        </div>
        <input class="input" id="handoff-custom-note" style="margin-bottom:8px;font-family:var(--cd-font);" placeholder="${escapeHtml(t("customNotePlaceholder"))}" value="${escapeHtml(state.handoffOpts.customNote)}" />
        <textarea class="textarea" id="handoff-prompt-box">${escapeHtml(state.handoffPromptEdited || h.prompt)}</textarea>
        <div class="action-bar" style="margin-top:10px;">
          <button class="btn btn-primary btn-grow" data-action="launch-handoff">${escapeHtml(t("btnLaunchNew"))}</button>
          <button class="btn" data-action="copy-handoff">${escapeHtml(t("btnCopyHandoff"))}</button>
        </div>
      </div>
    `;
  } else {
    bodyHtml = `
      <div class="card">${renderHealthHero(a, t)}</div>
      <div class="card">
        ${renderTurnMinimap({
          analysis: a,
          selectedTurnIndex: state.selectedTurnIndex,
          orientation: state.settings.minimapOrientation,
          t,
        })}
      </div>
      <div class="card">
        <div class="card-header">
          <div class="card-title">${escapeHtml(t("culpritsTitle"))}</div>
        </div>
        ${renderCulpritsList(a, t, 3)}
      </div>
      <div class="action-bar">
        <button class="btn ${isDanger ? "btn-danger-cta" : "btn-primary"} btn-grow" data-action="switch-mode" data-mode="handoff">
          ${escapeHtml(t("btnHandoff"))}
        </button>
        <button class="btn" data-action="copy-compact">${escapeHtml(t("btnCopyCompact"))}</button>
      </div>
    `;
  }

  rootEl.innerHTML = `
    <header class="topbar">
      <div class="brand">
        <span class="brand-icon">${LOGO_SVG}</span>
        <span>${escapeHtml(t("appName"))}</span>
      </div>
      <div class="topbar-actions">
        <button class="btn btn-sm ${state.mode === "health" ? "btn-primary" : ""}" data-action="switch-mode" data-mode="health">${escapeHtml(t("inlineTabHealth"))}</button>
        <button class="btn btn-sm ${state.mode === "handoff" ? "btn-primary" : ""}" data-action="switch-mode" data-mode="handoff">${escapeHtml(t("inlineTabHandoff"))}</button>
        <button class="btn btn-ghost btn-sm" data-action="toggle-lang">${escapeHtml(t("langToggle"))}</button>
        <button class="btn btn-ghost btn-sm" data-action="refresh" title="${escapeHtml(t("refresh"))}">↻</button>
      </div>
    </header>
    <main class="content">
      ${bodyHtml}
    </main>
  `;
}

rootEl.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const action = el.getAttribute("data-action");
  const t = createTranslator(state.locale);

  if (action === "switch-mode") {
    state.mode = el.getAttribute("data-mode") || "health";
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
  } else if (action === "set-orient") {
    state.settings.minimapOrientation = el.getAttribute("data-orient");
    render();
    await callServer("cd_update_settings", {
      minimapOrientation: state.settings.minimapOrientation,
    });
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
  } else if (e.target.id === "handoff-custom-note") {
    state.handoffOpts.customNote = e.target.value;
    clearTimeout(window.__cdNoteDebounce);
    window.__cdNoteDebounce = setTimeout(rebuildHandoff, 350);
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

  app = new App({ name: "Context Dock Inline", version: "1.1.0" });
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
