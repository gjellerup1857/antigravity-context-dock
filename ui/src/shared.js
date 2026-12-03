/**
 * Shared UI helpers, zero-emoji bilingual i18n (zh-TW / en), Lucide-style 1.5px SVG icons,
 * SVG Health Gauge, Horizontal & Vertical Turn Minimap, and Smart Handoff dispatcher.
 */

export const LOGO_SVG = `<svg width="16" height="16" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <linearGradient id="cdPulse" x1="8" y1="30" x2="56" y2="30" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#34d399"/>
      <stop offset="55%" stop-color="#fbbf24"/>
      <stop offset="100%" stop-color="#f87171"/>
    </linearGradient>
  </defs>
  <path d="M10 30H20L25 18L32 42L38 24L43 30H54" stroke="url(#cdPulse)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="11" y="48" width="9" height="6" rx="3" fill="#34d399"/>
  <rect x="23" y="48" width="9" height="6" rx="3" fill="#fbbf24"/>
  <rect x="35" y="48" width="9" height="6" rx="3" fill="#fb923c"/>
  <rect x="47" y="48" width="6" height="6" rx="3" fill="#f87171"/>
</svg>`;

const svgWrap = (inner, size = 15) =>
  `<svg class="ui-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

export const ICONS = Object.freeze({
  pulse: svgWrap('<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>', 15),
  layers: svgWrap('<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>', 15),
  handoff: svgWrap('<path d="M7 17L17 7"/><path d="M8 7h9v9"/>', 15),
  compact: svgWrap('<path d="M4 14h6v6"/><path d="M20 10h-6V4"/><path d="M14 10l7-7"/><path d="M3 21l7-7"/>', 14),
  spike: svgWrap('<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>', 14),
  copy: svgWrap('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>', 14),
  refresh: svgWrap('<path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/>', 16),
  gear: svgWrap('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>', 16),
  close: svgWrap('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>', 16),
  info: svgWrap('<circle cx="12" cy="12" r="9.5"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8.2" x2="12.01" y2="8.2"/>', 16),
  sliders: svgWrap('<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="2" y1="14" x2="6" y2="14"/><line x1="10" y1="8" x2="14" y2="8"/><line x1="18" y1="16" x2="22" y2="16"/>', 14),
  compass: svgWrap('<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>', 15),
  globe: svgWrap('<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>', 15),
  arrowLeft: svgWrap('<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>', 14),
  chevronLeft: svgWrap('<polyline points="15 18 9 12 15 6"/>', 16),
  chevronRight: svgWrap('<polyline points="9 18 15 12 9 6"/>', 16),
  chevronDown: svgWrap('<polyline points="6 9 12 15 18 9"/>', 14),
  chevronUp: svgWrap('<polyline points="18 15 12 9 6 15"/>', 14),
  folder: svgWrap('<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>', 14),
  openFile: svgWrap('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><polyline points="9 15 12 12 15 15"/>', 14),
  target: svgWrap('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/>', 14),
  pin: svgWrap('<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>', 13),
});

export const I18N = {
  "zh-TW": {
    appName: "Context Dock",
    langToggle: "EN",
    refresh: "重新整理",
    replayTourShort: "導覽",
    tabHealth: "對話健康",
    tabSessions: "所有對話",
    tabSettings: "設定",
    bandHealthy: "健康清晰",
    bandDrifting: "開始膨脹",
    bandFatigued: "注意力疲勞",
    bandRot: "建議開新對話",
    adviceHealthy: "上下文精簡聚焦，模型指令遵循度處於最佳狀態。",
    adviceDrifting: "上下文持續累積中，可點選輪次條檢查占用來源。",
    adviceFatigued: "已出現顯著膨脹或壓縮失真，建議執行 /compact 或準備交接。",
    adviceRot: "上下文水位過高或經歷多次壓縮，建議透過 Smart Handoff 開啟新對話。",
    kpiTokens: "當前上下文",
    kpiTurns: "對話輪次",
    kpiCompactions: "自動壓縮",
    kpiCache: "快取命中",
    tipKpiTokens: "目前模型單輪實際讀入的總 Token 數（輸入＋快取）。越高越容易稀釋模型注意力並增加成本。",
    tipKpiTurns: "本場對話累計的使用者提問輪數。輪次越長，早期設定與約束越容易被後續內容沖淡。",
    tipKpiCompactions: "對話觸及視窗上限時自動壓縮摘要的次數。經歷多次壓縮後，細節遺失與跑題風險會顯著升高。",
    tipKpiCache: "本次推論重複利用 Prompt Cache 的比例。數值越高代表回應速度越快且 Token 成本越省。",
    dismissNotice: "關閉此提示",
    settingsLangTitle: "介面語言",
    settingsLangSub: "可跟隨系統語系或手動固定顯示語言",
    langAuto: "跟隨系統",
    langZhTw: "繁體中文",
    langEn: "English",
    waterlineLabel: "視窗使用率",
    peakLabel: "峰值",
    penToken: "水位",
    penCompaction: "壓縮",
    penDilution: "輪次",
    penError: "報錯",
    minimapTitle: "輪次健康熱力條",
    minimapHint: "點選任一色塊檢視詳情 · 藍線代表自動壓縮斷層",
    orientHoriz: "橫向",
    orientVert: "直向",
    legendHealthy: "健康",
    legendDrifting: "膨脹",
    legendFatigued: "疲勞",
    legendRot: "過載",
    legendCompaction: "壓縮斷層",
    turnLabel: "第 {n} 輪",
    turnDelta: "增幅",
    turnTotal: "結束水位",
    turnTools: "工具",
    turnErrors: "錯誤",
    turnCompacted: "含自動壓縮",
    turnPrevLabel: "上一輪",
    turnNextLabel: "下一輪",
    turnWaterlineFlow: "水位變化",
    turnAssistantLabel: "AI 回覆摘要",
    turnToolsLabel: "本輪呼叫工具",
    turnFilesLabel: "本輪修改檔案",
    turnErrorsLabel: "本輪錯誤紀錄",
    turnExpandDetails: "展開本輪明細",
    turnCollapseDetails: "收合本輪明細",
    turnExpandPrompt: "展開完整提問",
    turnCollapsePrompt: "收合提問",
    noTurnsYet: "尚無對話輪次紀錄，送出提問後將即時顯示健康熱力條。",
    culpritsTitle: "Top 上下文膨脹元凶",
    culpritsHint: "點選任一項目展開完整路徑、水位變化並跳至對應輪次",
    culpritsEmpty: "目前尚未偵測到單步增幅超過 4k Token 的步驟。",
    culpritDeltaFlow: "單步變化",
    culpritShare: "佔該時點水位 {pct}%",
    culpritBatchTools: "同批次工具",
    culpritFromTurn: "所屬輪次提問",
    culpritTargetLabel: "完整目標內容",
    btnJumpTurn: "跳至第 {n} 輪",
    btnOpenFile: "開啟檔案",
    btnCopyPath: "複製內容",
    toastOpenedFile: "已在側邊欄開啟檔案",
    toastOpenFileFallback: "此視圖無法直開檔案，已複製完整路徑",
    btnHandoff: "Smart Handoff 開新對話",
    btnHandoffShort: "Smart Handoff",
    btnCopyCompact: "複製 /compact",
    btnBackHealth: "返回儀表",
    handoffTitle: "Smart Handoff 交接摘要",
    handoffSaving: "預計省下 ~{saved} tok",
    handoffPromptSize: "摘要約 ~{size} tok",
    optGoal: "核心目標",
    optRecent: "近期指示",
    optFiles: "修改檔案",
    optGit: "Git 變更快照",
    optRef: "原對話路徑",
    customNotePlaceholder: "補充交辦給新對話的注意事項（選填）...",
    btnLaunchNew: "開啟全新對話",
    btnCopyHandoff: "複製交接文字",
    chatOnlyBanner: "目前已設為「僅對話內顯示」，仍可於此調整設定或恢復雙開。",
    btnRestoreBoth: "恢復雙開預設",
    sessionsTitle: "本機對話健康總覽",
    sessionsSub: "顯示 Antigravity 官方對話標題與所屬專案，點選任一項立即檢視",
    sessionsEmpty: "尚未在本機找到 Antigravity 對話紀錄。",
    activeBadge: "目前對話",
    ctxViewingNow: "目前對話",
    ctxManualMode: "檢視其他",
    ctxReturnActive: "回到目前",
    ctxNoProject: "未歸類對話",
    ctxProjectSelectLabel: "選擇專案資料夾",
    ctxProjectGroupProjects: "Antigravity 專案資料夾",
    ctxProjectGroupOther: "其他與未歸類",
    ctxSwitcherLabel: "切換檢視的對話",
    settingsBackHealth: "返回對話健康",
    ctxGroupCurrentProject: "目前專案：{name}",
    ctxGroupOtherProjects: "其他專案對話",
    ctxGroupBackground: "背景排程與子代理",
    ctxCurrentFocusLabel: "近期焦點：",
    badgeBackground: "背景排程",
    badgeSubagent: "子代理",
    badgeSideQuestion: "側邊提問",
    badgePinned: "已釘選",
    filterAll: "全部",
    filterCurrentProject: "目前專案",
    toggleShowBg: "顯示背景與子代理 (+{n})",
    toggleHideBg: "隱藏背景與子代理",
    settingsDisplayTitle: "顯示位置",
    settingsDisplaySub: "預設同時啟用對話提醒與右側邊欄，亦可由左側欄 Plugins → Context Dock 調整",
    modeBothTitle: "雙開（預設）",
    modeBothDesc: "對話流 0-Token 提醒條與右側邊欄儀表板同時啟用",
    modeChatTitle: "僅對話內顯示",
    modeChatDesc: "只在對話流顯示提醒條，搭配 /context 與 /handoff 卡片",
    modeSidebarTitle: "僅右側邊欄",
    modeSidebarDesc: "關閉對話流自動提醒，僅於側邊欄檢視完整儀表板",
    settingsTriggerTitle: "對話流 0-Token 提醒時機",
    settingsTriggerSub: "採官方 metadata.user_markdown 注入，零模型 Token 消耗且內建防洗版",
    trigThresholdTitle: "跨階段門檻或壓縮時（預設）",
    trigThresholdDesc: "進入膨脹、疲勞、過載或剛發生自動壓縮時顯示一次",
    trigEveryTitle: "每輪對話完成時",
    trigEveryDesc: "每個新使用者輪次結束後附帶一條精簡狀態條",
    trigCriticalTitle: "僅過載或壓縮時",
    trigCriticalDesc: "高度安靜，僅在嚴重過載或自動壓縮時提示",
    trigOffTitle: "關閉自動提醒",
    trigOffDesc: "不自動注入，僅於輸入 /context 時手動檢視",
    settingsAppearanceTitle: "進度條樣式與配色",
    settingsAppearanceSub: "預設圓角矩形配柔和色系，修改將即時同步至所有介面與提醒條",
    previewLabel: "即時預覽",
    shapeLabel: "形狀樣式",
    shapeRounded: "圓角矩形",
    shapePill: "圓弧膠囊",
    shapeSquare: "俐落方塊",
    shapeDot: "圓點",
    presetsLabel: "精選色盤",
    colorsLabel: "自訂色碼（調色盤或 #RRGGBB）",
    colHealthy: "健康",
    colDrifting: "膨脹",
    colFatigued: "疲勞",
    colRot: "過載",
    colCompaction: "壓縮線",
    settingsThresholdsTitle: "階段門檻（Token 數）",
    lblWarn: "膨脹門檻",
    lblOrange: "疲勞門檻",
    lblRed: "過載門檻",
    btnSaveThresholds: "儲存門檻",
    btnResetDefaults: "重設預設值",
    settingsTourTitle: "互動導覽",
    settingsTourDesc: "隨時重播三步聚光燈導覽，快速複習儀表板、Smart Handoff 與設定位置。",
    btnReplayTour: "重新播放導覽",
    tourStepTag: "快速導覽 · {cur} / {total}",
    tour1Title: "掌握健康評分與輪次熱力條",
    tour1Body: "即時解析本機對話日誌並計算 0–100 健康分數。藍色豎線標記自動壓縮斷層，點選任一色塊即可追蹤膨脹來源。",
    tour2Title: "過載時一鍵 Smart Handoff 開新對話",
    tour2Body: "進入疲勞或過載階段時，自動提煉目標、修改檔案與 Git 快照，一鍵在同專案啟動全新對話，大幅節省 Token。",
    tour3Title: "自由切換顯示位置、語言與配色樣式",
    tour3Body: "預設已同時開啟對話提醒與右側邊欄。隨時點選右上角齒輪圖示進入設定，即可切換介面語言、顯示模式、配色樣式或重播導覽。",
    tourPrev: "上一步",
    tourNext: "下一步",
    tourFinish: "開始使用",
    tourSkip: "略過",
    toastSaved: "設定已儲存並同步至 Hook",
    toastCopied: "已複製到剪貼簿",
    toastLaunchedNew: "已送出 Smart Handoff 並啟動新對話",
    toastFallbackCopy: "此視圖不支援直開新對話，已複製交接文字，請貼至新對話使用",
    toastRefreshed: "已更新最新健康資料",
    toastTourDone: "導覽完成，隨時可在設定頁重新播放",
    errorPrefix: "錯誤：",
  },
  en: {
    appName: "Context Dock",
    langToggle: "繁中",
    refresh: "Refresh",
    replayTourShort: "Guide",
    tabHealth: "Health",
    tabSessions: "Sessions",
    tabSettings: "Settings",
    bandHealthy: "Healthy",
    bandDrifting: "Drifting",
    bandFatigued: "Fatigued",
    bandRot: "Context Rot",
    adviceHealthy: "Context is crisp and focused. Model adherence is optimal.",
    adviceDrifting: "Context is expanding. Select any segment to inspect token usage.",
    adviceFatigued: "Noticeable bloat or compaction loss. Consider /compact or Smart Handoff.",
    adviceRot: "High drift risk from heavy context or repeated compactions. Start a clean chat via Smart Handoff.",
    kpiTokens: "Context",
    kpiTurns: "Turns",
    kpiCompactions: "Compacts",
    kpiCache: "Cache Hit",
    tipKpiTokens: "Total tokens loaded into the model this turn (input + cache). Higher levels dilute focus and increase cost.",
    tipKpiTurns: "Cumulative user prompts in this conversation. Longer threads gradually weaken adherence to earlier rules.",
    tipKpiCompactions: "Number of automatic context compactions triggered. Repeated compactions increase detail loss and drift risk.",
    tipKpiCache: "Percentage of context served from Prompt Cache. Higher hit rates mean faster latency and lower token spend.",
    dismissNotice: "Dismiss notice",
    settingsLangTitle: "Display Language",
    settingsLangSub: "Follow system language automatically or pin your preferred locale",
    langAuto: "Auto (System)",
    langZhTw: "繁體中文",
    langEn: "English",
    waterlineLabel: "Window Usage",
    peakLabel: "Peak",
    penToken: "Waterline",
    penCompaction: "Compactions",
    penDilution: "Turns",
    penError: "Errors",
    minimapTitle: "Turn Minimap",
    minimapHint: "Select any block to inspect · Blue dividers mark auto-compactions",
    orientHoriz: "Horizontal",
    orientVert: "Vertical",
    legendHealthy: "Healthy",
    legendDrifting: "Drifting",
    legendFatigued: "Fatigued",
    legendRot: "Overloaded",
    legendCompaction: "Compaction",
    turnLabel: "Turn #{n}",
    turnDelta: "Delta",
    turnTotal: "End",
    turnTools: "Tools",
    turnErrors: "Errors",
    turnCompacted: "Compacted",
    turnPrevLabel: "Previous turn",
    turnNextLabel: "Next turn",
    turnWaterlineFlow: "Context Flow",
    turnAssistantLabel: "Assistant Summary",
    turnToolsLabel: "Tools Called",
    turnFilesLabel: "Files Modified",
    turnErrorsLabel: "Errors Recorded",
    turnExpandDetails: "Inspect turn details",
    turnCollapseDetails: "Hide turn details",
    turnExpandPrompt: "Show full prompt",
    turnCollapsePrompt: "Collapse prompt",
    noTurnsYet: "No turns recorded yet. Segments appear as soon as you send prompts.",
    culpritsTitle: "Top Context Bloat Culprits",
    culpritsHint: "Select any item to inspect full target, context jump, or jump to that turn",
    culpritsEmpty: "No single-step spikes above 4k tokens detected.",
    culpritDeltaFlow: "Context Jump",
    culpritShare: "{pct}% of context at step",
    culpritBatchTools: "Tools in Step",
    culpritFromTurn: "Originating Prompt",
    culpritTargetLabel: "Full Target",
    btnJumpTurn: "Jump to Turn #{n}",
    btnOpenFile: "Open File",
    btnCopyPath: "Copy",
    toastOpenedFile: "Opened file in side pane",
    toastOpenFileFallback: "Cannot open file in this view — full path copied",
    btnHandoff: "Smart Handoff (New Chat)",
    btnHandoffShort: "Smart Handoff",
    btnCopyCompact: "Copy /compact",
    btnBackHealth: "Back",
    handoffTitle: "Smart Handoff Summary",
    handoffSaving: "Saves ~{saved} tok",
    handoffPromptSize: "Draft ~{size} tok",
    optGoal: "Primary Goal",
    optRecent: "Recent Directives",
    optFiles: "Modified Files",
    optGit: "Git Snapshot",
    optRef: "Transcript Ref",
    customNotePlaceholder: "Optional instructions for the fresh conversation...",
    btnLaunchNew: "Launch Fresh Chat",
    btnCopyHandoff: "Copy Prompt",
    chatOnlyBanner: "Display mode is set to Chat Only. Adjust settings or restore Dual Mode anytime.",
    btnRestoreBoth: "Restore Dual Mode",
    sessionsTitle: "Local Conversations",
    sessionsSub: "Official Antigravity conversation titles grouped by project — select any to inspect",
    sessionsEmpty: "No local Antigravity conversation transcripts found.",
    activeBadge: "Active",
    ctxViewingNow: "Active",
    ctxManualMode: "Viewing Other",
    ctxReturnActive: "Back to Active",
    ctxNoProject: "Outside of Project",
    ctxProjectSelectLabel: "Select project folder",
    ctxProjectGroupProjects: "Antigravity Projects",
    ctxProjectGroupOther: "Other & Unassigned",
    ctxSwitcherLabel: "Switch inspected conversation",
    settingsBackHealth: "Back to Health",
    ctxGroupCurrentProject: "Current Project: {name}",
    ctxGroupOtherProjects: "Other Projects",
    ctxGroupBackground: "Background & Subagents",
    ctxCurrentFocusLabel: "Current focus: ",
    badgeBackground: "Automation",
    badgeSubagent: "Subagent",
    badgeSideQuestion: "Side Q",
    badgePinned: "Pinned",
    filterAll: "All",
    filterCurrentProject: "This Project",
    toggleShowBg: "Show background & subagents (+{n})",
    toggleHideBg: "Hide background & subagents",
    settingsDisplayTitle: "Display Surfaces",
    settingsDisplaySub: "Dual mode enabled by default · Also accessible via Plugins → Context Dock",
    modeBothTitle: "Both (Default)",
    modeBothDesc: "0-token chat status strip and right sidebar dashboard active together",
    modeChatTitle: "Chat Only",
    modeChatDesc: "Show status bars in chat stream alongside /context and /handoff cards",
    modeSidebarTitle: "Sidebar Only",
    modeSidebarDesc: "Keep chat stream quiet and monitor health in the side panel only",
    settingsTriggerTitle: "0-Token Chat Alert Timing",
    settingsTriggerSub: "Rendered via official metadata.user_markdown (zero LLM tokens, anti-spam guarded)",
    trigThresholdTitle: "Band Crossing / Compaction (Default)",
    trigThresholdDesc: "Notify once when entering Drifting, Fatigued, Rot, or after compaction",
    trigEveryTitle: "Every Completed Turn",
    trigEveryDesc: "Append one compact status line after each new user turn",
    trigCriticalTitle: "Critical & Compaction Only",
    trigCriticalDesc: "Quiet mode: notify only on Context Rot or compaction events",
    trigOffTitle: "Off (Manual Only)",
    trigOffDesc: "Never auto-inject; inspect on demand via /context",
    settingsAppearanceTitle: "Bar Shape & Color Palette",
    settingsAppearanceSub: "Rounded rectangles with Soft Pastel by default · Syncs live everywhere",
    previewLabel: "Live Preview",
    shapeLabel: "Segment Shape",
    shapeRounded: "Rounded Rect",
    shapePill: "Capsule Pill",
    shapeSquare: "Sharp Square",
    shapeDot: "Circle Dot",
    presetsLabel: "Curated Palettes",
    colorsLabel: "Custom Colors (Picker or #RRGGBB)",
    colHealthy: "Healthy",
    colDrifting: "Drifting",
    colFatigued: "Fatigued",
    colRot: "Context Rot",
    colCompaction: "Compaction",
    settingsThresholdsTitle: "Token Thresholds",
    lblWarn: "Drifting",
    lblOrange: "Fatigued",
    lblRed: "Context Rot",
    btnSaveThresholds: "Save Thresholds",
    btnResetDefaults: "Reset Defaults",
    settingsTourTitle: "Interactive Guide",
    settingsTourDesc: "Replay the 3-step spotlight walkthrough anytime to review core features.",
    btnReplayTour: "Replay Guide",
    tourStepTag: "Quick Guide · {cur} / {total}",
    tour1Title: "Live Health Score & Turn Minimap",
    tour1Body: "Scores real transcript health from 0 to 100 and colors each turn. Blue dividers mark auto-compactions; click any block to inspect token spikes.",
    tour2Title: "One-Click Smart Handoff",
    tour2Body: "When context gets heavy or compacts repeatedly, distill goals, modified files, and git status into a fresh conversation in one click.",
    tour3Title: "Customize Display, Language & Palette",
    tour3Body: "Both chat alerts and the side panel are active by default. Click the top-right gear icon anytime to adjust language, display modes, colors, or replay this guide.",
    tourPrev: "Back",
    tourNext: "Next",
    tourFinish: "Get Started",
    tourSkip: "Skip",
    toastSaved: "Settings saved and synced to Hooks",
    toastCopied: "Copied to clipboard",
    toastLaunchedNew: "Smart Handoff sent — fresh conversation started",
    toastFallbackCopy: "Direct new-chat dispatch unavailable here. Prompt copied to clipboard.",
    toastRefreshed: "Conversation health refreshed",
    toastTourDone: "Guide completed. Replay anytime from Settings.",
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

export function bandFgColorVar(band) {
  switch (band) {
    case "rot":
      return "var(--cd-red-fg)";
    case "fatigued":
      return "var(--cd-orange-fg)";
    case "drifting":
      return "var(--cd-yellow-fg)";
    default:
      return "var(--cd-green-fg)";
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
  const r = 49;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - s / 100);
  const stroke = bandColorVar(band);
  const fg = bandFgColorVar(band);
  return `
    <div class="gauge-wrap">
      <svg width="120" height="120" viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--cd-border)" stroke-width="8.5" />
        <circle
          cx="60" cy="60" r="${r}" fill="none"
          stroke="${stroke}" stroke-width="8.5"
          stroke-linecap="round"
          stroke-dasharray="${circ.toFixed(1)}"
          stroke-dashoffset="${offset.toFixed(1)}"
          transform="rotate(-90 60 60)"
        />
      </svg>
      <div class="gauge-center">
        <div class="gauge-score" style="color:${fg}">${s}</div>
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
  const displayTitle = a.officialTitle || a.title || "";
  const shiftedFocus =
    a.currentFocus?.topicShifted && a.currentFocus?.objective ? a.currentFocus.objective : "";
  const projectTag = a.projectName || "";

  const penChip = (label, val) => {
    const n = Number(val) || 0;
    const tone = n >= 24 ? "chip-sev-high" : n >= 12 ? "chip-sev-med" : "";
    return `<span class="chip ${tone}"><span class="chip-lbl">${escapeHtml(label)}</span><strong class="chip-val">-${n}</strong></span>`;
  };

  const kpiCard = (val, label, tipText, alignClass) => `
    <div class="kpi-box">
      <button type="button" class="kpi-tip-trigger ${alignClass}" aria-label="${escapeHtml(label)}: ${escapeHtml(tipText)}">
        ${ICONS.info}
        <span class="kpi-tooltip" role="tooltip">${escapeHtml(tipText)}</span>
      </button>
      <div class="kpi-val">${val}</div>
      <div class="kpi-lbl">${escapeHtml(label)}</div>
    </div>
  `;

  return `
    <div class="hero-grid">
      ${renderGaugeSvg(a.score ?? 100, band)}
      <div class="hero-meta">
        <div class="hero-meta-top">
          <span class="band-badge band-${escapeHtml(band)}">
            <span class="status-dot dot-${escapeHtml(band)}"></span>
            ${escapeHtml(bandLabel(band, t))}
          </span>
          <div class="hero-tags">
            ${projectTag ? `<span class="chip chip-project">${ICONS.folder}<span>${escapeHtml(projectTag)}</span></span>` : ""}
            ${a.model ? `<span class="chip chip-muted">${escapeHtml(a.model)}</span>` : ""}
          </div>
        </div>
        <div class="session-title" title="${escapeHtml(displayTitle)}">${escapeHtml(displayTitle)}</div>
        ${shiftedFocus ? `<div class="session-focus-note" title="${escapeHtml(shiftedFocus)}"><strong>${escapeHtml(t("ctxCurrentFocusLabel"))}</strong>${escapeHtml(shiftedFocus)}</div>` : ""}
        <div class="advice-text">${escapeHtml(bandAdvice(band, t))}</div>
        <div class="kpi-strip">
          ${kpiCard(fmtTok(a.totalCtxTokens), t("kpiTokens"), t("tipKpiTokens"), "tip-align-left")}
          ${kpiCard(String(a.userTurns || 0), t("kpiTurns"), t("tipKpiTurns"), "tip-align-right")}
          ${kpiCard(String(a.compactions || 0), t("kpiCompactions"), t("tipKpiCompactions"), "tip-align-mid")}
          ${kpiCard(`${a.cacheHitRate || 0}%`, t("kpiCache"), t("tipKpiCache"), "tip-align-right")}
        </div>
      </div>
    </div>
    <div class="waterline-wrap">
      <div class="waterline-head">
        <span>${escapeHtml(t("waterlineLabel"))}: <strong>${fmtTok(a.totalCtxTokens)}</strong> / ${fmtTok(a.contextWindowTokens || 1000000)} (${pct}%)</span>
        <span class="waterline-peak">${escapeHtml(t("peakLabel"))}: <strong>${fmtTok(a.peakCtxTokens)}</strong></span>
      </div>
      <div class="waterline-track">
        <div class="waterline-fill" style="width:${Math.max(2, pct)}%;background:${bandColorVar(band)}"></div>
      </div>
      <div class="breakdown-chips">
        ${penChip(t("penToken"), bd.tokenPenalty)}
        ${penChip(t("penCompaction"), bd.compactionPenalty)}
        ${penChip(t("penDilution"), bd.dilutionPenalty)}
        ${penChip(t("penError"), bd.errorPenalty)}
      </div>
    </div>
  `;
}

