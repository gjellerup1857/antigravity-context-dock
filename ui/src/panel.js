/**
 * Context Dock Side Panel (`aux_pane`) & Left Sidebar (`global`) UI
 *
 * Features:
 *  - Live 5-dimension Context Health Gauge + Horizontal/Vertical Turn Minimap + Top 5 Culprits
 *  - Multi-session local health overview with 1-click switch
 *  - Built-in Smart Handoff distiller & 1-click fresh conversation launcher
 *  - Full Display Mode (Both / Chat Only / Sidebar Only) & Alert Trigger Settings synced with Hooks
 *  - 3-Step Dimmed Spotlight Onboarding Tour on first open (replayable anytime)
 */

import { App } from "@modelcontextprotocol/ext-apps";
import {
  DEFAULT_UI_COLORS,
  ICONS,
  LOGO_SVG,
  UI_COLOR_PRESETS,
  applyCustomAppearance,
  bandLabel,
  copyToClipboard,
  createTranslator,
  detectLocale,
  dispatchSmartHandoff,
  escapeHtml,
  fmtTok,
  openFileInHost,
  renderCulpritsList,
  renderHealthHero,
  renderTurnMinimap,
  syncHostTheme,
} from "./shared.js";

const rootEl = document.getElementById("app");
const isMockMode = Boolean(window.__CONTEXT_DOCK_MOCK__);
const UNASSIGNED_PROJECT_KEY = "__unassigned__";

let app = null;
let state = {
  loading: !isMockMode,
  error: "",
  tab: "health", // "health" | "settings"
  showHandoffView: false,
  selectedTurnIndex: -1,
  turnDetailsExpanded: false,
  turnPromptExpanded: false,
  expandedCulpritIndex: -1,
  selectedConversationId: "",
  selectedProjectKey: "",
  activeConversationId: "",
  hostConversationId: "",
  pinnedByUser: false,
  currentProject: null,
  registeredProjects: [],
  locale: "zh-TW",
  settings: {
    displayMode: "both",
    chatTrigger: "threshold",
    minimapOrientation: "horizontal",
    barStyle: "rounded",
    colors: { ...DEFAULT_UI_COLORS },
    warnTokens: 120000,
    orangeTokens: 250000,
    redTokens: 400000,
    contextWindowTokens: 1000000,
    onboardingCompleted: false,
    locale: "auto",
  },
  analysis: null,
  handoff: null,
  compactCommand: "/compact",
  sessions: [],
  handoffOpts: {
    includeGoal: true,
    includeRecentRequests: true,
    includeFiles: true,
    includeGit: true,
    includeTranscriptRef: true,
    customNote: "",
  },
  handoffPromptEdited: "",
  tourActive: false,
  tourStep: 0, // 0, 1, 2
  chatOnlyBannerDismissed: false,
  toastMsg: "",
};

let toastTimer = null;

function showToast(msg) {
  state.toastMsg = msg;
  renderToastOnly();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    state.toastMsg = "";
    renderToastOnly();
  }, 3200);
}

function renderToastOnly() {
  const existing = document.getElementById("cd-toast");
  if (existing) existing.remove();
  if (!state.toastMsg) return;
  const div = document.createElement("div");
  div.id = "cd-toast";
  div.className = "toast";
  div.textContent = state.toastMsg;
  document.body.appendChild(div);
}

function applyPayload(payload, preserveTab = false) {
  if (!payload || payload.ok === false) {
    state.error = payload?.error || "Failed to load state";
    state.loading = false;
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
    const prevCid = state.analysis?.conversationId || "";
    state.analysis = payload.analysis;
    state.selectedConversationId = payload.analysis.conversationId || state.selectedConversationId;
    if (
      prevCid !== state.selectedConversationId ||
      state.selectedTurnIndex < 0 ||
      state.selectedTurnIndex >= (payload.analysis.turns?.length || 0)
    ) {
      state.selectedTurnIndex = Math.max(0, (payload.analysis.turns?.length || 1) - 1);
      if (prevCid !== state.selectedConversationId) {
        state.turnDetailsExpanded = false;
        state.turnPromptExpanded = false;
        state.expandedCulpritIndex = -1;
      }
    }
  }
  if (typeof payload.hostConversationId === "string" && payload.hostConversationId) {
    if (state.hostConversationId && state.hostConversationId !== payload.hostConversationId) {
      state.pinnedByUser = false;
    }
    state.hostConversationId = payload.hostConversationId;
  }
  if (typeof payload.activeConversationId === "string") {
    state.activeConversationId = payload.activeConversationId;
  } else if (payload.analysis?.conversationId && !state.activeConversationId) {
    state.activeConversationId = payload.analysis.conversationId;
  }
  if (payload.currentProject !== undefined) {
    state.currentProject = payload.currentProject;
  }
  if (Array.isArray(payload.registeredProjects)) {
    state.registeredProjects = payload.registeredProjects;
  }
  if (state.analysis) {
    state.selectedProjectKey = state.analysis.projectName || UNASSIGNED_PROJECT_KEY;
  }
  if (!preserveTab) {
    state.pinnedByUser = Boolean(payload.isManualSelection);
  }
  if (payload.handoff) {
    state.handoff = payload.handoff;
    state.handoffPromptEdited = payload.handoff.prompt || "";
  }
  if (payload.compactCommand) state.compactCommand = payload.compactCommand;
  if (Array.isArray(payload.sessions)) state.sessions = payload.sessions;
  if (!preserveTab && payload.initialTab) {
    state.tab = payload.initialTab === "settings" ? "settings" : "health";
  }

  // Trigger spotlight tour automatically on first open if not completed
  if (
    !state.settings.onboardingCompleted &&
    !state.tourActive &&
    state.tab === "health" &&
    !state.showHandoffView
  ) {
    state.tourActive = true;
    state.tourStep = 0;
  }
  render();
  if (!preserveTab) {
    try {
      window.scrollTo(0, 0);
    } catch {}
  }
}

