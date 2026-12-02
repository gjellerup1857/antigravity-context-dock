/**
 * Shared UI helpers, bilingual i18n (zh-TW / en), SVG Health Gauge,
 * Horizontal & Vertical Color-Coded Turn Minimap, and Smart Handoff dispatcher.
 */

export const LOGO_SVG = `<svg width="16" height="16" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="cdPulse" x1="8" y1="30" x2="56" y2="30" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#22c55e"/>
      <stop offset="55%" stop-color="#f59e0b"/>
      <stop offset="100%" stop-color="#ef4444"/>
    </linearGradient>
  </defs>
  <path d="M10 30H20L25 18L32 42L38 24L43 30H54" stroke="url(#cdPulse)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="11" y="48" width="9" height="6" rx="3" fill="#22c55e"/>
  <rect x="23" y="48" width="9" height="6" rx="3" fill="#eab308"/>
  <rect x="35" y="48" width="9" height="6" rx="3" fill="#f97316"/>
  <rect x="47" y="48" width="6" height="6" rx="3" fill="#ef4444"/>
</svg>`;

export const I18N = {
  "zh-TW": {
    appName: "Context Dock",
    langToggle: "EN",
    refresh: "重新整理",
    replayTourShort: "教學",
    tabHealth: "對話健康",
    tabSessions: "所有對話",
    tabSettings: "⚙ 設定",
    inlineTabHealth: "健康診斷",
    inlineTabHandoff: "🚀 Smart Handoff",
    bandHealthy: "健康清晰",
    bandDrifting: "開始膨脹",
    bandFatigued: "注意力疲勞",
    bandRot: "建議開新對話",
    adviceHealthy: "上下文精簡且聚焦，AI 注意力與指令遵循度正處最佳狀態。",
    adviceDrifting: "上下文持續累積中，點選下方黃色輪次可檢查是哪一步佔用大量 Token。",
    adviceFatigued: "已出現多輪膨脹或壓縮失真，建議盡快使用 /compact 或準備 Smart Handoff。",
    adviceRot: "上下文水位過高或經歷多次壓縮，強烈建議一鍵 Smart Handoff 開啟滿血新對話！",
    kpiTokens: "當前上下文",
    kpiTurns: "對話輪次",
    kpiCompactions: "自動壓縮",
    kpiCache: "快取命中",
    waterlineLabel: "上下文視窗佔比",
    peakLabel: "峰值",
    penToken: "水位",
    penCompaction: "壓縮",
    penDilution: "輪次",
    penError: "報錯",
    minimapTitle: "彩色輪次健康熱力條 (Turn Minimap)",
    minimapHint: "點選任一輪檢視詳情 · 藍線代表自動壓縮斷層",
    orientHoriz: "橫向",
    orientVert: "直向",
    legendHealthy: "健康",
    legendDrifting: "膨脹",
    legendFatigued: "疲勞",
    legendRot: "過載",
    legendCompaction: "壓縮斷層",
    turnLabel: "第 {n} 輪",
    turnDelta: "本輪增幅",
    turnTotal: "結束水位",
    turnTools: "工具呼叫",
    turnErrors: "錯誤",
    turnCompacted: "含自動壓縮",
    noTurnsYet: "目前尚無對話輪次紀錄，開始提問後會即時出現彩色輪次條。",
    culpritsTitle: "Top 上下文膨脹元凶",
    culpritsEmpty: "目前尚未偵測到單步暴增超過 4k Token 的膨脹步驟。",
    btnHandoff: "🚀 一鍵 Smart Handoff 開新對話",
    btnHandoffShort: "🚀 Smart Handoff",
    btnCopyCompact: "✂️ 複製 /compact",
    btnBackHealth: "← 返回健康儀表",
    handoffTitle: "Smart Handoff — 無痛交接至滿血新對話",
    handoffSaving: "預計省下 ~{saved} tok",
    handoffPromptSize: "交接包約 ~{size} tok",
    optGoal: "核心目標",
    optRecent: "近期指示",
    optFiles: "修改檔案",
    optGit: "Git 變更快照",
    optRef: "原對話備查路徑",
    customNotePlaceholder: "可補充任何要交辦給新對話的特別注意事項（選填）...",
    btnLaunchNew: "🚀 一鍵開啟 🟢 滿血新對話",
    btnCopyHandoff: "📋 複製交接 Prompt",
    chatOnlyBanner: "目前已設為「僅對話內顯示」，你仍可隨時在此調整設定或一鍵恢復雙開。",
    btnRestoreBoth: "恢復雙開預設",
    sessionsTitle: "本機對話健康總覽",
    sessionsSub: "點選任一場對話立即切換檢視健康熱力條與 Smart Handoff",
    sessionsEmpty: "尚未在本機找到 Antigravity 對話紀錄。",
    activeBadge: "目前對話",
    settingsDisplayTitle: "1. 顯示位置設定（預設：雙開）",
    settingsDisplaySub: "可隨時在右側欄「⚙ 設定」或左側欄「Plugins → Context Dock」切換",
    modeBothTitle: "雙開（預設）",
    modeBothDesc: "對話流 0-Token 健康條 ＋ 右側邊欄完整儀表板同時啟用",
    modeChatTitle: "僅對話內顯示",
    modeChatDesc: "只在對話流中顯示 0-Token 健康條，搭配 /context 與 /handoff",
    modeSidebarTitle: "僅右側邊欄",
    modeSidebarDesc: "關閉對話流自動提示，完全安靜，只在側邊欄檢視儀表板",
    settingsTriggerTitle: "2. 對話流 0-Token 健康條提醒時機",
    settingsTriggerSub: "採官方 metadata.user_markdown 注入，0 模型 Token 消耗、絕不每步洗版",
    trigThresholdTitle: "跨燈號門檻 / 壓縮時（預設）",
    trigThresholdDesc: "進入膨脹 / 疲勞 / 過載或系統剛執行自動壓縮時顯示 1 次",
    trigEveryTitle: "每輪對話完成時",
    trigEveryDesc: "每個新使用者輪次結束時更新 1 條精簡彩色健康條",
    trigCriticalTitle: "僅過載或壓縮時",
    trigCriticalDesc: "高度安靜，只在嚴重過載或自動壓縮時緊急提醒",
    trigOffTitle: "關閉自動提醒",
    trigOffDesc: "不自動注入，僅在你手動輸入 /context 時顯示互動卡片",
    settingsAppearanceTitle: "3. 進度條樣式與自訂顏色（即時同步）",
    settingsAppearanceSub: "預設圓角矩形 · 顏色與形狀會即時套用至儀表板、輪次條、內聯卡片與對話提醒",
    previewLabel: "即時預覽（進度條 ＋ 輪次熱力條）",
    shapeLabel: "進度條與色塊形狀",
    shapeRounded: "圓角矩形",
    shapePill: "圓弧膠囊",
    shapeSquare: "俐落方塊",
    shapeDot: "圓點",
    presetsLabel: "一鍵套用色盤",
    colorsLabel: "指定各狀態顏色（支援點選調色盤或輸入 #Hex 色碼）",
    colHealthy: "健康",
    colDrifting: "膨脹",
    colFatigued: "疲勞",
    colRot: "過載",
    colCompaction: "壓縮線",
    settingsThresholdsTitle: "4. 自訂燈號門檻（Token 數）",
    lblWarn: "膨脹門檻 (Drifting)",
    lblOrange: "疲勞門檻 (Fatigued)",
    lblRed: "過載門檻 (Context Rot)",
    btnSaveThresholds: "儲存門檻設定",
    btnResetDefaults: "重設全部預設值",
    settingsTourTitle: "5. 互動新手教學（局部變暗聚光燈）",
    settingsTourDesc: "隨時重新播放 3 步聚光燈導覽，快速複習儀表板、Smart Handoff 與設定位置。",
    btnReplayTour: "✨ 重新播放 3 步新手教學",
    tourStepTag: "新手導覽 · 第 {cur} / {total} 步",
    tour1Title: "一眼掌握 AI 注意力與每輪健康色塊",
    tour1Body: "這裡會即時讀取真實對話紀錄，算出 0–100 健康分與綠→黃→橘→紅彩色輪次條。藍色斷層代表系統自動壓縮；點選任何一格都能查出是哪支工具讓上下文暴增！",
    tour2Title: "紅燈別硬撐，1 鍵 Smart Handoff 開新對話",
    tour2Body: "當對話進入橘／紅燈或多次壓縮時，點此按鈕會自動提煉目標、修改檔與 Git 變更，1 鍵在同專案開啟全新 🟢 滿血對話，立省數十萬 Token！",
    tour3Title: "自由切換「雙開 / 僅對話 / 僅側邊欄」",
    tour3Body: "初始已為你開啟「對話流 0-Token 健康條 ＋ 右側邊欄」。隨時點擊右上角「⚙ 設定」，或前往左側欄「Plugins → Context Dock」，就能調整顯示位置、提醒時機與 Token 門檻！",
    tourPrev: "上一步",
    tourNext: "下一步",
    tourFinish: "開始使用",
    tourSkip: "略過教學",
    toastSaved: "設定已儲存並立即同步至 Hook！",
    toastCopied: "已複製到剪貼簿！",
    toastLaunchedNew: "🚀 已送出 Smart Handoff 並開啟全新 🟢 滿血對話！",
    toastFallbackCopy: "此視圖不支援直開新對話，已為你複製交接 Prompt — 請點左上角「+ New Conversation」貼上即可！",
    toastRefreshed: "已更新最新對話健康資料",
    toastTourDone: "歡迎使用 Context Dock！隨時可在「⚙ 設定」重播教學。",
    errorPrefix: "發生錯誤：",
  },
  en: {
    appName: "Context Dock",
    langToggle: "繁中",
    refresh: "Refresh",
    replayTourShort: "Guide",
    tabHealth: "Health",
    tabSessions: "All Chats",
    tabSettings: "⚙ Settings",
    inlineTabHealth: "Health",
    inlineTabHandoff: "🚀 Smart Handoff",
    bandHealthy: "Healthy",
    bandDrifting: "Drifting",
    bandFatigued: "Fatigued",
    bandRot: "Context Rot",
    adviceHealthy: "Context is crisp and focused. AI attention and instruction adherence are optimal.",
    adviceDrifting: "Context is growing. Click any yellow turn block below to inspect what consumed tokens.",
    adviceFatigued: "Noticeable bloat or compaction loss. Consider /compact or preparing a Smart Handoff soon.",
    adviceRot: "High drift risk from heavy context or repeated compactions. Launch a fresh chat via Smart Handoff!",
    kpiTokens: "Context Tokens",
    kpiTurns: "User Turns",
    kpiCompactions: "Compactions",
    kpiCache: "Cache Hit",
    waterlineLabel: "Context Window Usage",
    peakLabel: "Peak",
    penToken: "Waterline",
    penCompaction: "Compactions",
    penDilution: "Turns",
    penError: "Errors",
    minimapTitle: "Color-Coded Turn Minimap",
    minimapHint: "Click any turn to inspect · Blue dividers mark auto-compactions",
    orientHoriz: "Horizontal",
    orientVert: "Vertical",
    legendHealthy: "Healthy",
    legendDrifting: "Drifting",
    legendFatigued: "Fatigued",
    legendRot: "Overloaded",
    legendCompaction: "Compaction",
    turnLabel: "Turn #{n}",
    turnDelta: "Turn Delta",
    turnTotal: "End Tokens",
    turnTools: "Tool Calls",
    turnErrors: "Errors",
    turnCompacted: "Compacted",
    noTurnsYet: "No turns recorded yet. Color-coded turn blocks appear as soon as you send prompts.",
    culpritsTitle: "Top Context Bloat Culprits",
    culpritsEmpty: "No single-step spikes above 4k tokens detected so far.",
    btnHandoff: "🚀 One-Click Smart Handoff (New Chat)",
    btnHandoffShort: "🚀 Smart Handoff",
    btnCopyCompact: "✂️ Copy /compact",
    btnBackHealth: "← Back to Health",
    handoffTitle: "Smart Handoff — Continue in a Fresh Chat",
    handoffSaving: "Saves ~{saved} tok",
    handoffPromptSize: "Draft ~{size} tok",
    optGoal: "Primary Goal",
    optRecent: "Recent Directives",
    optFiles: "Modified Files",
    optGit: "Git Snapshot",
    optRef: "Prior Transcript Ref",
    customNotePlaceholder: "Optional extra instructions for the fresh conversation...",
    btnLaunchNew: "🚀 Launch Fresh 🟢 Conversation",
    btnCopyHandoff: "📋 Copy Handoff Prompt",
    chatOnlyBanner: "Display mode is set to Chat Only. You can adjust settings or restore Dual Mode anytime.",
    btnRestoreBoth: "Restore Dual Mode",
    sessionsTitle: "Local Conversations Health Overview",
    sessionsSub: "Select any conversation to inspect its Turn Minimap or prepare a Smart Handoff",
    sessionsEmpty: "No local Antigravity conversation transcripts found yet.",
    activeBadge: "Active",
    settingsDisplayTitle: "1. Display Surfaces (Default: Both)",
    settingsDisplaySub: "Change anytime here or via left sidebar Plugins → Context Dock",
    modeBothTitle: "Both (Default)",
    modeBothDesc: "0-token chat health bar + full right sidebar dashboard active together",
    modeChatTitle: "Chat Only",
    modeChatDesc: "Show 0-token health bars in chat stream with /context and /handoff cards",
    modeSidebarTitle: "Sidebar Only",
    modeSidebarDesc: "Keep chat stream completely quiet; monitor health in the side panel only",
    settingsTriggerTitle: "2. 0-Token Chat Health Alert Timing",
    settingsTriggerSub: "Rendered via official metadata.user_markdown (0 LLM tokens, anti-spam guarded)",
    trigThresholdTitle: "On Band Crossing / Compaction (Default)",
    trigThresholdDesc: "Notify once when entering Drifting / Fatigued / Rot or after compaction",
    trigEveryTitle: "Every Completed Turn",
    trigEveryDesc: "Append one compact color bar at the end of each new user turn",
    trigCriticalTitle: "Critical & Compaction Only",
    trigCriticalDesc: "Ultra-quiet: alert only on Context Rot or compaction events",
    trigOffTitle: "Off (Manual Only)",
    trigOffDesc: "Never auto-inject; view health on demand with /context",
    settingsAppearanceTitle: "3. Progress Bar Style & Custom Colors",
    settingsAppearanceSub: "Rounded rectangles by default · Syncs live to dashboard, Turn Minimap, inline cards & chat alerts",
    previewLabel: "Live Preview (Progress Bar + Turn Minimap)",
    shapeLabel: "Bar & Block Shape",
    shapeRounded: "Rounded Rect",
    shapePill: "Capsule Pill",
    shapeSquare: "Sharp Square",
    shapeDot: "Circle Dot",
    presetsLabel: "Quick Palettes",
    colorsLabel: "Custom Colors (Pick or type any #RRGGBB hex)",
    colHealthy: "Healthy",
    colDrifting: "Drifting",
    colFatigued: "Fatigued",
    colRot: "Context Rot",
    colCompaction: "Compaction",
    settingsThresholdsTitle: "4. Custom Token Thresholds",
    lblWarn: "Drifting Threshold",
    lblOrange: "Fatigued Threshold",
    lblRed: "Context Rot Threshold",
    btnSaveThresholds: "Save Thresholds",
    btnResetDefaults: "Reset All Defaults",
    settingsTourTitle: "5. Spotlight Onboarding Guide",
    settingsTourDesc: "Replay the 3-step dimmed spotlight tour anytime to review key features and settings.",
    btnReplayTour: "✨ Replay 3-Step Spotlight Guide",
    tourStepTag: "Quick Tour · Step {cur} of {total}",
    tour1Title: "Live Health Score & Color-Coded Turn Minimap",
    tour1Body: "Reads your real transcript to score attention health (0–100) and color every turn green → yellow → orange → red. Blue dividers mark auto-compactions; click any block to find token spikes!",
    tour2Title: "One-Click Smart Handoff When Context Gets Heavy",
    tour2Body: "When your chat hits orange/red or compacts repeatedly, click here to distill goals, touched files, and git changes into a fresh 🟢 conversation — saving hundreds of thousands of tokens.",
    tour3Title: "Customize Chat / Sidebar Display & Alert Timing",
    tour3Body: "Both the 0-token chat health bar and sidebar dashboard are enabled by default. Open ⚙ Settings here or visit Plugins → Context Dock in the left sidebar to switch modes anytime!",
    tourPrev: "Back",
    tourNext: "Next",
    tourFinish: "Get Started",
    tourSkip: "Skip",
    toastSaved: "Settings saved & synced to Hooks immediately!",
    toastCopied: "Copied to clipboard!",
    toastLaunchedNew: "🚀 Smart Handoff sent — fresh 🟢 conversation started!",
    toastFallbackCopy: "New-chat dispatch unavailable in this view. Handoff prompt copied — click + New Conversation and paste!",
    toastRefreshed: "Conversation health refreshed",
    toastTourDone: "You're all set! Replay the guide anytime from ⚙ Settings.",
    errorPrefix: "Error: ",
  },
};