function fmtShortTime(iso) {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const mi = String(d.getMinutes()).padStart(2, "0");
    return `${mm}/${dd} ${hh}:${mi}`;
  } catch {
    return "";
  }
}

function fmtDurationSec(startIso, endIso) {
  if (!startIso || !endIso) return "";
  try {
    const ms = new Date(endIso).getTime() - new Date(startIso).getTime();
    if (!Number.isFinite(ms) || ms < 1000) return "";
    const sec = Math.round(ms / 1000);
    if (sec < 60) return `${sec}s`;
    const min = Math.floor(sec / 60);
    const rem = sec % 60;
    return rem > 0 ? `${min}m ${rem}s` : `${min}m`;
  } catch {
    return "";
  }
}

function summarizeBatchTools(tools = []) {
  if (!Array.isArray(tools) || tools.length <= 1) return "";
  const counts = new Map();
  for (const name of tools) {
    if (!name || name === "update_focus" || name === "update_steps") continue;
    counts.set(name, (counts.get(name) || 0) + 1);
  }
  const parts = [];
  for (const [k, v] of counts.entries()) {
    parts.push(v > 1 ? `${k} x${v}` : k);
  }
  return parts.join(" · ");
}

function baseFileName(filePath = "") {
  const norm = String(filePath || "").replace(/\\/g, "/");
  const idx = norm.lastIndexOf("/");
  return idx >= 0 ? norm.slice(idx + 1) : norm;
}