async function callServer(name, args = {}) {
  if (isMockMode) {
    if (name === "cd_update_settings") {
      const mergedColors = args.colors
        ? { ...state.settings.colors, ...args.colors }
        : state.settings.colors;
      state.settings = { ...state.settings, ...args, colors: mergedColors };
      state.locale = detectLocale(state.settings.locale);
      applyCustomAppearance(state.settings);
      render();
      return { ok: true };
    }
    return { ok: true };
  }
  if (!app) return null;
  const res = await app.callServerTool({ name, arguments: args });
  return res?.structuredContent || null;
}

async function refreshState(conversationId = null) {
  const targetCid =
    conversationId !== null
      ? conversationId
      : state.pinnedByUser
        ? state.selectedConversationId
        : "";
  try {
    const payload = await callServer("cd_get_state", {
      conversationId: targetCid || undefined,
      hostConversationId: state.hostConversationId || undefined,
      includeSessions: true,
    });
    if (payload) applyPayload(payload, true);
  } catch (err) {
    const t = createTranslator(state.locale);
    showToast(`${t("errorPrefix")}${err.message || err}`);
  }
}

async function updateSettings(patch, silent = false) {
  const t = createTranslator(state.locale);
  try {
    const payload = await callServer("cd_update_settings", {
      ...patch,
      conversationId: state.selectedConversationId || undefined,
      hostConversationId: state.hostConversationId || undefined,
    });
    if (payload && payload.analysis) {
      applyPayload(payload, true);
    } else {
      state.settings = { ...state.settings, ...patch };
      state.locale = detectLocale(state.settings.locale);
      render();
    }
    if (!silent) showToast(t("toastSaved"));
  } catch (err) {
    showToast(`${t("errorPrefix")}${err.message || err}`);
  }
}

async function rebuildHandoff() {
  const t = createTranslator(state.locale);
  try {
    const payload = await callServer("cd_build_handoff", {
      conversationId: state.selectedConversationId || undefined,
      hostConversationId: state.hostConversationId || undefined,
      ...state.handoffOpts,
    });
    if (payload?.handoff) {
      state.handoff = payload.handoff;
      state.handoffPromptEdited = payload.handoff.prompt || "";
      render();
    }
  } catch (err) {
    showToast(`${t("errorPrefix")}${err.message || err}`);
  }
}

function renderHealthTab(t) {
  if (state.showHandoffView) {
    const h = state.handoff || { prompt: "", estimatedPromptTokens: 0, estimatedSavedTokens: 0 };
    return `
      <div class="card">
        <div class="handoff-card-header">
          <div class="handoff-header-bar">
            <button type="button" class="icon-btn handoff-back-btn" data-action="close-handoff" title="${escapeHtml(t("btnBackHealth"))}" aria-label="${escapeHtml(t("btnBackHealth"))}">${ICONS.chevronLeft}</button>
            <span class="saving-pill">${escapeHtml(t("handoffSaving", { saved: fmtTok(h.estimatedSavedTokens) }))}</span>
          </div>
          <div class="handoff-title-block">
            <div class="card-title handoff-full-title">${escapeHtml(t("handoffTitle"))}</div>
            <div class="card-subtitle">${escapeHtml(t("handoffPromptSize", { size: fmtTok(h.estimatedPromptTokens) }))}</div>
          </div>
        </div>
        <div class="toggle-row">
          <label class="check-label check-pill ${state.handoffOpts.includeGoal ? "is-checked" : ""}"><input type="checkbox" data-handoff-opt="includeGoal" ${state.handoffOpts.includeGoal ? "checked" : ""}/> ${escapeHtml(t("optGoal"))}</label>
          <label class="check-label check-pill ${state.handoffOpts.includeRecentRequests ? "is-checked" : ""}"><input type="checkbox" data-handoff-opt="includeRecentRequests" ${state.handoffOpts.includeRecentRequests ? "checked" : ""}/> ${escapeHtml(t("optRecent"))}</label>
          <label class="check-label check-pill ${state.handoffOpts.includeFiles ? "is-checked" : ""}"><input type="checkbox" data-handoff-opt="includeFiles" ${state.handoffOpts.includeFiles ? "checked" : ""}/> ${escapeHtml(t("optFiles"))}</label>
          <label class="check-label check-pill ${state.handoffOpts.includeGit ? "is-checked" : ""}"><input type="checkbox" data-handoff-opt="includeGit" ${state.handoffOpts.includeGit ? "checked" : ""}/> ${escapeHtml(t("optGit"))}</label>
          <label class="check-label check-pill ${state.handoffOpts.includeTranscriptRef ? "is-checked" : ""}"><input type="checkbox" data-handoff-opt="includeTranscriptRef" ${state.handoffOpts.includeTranscriptRef ? "checked" : ""}/> ${escapeHtml(t("optRef"))}</label>
        </div>
        <input class="input" id="handoff-custom-note" style="margin-bottom:10px;font-family:var(--cd-font);" placeholder="${escapeHtml(t("customNotePlaceholder"))}" value="${escapeHtml(state.handoffOpts.customNote)}" />
        <textarea class="textarea" id="handoff-prompt-box">${escapeHtml(state.handoffPromptEdited || h.prompt)}</textarea>
        <div class="action-bar" style="margin-top:12px;">
          <button type="button" class="btn btn-primary btn-grow" data-action="launch-handoff">${ICONS.handoff}<span>${escapeHtml(t("btnLaunchNew"))}</span></button>
          <button type="button" class="btn" data-action="copy-handoff">${ICONS.copy}<span>${escapeHtml(t("btnCopyHandoff"))}</span></button>
        </div>
      </div>
    `;
  }

  const a = state.analysis || {};
  const isDanger = a.band === "rot" || a.band === "fatigued";

  return `
    ${
      state.settings.displayMode === "chat_only" && !state.chatOnlyBannerDismissed
        ? `
        <div class="notice-banner">
          <span class="notice-banner-text">${escapeHtml(t("chatOnlyBanner"))}</span>
          <button type="button" class="notice-close-btn" data-action="dismiss-chat-only-banner" title="${escapeHtml(t("dismissNotice"))}" aria-label="${escapeHtml(t("dismissNotice"))}">
            ${ICONS.close}
          </button>
        </div>
      `
        : ""
    }
    <div data-tour="step-1" style="display:flex;flex-direction:column;gap:12px;">
      <div class="card">
        ${renderHealthHero(a, t)}
      </div>
      <div class="card">
        ${renderTurnMinimap({
          analysis: a,
          selectedTurnIndex: state.selectedTurnIndex,
          orientation: state.settings.minimapOrientation,
          turnDetailsExpanded: state.turnDetailsExpanded,
          turnPromptExpanded: state.turnPromptExpanded,
          t,
        })}
      </div>
    </div>
    <div class="card">
      <div class="card-header">
        <div>
          <div class="card-title">${escapeHtml(t("culpritsTitle"))}</div>
          <div class="card-subtitle">${escapeHtml(t("culpritsHint"))}</div>
        </div>
      </div>
      ${renderCulpritsList(a, t, 5, state.expandedCulpritIndex)}
    </div>
    <div class="action-bar" data-tour="step-2">
      <button type="button" class="btn ${isDanger ? "btn-danger-cta" : "btn-primary"} btn-grow" data-action="open-handoff">
        ${ICONS.handoff}
        <span>${escapeHtml(t("btnHandoff"))}</span>
      </button>
      <button type="button" class="btn" data-action="copy-compact">
        ${ICONS.compact}
        <span>${escapeHtml(t("btnCopyCompact"))}</span>
      </button>
    </div>
  `;
}