export function detectLocale(settingsLocale = "auto") {
  if (settingsLocale === "zh-TW" || settingsLocale === "en") return settingsLocale;
  try {
    const lang = (navigator.language || "").toLowerCase();
    if (lang.startsWith("zh")) return "zh-TW";
  } catch {}
  return "en";
}

export function createTranslator(locale) {
  const dict = I18N[locale] || I18N.en;
  return (key, vars = {}) => {
    let str = dict[key] ?? I18N.en[key] ?? key;
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
    return str;
  };
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function fmtTok(n) {
  const num = Number(n) || 0;
  if (num >= 1000000) return `${(num / 1000000).toFixed(2)}M`;
  if (num >= 1000) return `${Math.round(num / 1000)}k`;
  return String(Math.round(num));
}

export function bandColorVar(band) {
  switch (band) {
    case "rot":
      return "var(--cd-red)";
    case "fatigued":
      return "var(--cd-orange)";
    case "drifting":
      return "var(--cd-yellow)";
    default:
      return "var(--cd-green)";
  }
}

export function bandLabel(band, t) {
  switch (band) {
    case "rot":
      return t("bandRot");
    case "fatigued":
      return t("bandFatigued");
    case "drifting":
      return t("bandDrifting");
    default:
      return t("bandHealthy");
  }
}

export function bandAdvice(band, t) {
  switch (band) {
    case "rot":
      return t("adviceRot");
    case "fatigued":
      return t("adviceFatigued");
    case "drifting":
      return t("adviceDrifting");
    default:
      return t("adviceHealthy");
  }
}

export function renderGaugeSvg(score, band) {
  const s = Math.max(0, Math.min(100, Number(score) || 0));
  const r = 44;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - s / 100);
  const stroke = bandColorVar(band);
  return `
    <div class="gauge-wrap">
      <svg width="108" height="108" viewBox="0 0 108 108">
        <circle cx="54" cy="54" r="${r}" fill="none" stroke="var(--cd-border)" stroke-width="9" />
        <circle
          cx="54" cy="54" r="${r}" fill="none"
          stroke="${stroke}" stroke-width="9"
          stroke-linecap="round"
          stroke-dasharray="${circ.toFixed(1)}"
          stroke-dashoffset="${offset.toFixed(1)}"
          transform="rotate(-90 54 54)"
        />
      </svg>
      <div class="gauge-center">
        <div class="gauge-score" style="color:${stroke}">${s}</div>
        <div class="gauge-sub">/ 100</div>
      </div>
    </div>
  `;
}