export function renderTurnMinimap({
  analysis,
  selectedTurnIndex,
  orientation,
  turnDetailsExpanded = false,
  turnPromptExpanded = false,
  t,
}) {
  const turns = Array.isArray(analysis?.turns) ? analysis.turns : [];
  const orient = orientation === "vertical" ? "vertical" : "horizontal";

  const headerHtml = `
    <div class="card-header">
      <div>
        <div class="card-title">${escapeHtml(t("minimapTitle"))}</div>
        <div class="card-subtitle">${escapeHtml(t("minimapHint"))}</div>
      </div>
      <div class="segmented-ctrl">
        <button type="button" class="seg-btn ${orient === "horizontal" ? "active" : ""}" data-action="set-orient" data-orient="horizontal">${escapeHtml(t("orientHoriz"))}</button>
        <button type="button" class="seg-btn ${orient === "vertical" ? "active" : ""}" data-action="set-orient" data-orient="vertical">${escapeHtml(t("orientVert"))}</button>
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

  const metaDatum = (k, v, extraClass = "") =>
    `<span class="turn-datum ${extraClass}"><span class="turn-datum-k">${escapeHtml(k)}</span><strong class="turn-datum-v">${escapeHtml(v)}</strong></span>`;

  let inspectorHtml = "";
  if (activeTurn) {
    const canPrev = activeIdx > 0;
    const canNext = activeIdx < turns.length - 1;
    const timeStr = fmtShortTime(activeTurn.timestamp);
    const durStr = fmtDurationSec(activeTurn.timestamp, activeTurn.endTimestamp);
    const fullPrompt = activeTurn.fullPrompt || activeTurn.preview || "";
    const hasLongPrompt = fullPrompt.length > (activeTurn.preview || "").length + 4;
    const shownPrompt = turnPromptExpanded ? fullPrompt : activeTurn.preview || fullPrompt;
    const toolsDetail = Array.isArray(activeTurn.toolsDetail) ? activeTurn.toolsDetail : [];
    const filesTouched = Array.isArray(activeTurn.filesTouched) ? activeTurn.filesTouched : [];
    const errorsDetail = Array.isArray(activeTurn.errorsDetail) ? activeTurn.errorsDetail : [];
    const hasDetails =
      toolsDetail.length > 0 || filesTouched.length > 0 || errorsDetail.length > 0;

    const detailsDrawerHtml =
      hasDetails && turnDetailsExpanded
        ? `
        <div class="turn-details-drawer">
          ${
            toolsDetail.length > 0
              ? `
              <div class="detail-section">
                <div class="detail-section-label">${escapeHtml(t("turnToolsLabel"))} (${activeTurn.toolCallsCount || toolsDetail.length})</div>
                <div class="detail-tool-list">
                  ${toolsDetail
                    .map(
                      (td) => `
                    <div class="detail-tool-row">
                      <div class="detail-tool-head">
                        <span class="detail-tool-name">${escapeHtml(td.name)}</span>
                        <div class="detail-tool-right">
                          ${td.deltaTokens >= 4000 ? `<span class="detail-delta-tag">+${fmtTok(td.deltaTokens)}</span>` : ""}
                          ${
                            td.filePath
                              ? `<button type="button" class="mini-icon-btn" data-action="open-file" data-path="${escapeHtml(td.filePath)}" title="${escapeHtml(t("btnOpenFile"))}">${ICONS.openFile}</button>`
                              : ""
                          }
                          ${
                            td.fullTarget
                              ? `<button type="button" class="mini-icon-btn" data-action="copy-text" data-text="${escapeHtml(td.fullTarget)}" title="${escapeHtml(t("btnCopyPath"))}">${ICONS.copy}</button>`
                              : ""
                          }
                        </div>
                      </div>
                      ${td.fullTarget ? `<div class="detail-tool-target">${escapeHtml(td.fullTarget)}</div>` : ""}
                    </div>
                  `
                    )
                    .join("")}
                </div>
              </div>
            `
              : ""
          }
          ${
            filesTouched.length > 0
              ? `
              <div class="detail-section">
                <div class="detail-section-label">${escapeHtml(t("turnFilesLabel"))} (${filesTouched.length})</div>
                <div class="detail-file-chips">
                  ${filesTouched
                    .map(
                      (fp) => `
                    <button type="button" class="detail-file-chip" data-action="open-file" data-path="${escapeHtml(fp)}" title="${escapeHtml(fp)}">
                      ${ICONS.openFile}
                      <span>${escapeHtml(baseFileName(fp))}</span>
                    </button>
                  `
                    )
                    .join("")}
                </div>
              </div>
            `
              : ""
          }
          ${
            errorsDetail.length > 0
              ? `
              <div class="detail-section">
                <div class="detail-section-label is-error">${escapeHtml(t("turnErrorsLabel"))} (${activeTurn.errorCount})</div>
                <div class="detail-error-list">
                  ${errorsDetail.map((er) => `<div class="detail-error-item">${escapeHtml(er)}</div>`).join("")}
                </div>
              </div>
            `
              : ""
          }
        </div>
      `
        : "";

    inspectorHtml = `
      <div class="turn-inspector" id="cd-turn-inspector">
        <div class="turn-inspector-top">
          <div class="turn-nav-group">
            <button type="button" class="turn-nav-btn" data-action="select-turn" data-idx="${activeIdx - 1}" ${canPrev ? "" : "disabled"} title="${escapeHtml(t("turnPrevLabel"))}" aria-label="${escapeHtml(t("turnPrevLabel"))}">${ICONS.chevronLeft}</button>
            <button type="button" class="turn-nav-btn" data-action="select-turn" data-idx="${activeIdx + 1}" ${canNext ? "" : "disabled"} title="${escapeHtml(t("turnNextLabel"))}" aria-label="${escapeHtml(t("turnNextLabel"))}">${ICONS.chevronRight}</button>
            <span class="turn-heading-text">${escapeHtml(t("turnLabel", { n: activeTurn.turnIndex }))} <span class="turn-score-sep">·</span> <span class="turn-score-num">${activeTurn.scoreAtTurn ?? "--"}/100</span></span>
          </div>
          <span class="band-badge band-${escapeHtml(activeTurn.band || "healthy")}">${escapeHtml(bandLabel(activeTurn.band || "healthy", t))}</span>
        </div>

        ${
          timeStr || durStr
            ? `<div class="turn-time-row">${timeStr ? `<span>${escapeHtml(timeStr)}</span>` : ""}${durStr ? `<span class="turn-score-sep">·</span><span>${escapeHtml(durStr)}</span>` : ""}<span class="turn-score-sep">·</span><span class="turn-flow-num">${fmtTok(activeTurn.startTokens)} → ${fmtTok(activeTurn.endTokens)}</span></div>`
            : ""
        }

        <div class="turn-preview">${escapeHtml(shownPrompt)}</div>
        ${
          hasLongPrompt
            ? `<button type="button" class="inline-expand-link" data-action="toggle-turn-prompt"><span>${escapeHtml(turnPromptExpanded ? t("turnCollapsePrompt") : t("turnExpandPrompt"))}</span>${turnPromptExpanded ? ICONS.chevronUp : ICONS.chevronDown}</button>`
            : ""
        }

        ${
          activeTurn.assistantSummary
            ? `
            <div class="turn-assistant-box">
              <div class="turn-assistant-label">${escapeHtml(t("turnAssistantLabel"))}</div>
              <div class="turn-assistant-text">${escapeHtml(activeTurn.assistantSummary)}</div>
            </div>
          `
            : ""
        }

        <div class="turn-meta-row">
          ${metaDatum(t("turnTotal"), fmtTok(activeTurn.endTokens))}
          ${metaDatum(t("turnDelta"), `+${fmtTok(activeTurn.deltaTokens)}`)}
          ${metaDatum(t("turnTools"), String(activeTurn.toolCallsCount || 0))}
          ${activeTurn.errorCount ? metaDatum(t("turnErrors"), String(activeTurn.errorCount), "is-error") : ""}
          ${activeTurn.topTool ? metaDatum("Top", activeTurn.topTool) : ""}
          ${activeTurn.hadCompactionBefore || activeTurn.hadCompactionDuring ? `<span class="turn-datum is-compacted"><strong>${escapeHtml(t("turnCompacted"))}</strong></span>` : ""}
        </div>

        ${
          hasDetails
            ? `
            <button type="button" class="turn-details-toggle" data-action="toggle-turn-details">
              <span>${escapeHtml(turnDetailsExpanded ? t("turnCollapseDetails") : t("turnExpandDetails"))}</span>
              ${turnDetailsExpanded ? ICONS.chevronUp : ICONS.chevronDown}
            </button>
          `
            : ""
        }
        ${detailsDrawerHtml}
      </div>
    `;
  }

  if (orient === "vertical") {
    const railItems = turns
      .map((turn, idx) => {
        const before = turn.hadCompactionBefore ? `<div class="compaction-divider-h" title="${escapeHtml(t("legendCompaction"))}"></div>` : "";
        const during = turn.hadCompactionDuring ? `<div class="compaction-divider-h" title="${escapeHtml(t("legendCompaction"))}"></div>` : "";
        return `${before}<button type="button" class="turn-pill-v ${idx === activeIdx ? "selected" : ""}" style="background:${bandColorVar(turn.band)}" data-action="select-turn" data-idx="${idx}" title="Turn #${turn.turnIndex} · ${fmtTok(turn.endTokens)} tok"></button>${during}`;
      })
      .join("");
    return `${headerHtml}<div class="minimap-vert-layout"><div class="minimap-vert-rail">${railItems}</div>${inspectorHtml}</div>`;
  }

  const horizItems = turns
    .map((turn, idx) => {
      const before = turn.hadCompactionBefore ? `<div class="compaction-divider-v" title="${escapeHtml(t("legendCompaction"))}"></div>` : "";
      const during = turn.hadCompactionDuring ? `<div class="compaction-divider-v" title="${escapeHtml(t("legendCompaction"))}"></div>` : "";
      return `${before}<button type="button" class="turn-block ${idx === activeIdx ? "selected" : ""}" style="background:${bandColorVar(turn.band)}" data-action="select-turn" data-idx="${idx}" title="Turn #${turn.turnIndex} · ${fmtTok(turn.endTokens)} tok"></button>${during}`;
    })
    .join("");

  return `${headerHtml}<div class="minimap-horiz">${horizItems}</div>${inspectorHtml}`;
}

export function renderCulpritsList(analysis, t, maxItems = 5, expandedCulpritIndex = -1) {
  const list = Array.isArray(analysis?.topCulprits)
    ? analysis.topCulprits.slice(0, maxItems)
    : [];
  if (list.length === 0) {
    return `<div class="card-subtitle">${escapeHtml(t("culpritsEmpty"))}</div>`;
  }
  return `
    <div class="culprit-list">
      ${list
        .map((c, idx) => {
          const isOpen = idx === expandedCulpritIndex;
          const beforeTok = Number.isFinite(c.beforeTokens)
            ? c.beforeTokens
            : Math.max(0, (c.afterTokens || 0) - (c.deltaTokens || 0));
          const pctAtStep =
            c.afterTokens > 0 ? Math.max(1, Math.round((c.deltaTokens / c.afterTokens) * 100)) : 0;
          const batchSummary = summarizeBatchTools(c.allTools);
          const timeStr = fmtShortTime(c.timestamp);
          const fullText = c.targetFull || c.targetHint || "";
          const showTurnContext =
            c.turnPreview && c.turnPreview !== fullText && c.turnPreview !== c.targetHint;

          return `
          <div class="culprit-item ${isOpen ? "expanded" : ""}">
            <button type="button" class="culprit-row" data-action="toggle-culprit" data-idx="${idx}" aria-expanded="${isOpen ? "true" : "false"}">
              <div class="culprit-main">
                <div class="culprit-tool">Turn #${c.turnIndex} · ${escapeHtml(c.toolName || "step")}</div>
                ${c.targetHint ? `<div class="culprit-hint" title="${escapeHtml(fullText)}">${escapeHtml(c.targetHint)}</div>` : ""}
              </div>
              <div class="culprit-right">
                <span class="culprit-delta">+${fmtTok(c.deltaTokens)}</span>
                <span class="culprit-chevron" aria-hidden="true">${isOpen ? ICONS.chevronUp : ICONS.chevronDown}</span>
              </div>
            </button>
            ${
              isOpen
                ? `
                <div class="culprit-drawer">
                  <div class="culprit-stats-row">
                    <span class="turn-datum">
                      <span class="turn-datum-k">${escapeHtml(t("culpritDeltaFlow"))}</span>
                      <strong class="turn-datum-v">${fmtTok(beforeTok)} → ${fmtTok(c.afterTokens)}</strong>
                    </span>
                    ${pctAtStep > 0 ? `<span class="culprit-share-pill">${escapeHtml(t("culpritShare", { pct: pctAtStep }))}</span>` : ""}
                    ${timeStr ? `<span class="culprit-time-meta">${escapeHtml(timeStr)}</span>` : ""}
                  </div>
                  ${
                    batchSummary
                      ? `<div class="culprit-kv"><span class="culprit-k">${escapeHtml(t("culpritBatchTools"))}:</span> <span class="culprit-v-mono">${escapeHtml(batchSummary)}</span></div>`
                      : ""
                  }
                  ${
                    fullText
                      ? `
                      <div class="culprit-target-box">
                        <div class="culprit-k">${escapeHtml(t("culpritTargetLabel"))}</div>
                        <div class="culprit-target-full">${escapeHtml(fullText)}</div>
                      </div>
                    `
                      : ""
                  }
                  ${
                    showTurnContext
                      ? `<div class="culprit-kv"><span class="culprit-k">${escapeHtml(t("culpritFromTurn"))}:</span> <span class="culprit-v">${escapeHtml(c.turnPreview)}</span></div>`
                      : ""
                  }
                  <div class="culprit-actions">
                    <button type="button" class="btn btn-sm" data-action="jump-turn" data-turn-index="${c.turnIndex}">
                      ${ICONS.target}
                      <span>${escapeHtml(t("btnJumpTurn", { n: c.turnIndex }))}</span>
                    </button>
                    ${
                      c.filePath
                        ? `<button type="button" class="btn btn-sm" data-action="open-file" data-path="${escapeHtml(c.filePath)}">
                            ${ICONS.openFile}
                            <span>${escapeHtml(t("btnOpenFile"))}</span>
                          </button>`
                        : ""
                    }
                    ${
                      fullText
                        ? `<button type="button" class="btn btn-sm" data-action="copy-text" data-text="${escapeHtml(fullText)}">
                            ${ICONS.copy}
                            <span>${escapeHtml(t("btnCopyPath"))}</span>
                          </button>`
                        : ""
                    }
                  </div>
                </div>
              `
                : ""
            }
          </div>
        `;
        })
        .join("")}
    </div>
  `;
}

export async function openFileInHost(app, filePath, showToast, t) {
  const cleaned = String(filePath || "").trim();
  if (!cleaned) return;
  try {
    if (app && typeof app.request === "function") {
      const norm = cleaned.replace(/\\/g, "/");
      const uri = norm.startsWith("/")
        ? `file://${encodeURI(norm)}`
        : `file:///${encodeURI(norm)}`;
      const res = await app.request(
        {
          method: "com.google.antigravity/toggle-aux-pane",
          params: { tabType: "fileView", uri },
        },
        { parse: (v) => v }
      );
      if (!res?.isError) {
        showToast(t("toastOpenedFile"));
        return;
      }
    }
  } catch {
    // Graceful fallback to clipboard below
  }
  await copyToClipboard(cleaned);
  showToast(t("toastOpenFileFallback"));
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