function sessionKindLabel(item, t) {
  if (item?.isSubagent) return t("badgeSubagent");
  if (item?.isSideQuestion) return t("badgeSideQuestion");
  if (item?.isSidecar || item?.isBackground) return t("badgeBackground");
  return "";
}

function getEffectiveCurrentProjectName() {
  return state.currentProject?.name || state.analysis?.projectName || "";
}

function getAllCandidateSessions() {
  const a = state.analysis;
  const isDifferentFromActive = Boolean(
    a?.conversationId &&
      state.activeConversationId &&
      a.conversationId !== state.activeConversationId
  );
  const allSessions = Array.isArray(state.sessions) ? state.sessions : [];
  if (!a || !a.conversationId) return allSessions;
  const hasCurrent = allSessions.some((s) => s.conversationId === a.conversationId);
  if (hasCurrent) return allSessions;
  return [
    {
      conversationId: a.conversationId,
      officialTitle: a.officialTitle || "",
      title: a.officialTitle || a.title || a.conversationId,
      projectName: a.projectName || "",
      score: a.score ?? 100,
      band: a.band || "healthy",
      isBackground: Boolean(a.isBackground),
      isSubagent: Boolean(a.isSubagent),
      isSideQuestion: Boolean(a.isSideQuestion),
      isSidecar: Boolean(a.isSidecar),
      isActive: !isDifferentFromActive,
    },
    ...allSessions,
  ];
}

function buildProjectGroups(t) {
  const pool = getAllCandidateSessions().filter(
    (s) => !s.isBackground || s.conversationId === state.analysis?.conversationId
  );
  const byKey = new Map();
  for (const s of pool) {
    const key = s.projectName || UNASSIGNED_PROJECT_KEY;
    if (!byKey.has(key)) {
      byKey.set(key, {
        key,
        label: s.projectName || t("ctxNoProject"),
        sessions: [],
        hasActive: false,
        isSidecar: Boolean(s.isSidecar),
      });
    }
    const grp = byKey.get(key);
    grp.sessions.push(s);
    if (s.isActive) grp.hasActive = true;
    if (!s.isSidecar) grp.isSidecar = false;
  }

  const registeredReal = new Set(
    (state.registeredProjects || [])
      .filter((p) => p?.name && !p.isSidecar)
      .map((p) => p.name)
  );
  const rootProjName = getEffectiveCurrentProjectName();

  const primaryProjects = [];
  const otherProjects = [];
  for (const grp of byKey.values()) {
    const isPrimary =
      grp.key !== UNASSIGNED_PROJECT_KEY &&
      !grp.isSidecar &&
      (registeredReal.size === 0 || registeredReal.has(grp.key) || grp.key === rootProjName);
    if (isPrimary) primaryProjects.push(grp);
    else otherProjects.push(grp);
  }

  const sortGroup = (a, b) => {
    if (a.key === rootProjName && b.key !== rootProjName) return -1;
    if (b.key === rootProjName && a.key !== rootProjName) return 1;
    if (a.hasActive && !b.hasActive) return -1;
    if (b.hasActive && !a.hasActive) return 1;
    if (a.key === UNASSIGNED_PROJECT_KEY && b.key !== UNASSIGNED_PROJECT_KEY) return 1;
    if (b.key === UNASSIGNED_PROJECT_KEY && a.key !== UNASSIGNED_PROJECT_KEY) return -1;
    return 0;
  };
  primaryProjects.sort(sortGroup);
  otherProjects.sort(sortGroup);

  return { byKey, primaryProjects, otherProjects };
}