export function renderHealthHero(analysis, t) {
  const a = analysis || {};
  const band = a.band || "healthy";
  const pct = Math.min(
    100,
    Math.round(((a.totalCtxTokens || 0) / Math.max(1, a.contextWindowTokens || 1000000)) * 100)
  );
  const bd = a.breakdown || {};
  return `
    <div class="hero-grid">
      ${renderGaugeSvg(a.score ?? 100, band)}
      <div class="hero-meta">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <span class="band-badge band-${escapeHtml(band)}">
            <span class="status-dot dot-${escapeHtml(band)}"></span>
            ${escapeHtml(bandLabel(band, t))}
          </span>
          ${a.model ? `<span class="chip">${escapeHtml(a.model)}</span>` : ""}
        </div>
        <div class="session-title" title="${escapeHtml(a.title || "")}">${escapeHtml(a.title || "")}</div>
        <div class="advice-text">${escapeHtml(bandAdvice(band, t))}</div>
        <div class="kpi-strip">
          <div class="kpi-box">
            <div class="kpi-val">${fmtTok(a.totalCtxTokens)}</div>
            <div class="kpi-lbl">${escapeHtml(t("kpiTokens"))}</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-val">${a.userTurns || 0}</div>
            <div class="kpi-lbl">${escapeHtml(t("kpiTurns"))}</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-val">${a.compactions || 0}</div>
            <div class="kpi-lbl">${escapeHtml(t("kpiCompactions"))}</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-val">${a.cacheHitRate || 0}%</div>
            <div class="kpi-lbl">${escapeHtml(t("kpiCache"))}</div>
          </div>
        </div>
      </div>
    </div>
    <div class="waterline-wrap">
      <div class="waterline-head">
        <span>${escapeHtml(t("waterlineLabel"))}: <strong>${fmtTok(a.totalCtxTokens)}</strong> / ${fmtTok(a.contextWindowTokens || 1000000)} (${pct}%)</span>
        <span>${escapeHtml(t("peakLabel"))}: ${fmtTok(a.peakCtxTokens)}</span>
      </div>
      <div class="waterline-track">
        <div class="waterline-fill" style="width:${Math.max(2, pct)}%;background:${bandColorVar(band)}"></div>
      </div>
      <div class="breakdown-chips">
        <span class="chip">${escapeHtml(t("penToken"))} -${bd.tokenPenalty || 0}</span>
        <span class="chip">${escapeHtml(t("penCompaction"))} -${bd.compactionPenalty || 0}</span>
        <span class="chip">${escapeHtml(t("penDilution"))} -${bd.dilutionPenalty || 0}</span>
        <span class="chip">${escapeHtml(t("penError"))} -${bd.errorPenalty || 0}</span>
      </div>
    </div>
  `;
}