const DEFAULT_READABLE_FG = {
  light: {
    healthy: "#047857",
    drifting: "#b45309",
    fatigued: "#c2410c",
    rot: "#dc2626",
  },
  dark: {
    healthy: "#6ee7b7",
    drifting: "#fde68a",
    fatigued: "#fed7aa",
    rot: "#fca5a5",
  },
};

function adjustReadableFg(r, g, b, isDark) {
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (isDark) {
    if (lum < 0.56) {
      const f = 0.45;
      return `rgb(${Math.round(r + (255 - r) * f)}, ${Math.round(g + (255 - g) * f)}, ${Math.round(b + (255 - b) * f)})`;
    }
    return `rgb(${r}, ${g}, ${b})`;
  }
  if (lum > 0.48) {
    // Preserve hue vibrancy when darkening pastel colors (avoid muddy brown shifts)
    const maxCh = Math.max(r, g, b, 1);
    const scaleChannel = (c) => {
      const dominance = c / maxCh;
      const factor = 0.44 + 0.42 * dominance;
      return Math.max(0, Math.min(255, Math.round(c * factor)));
    };
    return `rgb(${scaleChannel(r)}, ${scaleChannel(g)}, ${scaleChannel(b)})`;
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
  const fgTable = isDark ? DEFAULT_READABLE_FG.dark : DEFAULT_READABLE_FG.light;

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
      const fg =
        hex === DEFAULT_UI_COLORS[key] && fgTable[key]
          ? fgTable[key]
          : adjustReadableFg(r, g, b, isDark);
      style.setProperty(`--cd-${cssKey}-fg`, fg);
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