function renderContextBar(t) {
  const a = state.analysis;
  if (!a || !a.conversationId) return "";

  const isDifferentFromActive = Boolean(
    state.activeConversationId && a.conversationId !== state.activeConversationId
  );
  const bgLabel = sessionKindLabel(a, t);
  const { byKey, primaryProjects, otherProjects } = buildProjectGroups(t);

  const fallbackKey = a.projectName || UNASSIGNED_PROJECT_KEY;
  const activeProjKey =
    state.selectedProjectKey && byKey.has(state.selectedProjectKey)
      ? state.selectedProjectKey
      : fallbackKey;
  const selectedGroup = byKey.get(activeProjKey);
  const projectSessions = selectedGroup ? selectedGroup.sessions : [];

  const renderProjOpt = (grp) =>
    `<option value="${escapeHtml(grp.key)}" ${grp.key === activeProjKey ? "selected" : ""}>${escapeHtml(
      `${grp.label} (${grp.sessions.length})`
    )}</option>`;

  let projectOptionsHtml = "";
  if (primaryProjects.length > 0 && otherProjects.length > 0) {
    projectOptionsHtml += `<optgroup label="${escapeHtml(t("ctxProjectGroupProjects"))}">`;
    for (const grp of primaryProjects) projectOptionsHtml += renderProjOpt(grp);
    projectOptionsHtml += `</optgroup>`;
    projectOptionsHtml += `<optgroup label="${escapeHtml(t("ctxProjectGroupOther"))}">`;
    for (const grp of otherProjects) projectOptionsHtml += renderProjOpt(grp);
    projectOptionsHtml += `</optgroup>`;
  } else {
    for (const grp of [...primaryProjects, ...otherProjects]) {
      projectOptionsHtml += renderProjOpt(grp);
    }
  }

  const formatSessionOpt = (s) => {
    const title = s.officialTitle || s.title || s.conversationId.slice(0, 8);
    const shortTitle = title.length > 54 ? title.slice(0, 51) + "..." : title;
    const activeMark = s.isActive ? ` · ${t("activeBadge")}` : "";
    return `${shortTitle} (${s.score}/100${activeMark})`;
  };

  const sessionOptionsHtml = projectSessions
    .map(
      (s) =>
        `<option value="${escapeHtml(s.conversationId)}" ${s.conversationId === a.conversationId ? "selected" : ""}>${escapeHtml(
          formatSessionOpt(s)
        )}</option>`
    )
    .join("");

  return `
    <div class="context-bar">
      <div class="context-bar-top">
        <div class="context-bar-badges">
          <div class="ctx-project-select-wrap" title="${escapeHtml(a.workspace || selectedGroup?.label || t("ctxNoProject"))}">
            <span class="ctx-project-icon" aria-hidden="true">${ICONS.folder}</span>
            <select class="ctx-project-select" id="cd-project-select" data-action-select="switch-project" aria-label="${escapeHtml(t("ctxProjectSelectLabel"))}">
              ${projectOptionsHtml}
            </select>
            <span class="ctx-project-chevron" aria-hidden="true">${ICONS.chevronDown}</span>
          </div>
          <span class="ctx-status-pill ${isDifferentFromActive ? "is-manual" : "is-live"}">
            <span class="ctx-live-dot"></span>
            <span>${escapeHtml(isDifferentFromActive ? t("ctxManualMode") : t("ctxViewingNow"))}</span>
          </span>
          ${bgLabel ? `<span class="ctx-bg-pill">${escapeHtml(bgLabel)}</span>` : ""}
        </div>
        ${
          isDifferentFromActive
            ? `<button type="button" class="ctx-return-btn" data-action="follow-active">${ICONS.target}<span>${escapeHtml(t("ctxReturnActive"))}</span></button>`
            : ""
        }
      </div>
      <div class="context-select-wrap">
        <select class="context-select" id="cd-session-select" data-action-select="switch-session" aria-label="${escapeHtml(t("ctxSwitcherLabel"))}">
          ${sessionOptionsHtml}
        </select>
        <span class="context-select-chevron" aria-hidden="true">${ICONS.chevronDown}</span>
      </div>
    </div>
  `;
}