export function renderTurnMinimap({ analysis, selectedTurnIndex, orientation, t }) {
  const turns = Array.isArray(analysis?.turns) ? analysis.turns : [];
  const orient = orientation === "vertical" ? "vertical" : "horizontal";

  const headerHtml = `
    <div class="card-header">
      <div>
        <div class="card-title">${escapeHtml(t("minimapTitle"))}</div>
        <div class="card-subtitle">${escapeHtml(t("minimapHint"))}</div>
      </div>
      <div style="display:flex;gap:4px;">
        <button class="btn btn-sm ${orient === "horizontal" ? "btn-primary" : ""}" data-action="set-orient" data-orient="horizontal">${escapeHtml(t("orientHoriz"))}</button>
        <button class="btn btn-sm ${orient === "vertical" ? "btn-primary" : ""}" data-action="set-orient" data-orient="vertical">${escapeHtml(t("orientVert"))}</button>
      </div>
    </div>
    <div class="minimap-legend">
      <span class="legend-item"><span class="status-dot dot-healthy"></span>${escapeHtml(t("legendHealthy"))}</span>
      <span class="legend-item"><span class="status-dot dot-drifting"></span>${escapeHtml(t("legendDrifting"))}</span>
      <span class="legend-item"><span class="status-dot dot-fatigued"></span>${escapeHtml(t("legendFatigued"))}</span>
      <span class="legend-item"><span class="status-dot dot-rot"></span>${escapeHtml(t("legendRot"))}</span>
      <span class="legend-item"><span class="legend-line"></span>${escapeHtml(t("legendCompaction"))}</span>
    </div>
  `;

  if (turns.length === 0) {
    return `${headerHtml}<div class="card-subtitle" style="padding:8px 0;">${escapeHtml(t("noTurnsYet"))}</div>`;
  }

  const activeIdx =
    selectedTurnIndex >= 0 && selectedTurnIndex < turns.length
      ? selectedTurnIndex
      : turns.length - 1;
  const activeTurn = turns[activeIdx];

  const inspectorHtml = activeTurn
    ? `
      <div class="turn-inspector">
        <div class="turn-inspector-top">
          <span>${escapeHtml(t("turnLabel", { n: activeTurn.turnIndex }))} · ${activeTurn.scoreAtTurn ?? "--"}/100</span>
          <span class="band-badge band-${escapeHtml(activeTurn.band || "healthy")}">${escapeHtml(bandLabel(activeTurn.band || "healthy", t))}</span>
        </div>
        <div class="turn-preview">${escapeHtml(activeTurn.preview || "")}</div>
        <div class="turn-meta-row">
          <span>${escapeHtml(t("turnTotal"))}: ${fmtTok(activeTurn.endTokens)}</span>
          <span>${escapeHtml(t("turnDelta"))}: +${fmtTok(activeTurn.deltaTokens)}</span>
          <span>${escapeHtml(t("turnTools"))}: ${activeTurn.toolCallsCount || 0}</span>
          ${activeTurn.errorCount ? `<span>${escapeHtml(t("turnErrors"))}: ${activeTurn.errorCount}</span>` : ""}
          ${activeTurn.topTool ? `<span>Top: ${escapeHtml(activeTurn.topTool)}</span>` : ""}
          ${activeTurn.hadCompactionBefore || activeTurn.hadCompactionDuring ? `<span style="color:var(--cd-compaction)">┃ ${escapeHtml(t("turnCompacted"))}</span>` : ""}
        </div>
      </div>
    `
    : "";

  if (orient === "vertical") {
    const railItems = turns
      .map((turn, idx) => {
        const before = turn.hadCompactionBefore ? `<div class="compaction-divider-h" title="${escapeHtml(t("legendCompaction"))}"></div>` : "";
        const during = turn.hadCompactionDuring ? `<div class="compaction-divider-h" title="${escapeHtml(t("legendCompaction"))}"></div>` : "";
        return `${before}<button class="turn-pill-v ${idx === activeIdx ? "selected" : ""}" style="background:${bandColorVar(turn.band)}" data-action="select-turn" data-idx="${idx}" title="Turn #${turn.turnIndex} · ${fmtTok(turn.endTokens)} tok"></button>${during}`;
      })
      .join("");
    return `${headerHtml}<div class="minimap-vert-layout"><div class="minimap-vert-rail">${railItems}</div>${inspectorHtml}</div>`;
  }

  const horizItems = turns
    .map((turn, idx) => {
      const before = turn.hadCompactionBefore ? `<div class="compaction-divider-v" title="${escapeHtml(t("legendCompaction"))}"></div>` : "";
      const during = turn.hadCompactionDuring ? `<div class="compaction-divider-v" title="${escapeHtml(t("legendCompaction"))}"></div>` : "";
      return `${before}<button class="turn-block ${idx === activeIdx ? "selected" : ""}" style="background:${bandColorVar(turn.band)}" data-action="select-turn" data-idx="${idx}" title="Turn #${turn.turnIndex} · ${fmtTok(turn.endTokens)} tok"></button>${during}`;
    })
    .join("");

  return `${headerHtml}<div class="minimap-horiz">${horizItems}</div>${inspectorHtml}`;
}