function renderSettingsTab(t) {
  const s = state.settings;
  const cols = { ...DEFAULT_UI_COLORS, ...(s.colors || {}) };
  const barStyle = s.barStyle || "rounded";
  const modes = [
    { id: "both", title: t("modeBothTitle"), desc: t("modeBothDesc") },
    { id: "chat_only", title: t("modeChatTitle"), desc: t("modeChatDesc") },
    { id: "sidebar_only", title: t("modeSidebarTitle"), desc: t("modeSidebarDesc") },
  ];
  const triggers = [
    {
      id: "threshold",
      title: t("trigThresholdTitle"),
      desc: t("trigThresholdDesc"),
      swatches: ["drifting", "fatigued", "rot"],
    },
    { id: "every_turn", title: t("trigEveryTitle"), desc: t("trigEveryDesc"), swatches: [] },
    { id: "critical", title: t("trigCriticalTitle"), desc: t("trigCriticalDesc"), swatches: ["rot"] },
    { id: "off", title: t("trigOffTitle"), desc: t("trigOffDesc"), swatches: [] },
  ];
  const shapes = [
    { id: "rounded", label: t("shapeRounded") },
    { id: "pill", label: t("shapePill") },
    { id: "square", label: t("shapeSquare") },
    { id: "dot", label: t("shapeDot") },
  ];
  const colorFields = [
    { key: "healthy", label: t("colHealthy"), dotClass: "dot-healthy" },
    { key: "drifting", label: t("colDrifting"), dotClass: "dot-drifting" },
    { key: "fatigued", label: t("colFatigued"), dotClass: "dot-fatigued" },
    { key: "rot", label: t("colRot"), dotClass: "dot-rot" },
    { key: "compaction", label: t("colCompaction"), dotClass: "dot-compaction" },
  ];

  const langs = [
    { id: "auto", label: t("langAuto") },
    { id: "zh-TW", label: t("langZhTw") },
    { id: "en", label: t("langEn") },
  ];

  return `
    <div class="settings-back-bar">
      <button type="button" class="icon-btn handoff-back-btn" data-action="toggle-settings" title="${escapeHtml(t("settingsBackHealth"))}" aria-label="${escapeHtml(t("settingsBackHealth"))}">${ICONS.chevronLeft}</button>
      <span class="settings-back-title">${escapeHtml(t("tabSettings"))}</span>
    </div>

    <div class="card settings-group">
      <div>
        <div class="card-title">${ICONS.globe}<span>${escapeHtml(t("settingsLangTitle"))}</span></div>
        <div class="card-subtitle">${escapeHtml(t("settingsLangSub"))}</div>
      </div>
      <div class="lang-cards">
        ${langs
          .map(
            (lg) => `
            <button type="button" class="radio-card lang-card ${s.locale === lg.id ? "selected" : ""}" data-action="set-locale" data-val="${lg.id}">
              <div class="radio-card-title">
                <span>${escapeHtml(lg.label)}</span>
                <span class="radio-indicator" aria-hidden="true"></span>
              </div>
            </button>
          `
          )
          .join("")}
      </div>
    </div>

    <div class="card settings-group">
      <div>
        <div class="card-title">${escapeHtml(t("settingsDisplayTitle"))}</div>
        <div class="card-subtitle">${escapeHtml(t("settingsDisplaySub"))}</div>
      </div>
      <div class="radio-cards">
        ${modes
          .map(
            (m) => `
            <div class="radio-card ${s.displayMode === m.id ? "selected" : ""}" data-action="set-display-mode" data-val="${m.id}">
              <div class="radio-card-title">
                <span>${escapeHtml(m.title)}</span>
                <span class="radio-indicator" aria-hidden="true"></span>
              </div>
              <div class="radio-card-desc">${escapeHtml(m.desc)}</div>
            </div>
          `
          )
          .join("")}
      </div>
    </div>

    <div class="card settings-group">
      <div>
        <div class="card-title">${escapeHtml(t("settingsTriggerTitle"))}</div>
        <div class="card-subtitle">${escapeHtml(t("settingsTriggerSub"))}</div>
      </div>
      <div class="trigger-list">
        ${triggers
          .map(
            (tr) => `
            <div class="radio-card ${s.chatTrigger === tr.id ? "selected" : ""}" data-action="set-chat-trigger" data-val="${tr.id}">
              <div class="radio-card-title">
                <span>${escapeHtml(tr.title)}</span>
                <span class="radio-indicator" aria-hidden="true"></span>
              </div>
              <div class="radio-card-desc">
                ${
                  tr.swatches.length
                    ? `<span class="inline-swatches">${tr.swatches
                        .map((sw) => `<span class="status-dot dot-${sw}"></span>`)
                        .join("")}</span> `
                    : ""
                }${escapeHtml(tr.desc)}
              </div>
            </div>
          `
          )
          .join("")}
      </div>
    </div>

    <div class="card settings-group">
      <div>
        <div class="card-title">${escapeHtml(t("settingsAppearanceTitle"))}</div>
        <div class="card-subtitle">${escapeHtml(t("settingsAppearanceSub"))}</div>
      </div>

      <div class="appearance-preview">
        <div class="appearance-preview-label">
          <span>${escapeHtml(t("previewLabel"))}</span>
          <span class="chip">${escapeHtml(shapes.find((x) => x.id === barStyle)?.label || barStyle)}</span>
        </div>
        <div class="waterline-track">
          <div class="waterline-fill" style="width:68%;background:linear-gradient(90deg, var(--cd-green) 0%, var(--cd-yellow) 45%, var(--cd-orange) 75%, var(--cd-red) 100%)"></div>
        </div>
        <div class="preview-blocks">
          <span class="turn-block" style="background:var(--cd-green)"></span>
          <span class="turn-block" style="background:var(--cd-green)"></span>
          <span class="turn-block" style="background:var(--cd-yellow)"></span>
          <span class="turn-block" style="background:var(--cd-yellow)"></span>
          <span class="turn-block" style="background:var(--cd-orange)"></span>
          <span class="compaction-divider-v"></span>
          <span class="turn-block" style="background:var(--cd-orange)"></span>
          <span class="turn-block" style="background:var(--cd-red)"></span>
          <span class="turn-block" style="background:var(--cd-red)"></span>
        </div>
      </div>

      <div>
        <div class="section-label">${escapeHtml(t("shapeLabel"))}</div>
        <div class="shape-grid">
          ${shapes
            .map(
              (sh) => `
              <button type="button" class="shape-card ${barStyle === sh.id ? "selected" : ""}" data-action="set-bar-style" data-val="${sh.id}">
                <span class="shape-sample s-${sh.id}">
                  <span style="background:var(--cd-green)"></span>
                  <span style="background:var(--cd-yellow)"></span>
                  <span style="background:var(--cd-orange)"></span>
                  <span style="background:var(--cd-red)"></span>
                </span>
                <span>${escapeHtml(sh.label)}</span>
              </button>
            `
            )
            .join("")}
        </div>
      </div>

      <div>
        <div class="section-label">${escapeHtml(t("presetsLabel"))}</div>
        <div class="preset-strip">
          ${UI_COLOR_PRESETS.map((p) => {
            const isMatch =
              cols.healthy.toLowerCase() === p.colors.healthy.toLowerCase() &&
              cols.drifting.toLowerCase() === p.colors.drifting.toLowerCase() &&
              cols.fatigued.toLowerCase() === p.colors.fatigued.toLowerCase() &&
              cols.rot.toLowerCase() === p.colors.rot.toLowerCase() &&
              cols.compaction.toLowerCase() === p.colors.compaction.toLowerCase();
            return `
            <button type="button" class="preset-btn ${isMatch ? "selected" : ""}" data-action="apply-palette" data-preset="${p.id}">
              <span class="preset-dots">
                <i style="background:${p.colors.healthy}"></i>
                <i style="background:${p.colors.drifting}"></i>
                <i style="background:${p.colors.fatigued}"></i>
                <i style="background:${p.colors.rot}"></i>
                <i style="background:${p.colors.compaction}"></i>
              </span>
              <span class="preset-name">${escapeHtml(state.locale === "zh-TW" ? p.labelZh : p.label)}</span>
            </button>
          `;
          }).join("")}
        </div>
      </div>

      <div>
        <div class="section-label">${escapeHtml(t("colorsLabel"))}</div>
        <div class="color-grid">
          ${colorFields
            .map(
              (cf) => `
              <div class="color-item">
                <div class="color-item-label">
                  <span class="status-dot ${cf.dotClass}"></span>
                  <span>${escapeHtml(cf.label)}</span>
                </div>
                <div class="color-picker-row">
                  <input class="color-native" type="color" data-color-key="${cf.key}" value="${escapeHtml(cols[cf.key])}" />
                  <input class="input color-hex" type="text" maxlength="7" data-color-hex="${cf.key}" value="${escapeHtml(cols[cf.key])}" />
                </div>
              </div>
            `
            )
            .join("")}
        </div>
      </div>
    </div>

    <div class="card settings-group">
      <div class="card-title">${escapeHtml(t("settingsThresholdsTitle"))}</div>
      <div class="threshold-grid">
        <label class="field-label">
          <span><span class="status-dot dot-drifting" style="margin-right:5px;"></span>${escapeHtml(t("lblWarn"))}</span>
          <input class="input" id="inp-warn" type="number" step="10000" min="10000" value="${s.warnTokens}" />
        </label>
        <label class="field-label">
          <span><span class="status-dot dot-fatigued" style="margin-right:5px;"></span>${escapeHtml(t("lblOrange"))}</span>
          <input class="input" id="inp-orange" type="number" step="10000" min="30000" value="${s.orangeTokens}" />
        </label>
        <label class="field-label">
          <span><span class="status-dot dot-rot" style="margin-right:5px;"></span>${escapeHtml(t("lblRed"))}</span>
          <input class="input" id="inp-red" type="number" step="10000" min="60000" value="${s.redTokens}" />
        </label>
      </div>
      <div class="action-bar">
        <button class="btn btn-primary" data-action="save-thresholds">${escapeHtml(t("btnSaveThresholds"))}</button>
        <button class="btn" data-action="reset-defaults">${escapeHtml(t("btnResetDefaults"))}</button>
      </div>
    </div>

    <div class="card settings-group">
      <div class="card-title">${escapeHtml(t("settingsTourTitle"))}</div>
      <div class="card-subtitle">${escapeHtml(t("settingsTourDesc"))}</div>
      <div>
        <button type="button" class="btn" data-action="replay-tour">${ICONS.compass}<span>${escapeHtml(t("btnReplayTour"))}</span></button>
      </div>
    </div>
  `;
}