export function renderCulpritsList(analysis, t, maxItems = 5) {
  const list = Array.isArray(analysis?.topCulprits)
    ? analysis.topCulprits.slice(0, maxItems)
    : [];
  if (list.length === 0) {
    return `<div class="card-subtitle">${escapeHtml(t("culpritsEmpty"))}</div>`;
  }
  return `
    <div class="culprit-list">
      ${list
        .map(
          (c) => `
          <div class="culprit-row">
            <div class="culprit-main">
              <div class="culprit-tool">Turn #${c.turnIndex} · ${escapeHtml(c.toolName || "step")}</div>
              ${c.targetHint ? `<div class="culprit-hint" title="${escapeHtml(c.targetHint)}">${escapeHtml(c.targetHint)}</div>` : ""}
            </div>
            <span class="culprit-delta">+${fmtTok(c.deltaTokens)}</span>
          </div>
        `
        )
        .join("")}
    </div>
  `;
}

export async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    return true;
  } catch {
    return false;
  }
}

export async function dispatchSmartHandoff(app, promptText, showToast, t) {
  const text = String(promptText || "").trim();
  if (!text) return;
  try {
    const caps = app?.getHostCapabilities?.();
    if (app && caps?.message) {
      await app.sendMessage({
        role: "user",
        content: [{ type: "text", text }],
        _meta: {
          "com.google.antigravity/message": {
            target: "new",
          },
        },
      });
      showToast(t("toastLaunchedNew"));
      return;
    }
  } catch {
    // Graceful fallback below
  }
  await copyToClipboard(text);
  showToast(t("toastFallbackCopy"));
}

export const DEFAULT_UI_COLORS = {
  healthy: "#34d399",
  drifting: "#fbbf24",
  fatigued: "#fb923c",
  rot: "#f87171",
  compaction: "#60a5fa",
};

export const UI_COLOR_PRESETS = [
  {
    id: "pastel",
    label: "Soft Pastel (Default)",
    labelZh: "柔和莫蘭迪（預設）",
    colors: { healthy: "#34d399", drifting: "#fbbf24", fatigued: "#fb923c", rot: "#f87171", compaction: "#60a5fa" },
  },
  {
    id: "classic",
    label: "Classic",
    labelZh: "經典四色",
    colors: { healthy: "#16a34a", drifting: "#eab308", fatigued: "#f97316", rot: "#ef4444", compaction: "#0284c7" },
  },
  {
    id: "ocean",
    label: "Ocean Coral",
    labelZh: "海洋珊瑚",
    colors: { healthy: "#06b6d4", drifting: "#6366f1", fatigued: "#ec4899", rot: "#e11d48", compaction: "#38bdf8" },
  },
  {
    id: "colorblind",
    label: "Colorblind Safe",
    labelZh: "色覺友善",
    colors: { healthy: "#009e73", drifting: "#e69f00", fatigued: "#d55e00", rot: "#cc79a7", compaction: "#0072b2" },
  },
];