function positionSpotlightOverlay() {
  const existing = document.getElementById("cd-spotlight-root");
  if (existing) existing.remove();
  if (!state.tourActive) return;

  const t = createTranslator(state.locale);
  const steps = [
    { selector: '[data-tour="step-1"]', title: t("tour1Title"), body: t("tour1Body") },
    { selector: '[data-tour="step-2"]', title: t("tour2Title"), body: t("tour2Body") },
    { selector: '[data-tour="step-3"]', title: t("tour3Title"), body: t("tour3Body") },
  ];
  const step = steps[state.tourStep] || steps[0];
  const target = document.querySelector(step.selector);

  const wrapper = document.createElement("div");
  wrapper.id = "cd-spotlight-root";
  wrapper.className = "spotlight-backdrop";

  let rect = { top: 80, left: 20, width: window.innerWidth - 40, height: 140 };
  if (target) {
    target.scrollIntoView({ behavior: "instant", block: "nearest" });
    const r = target.getBoundingClientRect();
    const pad = 6;
    rect = {
      top: Math.max(4, r.top - pad),
      left: Math.max(4, r.left - pad),
      width: Math.min(window.innerWidth - 8, r.width + pad * 2),
      height: Math.min(window.innerHeight - 16, r.height + pad * 2),
    };
  }

  const cutout = document.createElement("div");
  cutout.className = "spotlight-cutout";
  cutout.style.top = `${rect.top}px`;
  cutout.style.left = `${rect.left}px`;
  cutout.style.width = `${rect.width}px`;
  cutout.style.height = `${rect.height}px`;
  wrapper.appendChild(cutout);

  const card = document.createElement("div");
  card.className = "spotlight-card";
  const isLast = state.tourStep === steps.length - 1;
  card.innerHTML = `
    <div class="spotlight-step-tag">${escapeHtml(t("tourStepTag", { cur: state.tourStep + 1, total: steps.length }))}</div>
    <h3 class="spotlight-title">${escapeHtml(step.title)}</h3>
    <p class="spotlight-body">${escapeHtml(step.body)}</p>
    <div class="spotlight-footer">
      <div class="spotlight-left">
        <div class="spotlight-dots">
          ${steps.map((_, i) => `<span class="spotlight-dot ${i === state.tourStep ? "active" : ""}"></span>`).join("")}
        </div>
        <button class="btn btn-ghost btn-sm" data-tour-action="skip">${escapeHtml(t("tourSkip"))}</button>
      </div>
      <div class="spotlight-actions">
        ${state.tourStep > 0 ? `<button class="btn btn-sm" data-tour-action="prev">${escapeHtml(t("tourPrev"))}</button>` : ""}
        <button class="btn btn-primary btn-sm" data-tour-action="${isLast ? "finish" : "next"}">${escapeHtml(isLast ? t("tourFinish") : t("tourNext"))}</button>
      </div>
    </div>
  `;
  wrapper.appendChild(card);
  document.body.appendChild(wrapper);

  // Position card intelligently below or above cutout without overflowing viewport
  const cardRect = card.getBoundingClientRect();
  const spaceBelow = window.innerHeight - (rect.top + rect.height);
  let cardTop =
    spaceBelow >= cardRect.height + 18
      ? rect.top + rect.height + 12
      : Math.max(12, rect.top - cardRect.height - 12);
  if (cardTop + cardRect.height > window.innerHeight - 10) {
    cardTop = Math.max(12, window.innerHeight - cardRect.height - 12);
  }
  let cardLeft = Math.max(
    12,
    Math.min(window.innerWidth - cardRect.width - 12, rect.left + rect.width / 2 - cardRect.width / 2)
  );
  card.style.top = `${cardTop}px`;
  card.style.left = `${cardLeft}px`;

  wrapper.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-tour-action]");
    if (!btn) return;
    const act = btn.getAttribute("data-tour-action");
    if (act === "next") {
      state.tourStep = Math.min(steps.length - 1, state.tourStep + 1);
      positionSpotlightOverlay();
    } else if (act === "prev") {
      state.tourStep = Math.max(0, state.tourStep - 1);
      positionSpotlightOverlay();
    } else if (act === "finish" || act === "skip") {
      state.tourActive = false;
      wrapper.remove();
      await updateSettings({ onboardingCompleted: true }, true);
      showToast(t("toastTourDone"));
    }
  });
}

function render() {
  const t = createTranslator(state.locale);
  if (state.loading) {
    rootEl.innerHTML = `<div class="loading-state">Loading Context Dock...</div>`;
    return;
  }

  let bodyHtml = "";
  if (state.error) {
    bodyHtml = `<div class="card">${escapeHtml(t("errorPrefix"))}${escapeHtml(state.error)}</div>`;
  } else if (state.tab === "settings") {
    bodyHtml = renderSettingsTab(t);
  } else {
    bodyHtml = renderHealthTab(t);
  }

  rootEl.innerHTML = `
    <div class="sticky-chrome">
      <header class="topbar">
        <div class="brand">
          <span class="brand-icon">${LOGO_SVG}</span>
          <span>${escapeHtml(t("appName"))}</span>
        </div>
        <div class="topbar-actions">
          <button type="button" class="icon-btn" data-action="refresh" title="${escapeHtml(t("refresh"))}" aria-label="${escapeHtml(t("refresh"))}">${ICONS.refresh}</button>
          <button type="button" class="icon-btn ${state.tab === "settings" ? "active" : ""}" data-action="toggle-settings" data-tour="step-3" title="${escapeHtml(t("tabSettings"))}" aria-label="${escapeHtml(t("tabSettings"))}">${ICONS.gear}</button>
        </div>
      </header>
      ${state.tab === "health" && !state.error ? renderContextBar(t) : ""}
    </div>
    <main class="content">
      ${bodyHtml}
    </main>
  `;

  renderToastOnly();
  requestAnimationFrame(positionSpotlightOverlay);
}

// Event delegation
rootEl.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const action = el.getAttribute("data-action");
  const t = createTranslator(state.locale);

  if (action === "toggle-settings") {
    state.tab = state.tab === "settings" ? "health" : "settings";
    state.showHandoffView = false;
    state.tourActive = false;
    render();
  } else if (action === "set-locale") {
    const nextLocale = el.getAttribute("data-val") || "auto";
    state.settings.locale = nextLocale;
    state.locale = detectLocale(nextLocale);
    await updateSettings({ locale: nextLocale });
  } else if (action === "dismiss-chat-only-banner") {
    state.chatOnlyBannerDismissed = true;
    render();
  } else if (action === "refresh") {
    await refreshState();
    showToast(t("toastRefreshed"));
  } else if (action === "select-turn") {
    const turnsLen = state.analysis?.turns?.length || 0;
    const nextIdx = Number(el.getAttribute("data-idx"));
    if (Number.isFinite(nextIdx) && nextIdx >= 0 && nextIdx < turnsLen) {
      state.selectedTurnIndex = nextIdx;
      state.turnPromptExpanded = false;
      render();
    }
  } else if (action === "toggle-turn-details") {
    state.turnDetailsExpanded = !state.turnDetailsExpanded;
    render();
  } else if (action === "toggle-turn-prompt") {
    state.turnPromptExpanded = !state.turnPromptExpanded;
    render();
  } else if (action === "toggle-culprit") {
    const idx = Number(el.getAttribute("data-idx"));
    state.expandedCulpritIndex = state.expandedCulpritIndex === idx ? -1 : idx;
    render();
  } else if (action === "jump-turn") {
    const turnNum = Number(el.getAttribute("data-turn-index"));
    const turns = Array.isArray(state.analysis?.turns) ? state.analysis.turns : [];
    const foundIdx = turns.findIndex((x) => x.turnIndex === turnNum);
    if (foundIdx >= 0) {
      state.selectedTurnIndex = foundIdx;
      state.turnDetailsExpanded = true;
      state.turnPromptExpanded = false;
      render();
      requestAnimationFrame(() => {
        const selBlock = rootEl.querySelector(".turn-block.selected, .turn-pill-v.selected");
        if (selBlock) {
          try {
            selBlock.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
          } catch {}
        }
        const insp = document.getElementById("cd-turn-inspector");
        if (insp) {
          try {
            insp.scrollIntoView({ behavior: "smooth", block: "center" });
          } catch {}
          insp.classList.add("is-flash");
          setTimeout(() => insp.classList.remove("is-flash"), 900);
        }
      });
    }
  } else if (action === "open-file") {
    const filePath = el.getAttribute("data-path") || "";
    await openFileInHost(app, filePath, showToast, t);
  } else if (action === "copy-text") {
    const text = el.getAttribute("data-text") || "";
    if (text) {
      await copyToClipboard(text);
      showToast(t("toastCopied"));
    }
  } else if (action === "set-orient") {
    const orient = el.getAttribute("data-orient");
    await updateSettings({ minimapOrientation: orient }, true);
  } else if (action === "open-handoff") {
    state.showHandoffView = true;
    state.tourActive = false;
    render();
  } else if (action === "close-handoff") {
    state.showHandoffView = false;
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
  } else if (action === "follow-active") {
    state.pinnedByUser = false;
    state.selectedTurnIndex = -1;
    state.showHandoffView = false;
    await refreshState("");
    showToast(t("toastRefreshed"));
  } else if (action === "set-display-mode") {
    await updateSettings({ displayMode: el.getAttribute("data-val") });
  } else if (action === "set-chat-trigger") {
    await updateSettings({ chatTrigger: el.getAttribute("data-val") });
  } else if (action === "set-bar-style") {
    await updateSettings({ barStyle: el.getAttribute("data-val") });
  } else if (action === "apply-palette") {
    const presetId = el.getAttribute("data-preset");
    const preset = UI_COLOR_PRESETS.find((p) => p.id === presetId);
    if (preset) await updateSettings({ colors: { ...preset.colors } });
  } else if (action === "save-thresholds") {
    const warnTokens = Number(document.getElementById("inp-warn")?.value);
    const orangeTokens = Number(document.getElementById("inp-orange")?.value);
    const redTokens = Number(document.getElementById("inp-red")?.value);
    await updateSettings({ warnTokens, orangeTokens, redTokens });
  } else if (action === "reset-defaults") {
    await updateSettings({
      displayMode: "both",
      chatTrigger: "threshold",
      minimapOrientation: "horizontal",
      barStyle: "rounded",
      colors: { ...DEFAULT_UI_COLORS },
      warnTokens: 120000,
      orangeTokens: 250000,
      redTokens: 400000,
    });
  } else if (action === "replay-tour") {
    state.tab = "health";
    state.showHandoffView = false;
    state.tourActive = true;
    state.tourStep = 0;
    render();
  }
});