function parseHexRgb(hex, fallback) {
  const s = typeof hex === "string" ? hex.trim() : "";
  const valid = /^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback;
  return [
    parseInt(valid.slice(1, 3), 16),
    parseInt(valid.slice(3, 5), 16),
    parseInt(valid.slice(5, 7), 16),
    valid.toLowerCase(),
  ];
}

function adjustReadableFg(r, g, b, isDark) {
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (isDark) {
    if (lum < 0.55) {
      const f = 0.45;
      return `rgb(${Math.round(r + (255 - r) * f)}, ${Math.round(g + (255 - g) * f)}, ${Math.round(b + (255 - b) * f)})`;
    }
    return `rgb(${r}, ${g}, ${b})`;
  }
  if (lum > 0.52) {
    const f = 0.64;
    return `rgb(${Math.round(r * f)}, ${Math.round(g * f)}, ${Math.round(b * f)})`;
  }
  return `rgb(${r}, ${g}, ${b})`;
}

export function applyCustomAppearance(settings = {}) {
  const barStyle = ["rounded", "pill", "square", "dot"].includes(settings?.barStyle)
    ? settings.barStyle
    : "rounded";
  document.documentElement.setAttribute("data-bar-style", barStyle);

  const colors = { ...DEFAULT_UI_COLORS, ...(settings?.colors || {}) };
  const themeAttr = document.documentElement.getAttribute("data-theme");
  const isDark =
    themeAttr === "dark" ||
    (themeAttr !== "light" &&
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-color-scheme: dark)")?.matches);
  const bgAlpha = isDark ? 0.22 : 0.14;

  const map = [
    ["healthy", "green"],
    ["drifting", "yellow"],
    ["fatigued", "orange"],
    ["rot", "red"],
    ["compaction", "compaction"],
  ];
  const style = document.documentElement.style;
  for (const [key, cssKey] of map) {
    const [r, g, b, hex] = parseHexRgb(colors[key], DEFAULT_UI_COLORS[key]);
    style.setProperty(`--cd-${cssKey}`, hex);
    style.setProperty(`--cd-${cssKey}-bg`, `rgba(${r}, ${g}, ${b}, ${bgAlpha})`);
    if (cssKey !== "compaction") {
      style.setProperty(`--cd-${cssKey}-fg`, adjustReadableFg(r, g, b, isDark));
    }
  }
}

export function syncHostTheme(ctx) {
  if (!ctx) return;
  if (ctx.theme === "dark" || ctx.theme === "light") {
    document.documentElement.setAttribute("data-theme", ctx.theme);
  }
  const vars = ctx.styles?.variables;
  if (vars && typeof vars === "object") {
    const root = document.documentElement.style;
    for (const [k, v] of Object.entries(vars)) {
      if (typeof k === "string" && k.startsWith("--") && typeof v === "string") {
        root.setProperty(k, v);
      }
    }
  }
}