rootEl.addEventListener("change", async (e) => {
  const selAction = e.target.getAttribute?.("data-action-select");
  if (selAction === "switch-project") {
    const projKey = e.target.value;
    if (projKey) {
      const t = createTranslator(state.locale);
      const { byKey } = buildProjectGroups(t);
      const grp = byKey.get(projKey);
      state.selectedProjectKey = projKey;
      state.showHandoffView = false;
      if (grp && grp.sessions.length > 0) {
        const nextSess = grp.sessions.find((s) => s.isActive) || grp.sessions[0];
        if (nextSess.conversationId !== state.selectedConversationId) {
          state.selectedConversationId = nextSess.conversationId;
          state.pinnedByUser = Boolean(
            state.activeConversationId && nextSess.conversationId !== state.activeConversationId
          );
          state.selectedTurnIndex = -1;
          await refreshState(nextSess.conversationId);
        } else {
          render();
        }
      } else {
        render();
      }
    }
    return;
  }
  if (selAction === "switch-session") {
    const cid = e.target.value;
    if (cid && cid !== state.selectedConversationId) {
      state.selectedConversationId = cid;
      state.pinnedByUser = Boolean(state.activeConversationId && cid !== state.activeConversationId);
      state.selectedTurnIndex = -1;
      state.showHandoffView = false;
      await refreshState(cid);
    }
    return;
  }
  const opt = e.target.getAttribute?.("data-handoff-opt");
  if (opt) {
    state.handoffOpts[opt] = Boolean(e.target.checked);
    await rebuildHandoff();
    return;
  }
  const colorKey = e.target.getAttribute?.("data-color-key");
  if (colorKey && /^#[0-9a-fA-F]{6}$/.test(e.target.value)) {
    await updateSettings({ colors: { [colorKey]: e.target.value.toLowerCase() } });
    return;
  }
  const hexKey = e.target.getAttribute?.("data-color-hex");
  if (hexKey) {
    const val = e.target.value.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(val)) {
      await updateSettings({ colors: { [hexKey]: val.toLowerCase() } });
    } else {
      render();
    }
  }
});

rootEl.addEventListener("input", (e) => {
  if (e.target.id === "handoff-prompt-box") {
    state.handoffPromptEdited = e.target.value;
  } else if (e.target.id === "handoff-custom-note") {
    state.handoffOpts.customNote = e.target.value;
    clearTimeout(window.__cdNoteDebounce);
    window.__cdNoteDebounce = setTimeout(rebuildHandoff, 350);
  } else if (e.target.hasAttribute?.("data-color-key")) {
    const key = e.target.getAttribute("data-color-key");
    const val = e.target.value.toLowerCase();
    state.settings.colors = { ...state.settings.colors, [key]: val };
    applyCustomAppearance(state.settings);
    const hexInput = rootEl.querySelector(`[data-color-hex="${key}"]`);
    if (hexInput) hexInput.value = val;
  } else if (e.target.hasAttribute?.("data-color-hex")) {
    const key = e.target.getAttribute("data-color-hex");
    const val = e.target.value.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(val)) {
      const lower = val.toLowerCase();
      state.settings.colors = { ...state.settings.colors, [key]: lower };
      applyCustomAppearance(state.settings);
      const picker = rootEl.querySelector(`[data-color-key="${key}"]`);
      if (picker) picker.value = lower;
    }
  }
});

window.addEventListener("resize", () => {
  if (state.tourActive) positionSpotlightOverlay();
});

function extractHostContextConversationId(ctx) {
  if (!ctx || typeof ctx !== "object") return "";
  const candidates = [
    ctx["antigravity.google/conversation_id"],
    ctx.conversationId,
    ctx.conversation_id,
    ctx.toolInfo?._meta?.["antigravity.google/conversation_id"],
    ctx.toolInfo?.conversationId,
  ];
  for (const c of candidates) {
    if (typeof c === "string" && c.trim()) return c.trim();
  }
  return "";
}

// Bootstrap
async function init() {
  if (isMockMode) {
    const mock = window.__CONTEXT_DOCK_MOCK__;
    if (mock.theme) document.documentElement.setAttribute("data-theme", mock.theme);
    if (mock.tourStep !== undefined) {
      state.tourActive = true;
      state.tourStep = mock.tourStep;
    }
    applyPayload(mock.payload, false);
    if (mock.tab) {
      state.tab = mock.tab === "settings" ? "settings" : "health";
      if (state.tab !== "health") state.tourActive = false;
      render();
    }
    return;
  }

  app = new App({ name: "Context Dock", version: "1.6.1" });
  app.ontoolresult = (result) => {
    if (result?.structuredContent) {
      applyPayload(result.structuredContent, false);
    }
  };
  app.onhostcontextchanged = (ctx) => {
    const nextHostCid = extractHostContextConversationId(ctx);
    if (nextHostCid && nextHostCid !== state.hostConversationId) {
      state.hostConversationId = nextHostCid;
      state.pinnedByUser = false;
      refreshState("");
    }
    syncHostTheme(ctx);
    applyCustomAppearance(state.settings);
  };

  try {
    await app.connect();
    const initialCtx = app.getHostContext?.();
    const initialHostCid = extractHostContextConversationId(initialCtx);
    if (initialHostCid && !state.hostConversationId) {
      state.hostConversationId = initialHostCid;
    }
    syncHostTheme(initialCtx);
    // Wait briefly for initial ontoolresult; if opened directly without payload, fetch state
    setTimeout(() => {
      if (state.loading) refreshState("");
    }, 250);
  } catch (err) {
    state.loading = false;
    state.error = err?.message || String(err);
    render();
  }
}

init();
