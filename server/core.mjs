/**
 * Context Dock Core Engine (Zero external runtime dependencies)
 *
 * Responsibilities:
 *  - Real `transcript.jsonl` parsing & 5-dimension Context Health Score (0-100)
 *  - Color-coded Turn Minimap generation with compaction boundaries & per-turn inspection
 *  - Top token bloat culprit extraction (linked to real tool calls / outputs)
 *  - Multi-conversation health scanning across local Antigravity brain directories
 *  - Settings persistence (`settings.json`) shared seamlessly by MCP App & Hooks
 *  - Anti-spam 0-token chat health bar Hook evaluator (`metadata.user_markdown`)
 *  - Smart Handoff prompt distiller (transcript + safe read-only `git status/diff --stat`)
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

export const VALID_DISPLAY_MODES = ["both", "chat_only", "sidebar_only"];
export const VALID_CHAT_TRIGGERS = ["threshold", "every_turn", "critical", "off"];
export const VALID_ORIENTATIONS = ["horizontal", "vertical"];
export const VALID_LOCALES = ["auto", "zh-TW", "en"];
export const VALID_BAR_STYLES = ["rounded", "pill", "square", "dot"];

export const DEFAULT_COLORS = Object.freeze({
  healthy: "#34d399",
  drifting: "#fbbf24",
  fatigued: "#fb923c",
  rot: "#f87171",
  compaction: "#60a5fa",
});

export const COLOR_PRESETS = Object.freeze([
  {
    id: "pastel",
    label: "Soft Pastel (Default)",
    labelZh: "柔和莫蘭迪（預設）",
    colors: {
      healthy: "#34d399",
      drifting: "#fbbf24",
      fatigued: "#fb923c",
      rot: "#f87171",
      compaction: "#60a5fa",
    },
  },
  {
    id: "classic",
    label: "Classic",
    labelZh: "經典四色",
    colors: {
      healthy: "#16a34a",
      drifting: "#eab308",
      fatigued: "#f97316",
      rot: "#ef4444",
      compaction: "#0284c7",
    },
  },
  {
    id: "ocean",
    label: "Ocean Coral",
    labelZh: "海洋珊瑚",
    colors: {
      healthy: "#06b6d4",
      drifting: "#6366f1",
      fatigued: "#ec4899",
      rot: "#e11d48",
      compaction: "#38bdf8",
    },
  },
  {
    id: "colorblind",
    label: "Colorblind Safe",
    labelZh: "色覺友善",
    colors: {
      healthy: "#009e73",
      drifting: "#e69f00",
      fatigued: "#d55e00",
      rot: "#cc79a7",
      compaction: "#0072b2",
    },
  },
]);

export const DEFAULT_SETTINGS = Object.freeze({
  displayMode: "both", // "both" | "chat_only" | "sidebar_only"
  chatTrigger: "threshold", // "threshold" | "every_turn" | "critical" | "off"
  minimapOrientation: "horizontal", // "horizontal" | "vertical"
  barStyle: "rounded", // "rounded" | "pill" | "square" | "dot"
  colors: DEFAULT_COLORS,
  warnTokens: 120000,
  orangeTokens: 250000,
  redTokens: 400000,
  contextWindowTokens: 1000000,
  onboardingCompleted: false,
  locale: "auto",
});

export function normalizeHexColor(value, fallback) {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback;
}

export function normalizeColors(input = {}) {
  const src = input && typeof input === "object" ? input : {};
  return {
    healthy: normalizeHexColor(src.healthy, DEFAULT_COLORS.healthy),
    drifting: normalizeHexColor(src.drifting, DEFAULT_COLORS.drifting),
    fatigued: normalizeHexColor(src.fatigued, DEFAULT_COLORS.fatigued),
    rot: normalizeHexColor(src.rot, DEFAULT_COLORS.rot),
    compaction: normalizeHexColor(src.compaction, DEFAULT_COLORS.compaction),
  };
}

export const BAND_ORDER = Object.freeze({
  healthy: 0,
  drifting: 1,
  fatigued: 2,
  rot: 3,
});

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function safeReadJson(filePath, fallback = null) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

function atomicWriteJson(filePath, data) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n", "utf8");
  fs.renameSync(tmp, filePath);
}

export function normalizeSettings(input = {}) {
  const src = input && typeof input === "object" ? input : {};
  const displayMode = VALID_DISPLAY_MODES.includes(src.displayMode)
    ? src.displayMode
    : DEFAULT_SETTINGS.displayMode;
  const chatTrigger = VALID_CHAT_TRIGGERS.includes(src.chatTrigger)
    ? src.chatTrigger
    : DEFAULT_SETTINGS.chatTrigger;
  const minimapOrientation = VALID_ORIENTATIONS.includes(src.minimapOrientation)
    ? src.minimapOrientation
    : DEFAULT_SETTINGS.minimapOrientation;
  const locale = VALID_LOCALES.includes(src.locale)
    ? src.locale
    : DEFAULT_SETTINGS.locale;
  const barStyle = VALID_BAR_STYLES.includes(src.barStyle)
    ? src.barStyle
    : DEFAULT_SETTINGS.barStyle;
  const colors = normalizeColors(src.colors);

  let warnTokens = Number(src.warnTokens);
  if (!Number.isFinite(warnTokens) || warnTokens < 10000) warnTokens = DEFAULT_SETTINGS.warnTokens;
  warnTokens = Math.round(clamp(warnTokens, 10000, 1500000));

  let orangeTokens = Number(src.orangeTokens);
  if (!Number.isFinite(orangeTokens) || orangeTokens <= warnTokens) {
    orangeTokens = Math.max(warnTokens + 30000, DEFAULT_SETTINGS.orangeTokens);
  }
  orangeTokens = Math.round(clamp(orangeTokens, warnTokens + 10000, 1800000));

  let redTokens = Number(src.redTokens);
  if (!Number.isFinite(redTokens) || redTokens <= orangeTokens) {
    redTokens = Math.max(orangeTokens + 50000, DEFAULT_SETTINGS.redTokens);
  }
  redTokens = Math.round(clamp(redTokens, orangeTokens + 10000, 2000000));

  let contextWindowTokens = Number(src.contextWindowTokens);
  if (!Number.isFinite(contextWindowTokens) || contextWindowTokens < 64000) {
    contextWindowTokens = DEFAULT_SETTINGS.contextWindowTokens;
  }
  contextWindowTokens = Math.round(clamp(contextWindowTokens, 64000, 4000000));

  const onboardingCompleted = Boolean(src.onboardingCompleted);

  return {
    displayMode,
    chatTrigger,
    minimapOrientation,
    barStyle,
    colors,
    warnTokens,
    orangeTokens,
    redTokens,
    contextWindowTokens,
    onboardingCompleted,
    locale,
  };
}

export function cleanUserText(raw = "") {
  if (!raw || typeof raw !== "string") return "";
  let text = raw;
  // Extract inner <USER_REQUEST> if present
  const reqMatch = text.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/i);
  if (reqMatch && reqMatch[1]) {
    text = reqMatch[1];
  } else {
    text = text
      .replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/gi, "")
      .replace(/<CONTEXT_SUMMARY>[\s\S]*?<\/CONTEXT_SUMMARY>/gi, "")
      .replace(/<\/?USER_REQUEST>/gi, "");
  }
  return text.replace(/\s+/g, " ").trim();
}

export function formatTokensCompact(n) {
  const num = Number(n) || 0;
  if (num >= 1000000) return `${(num / 1000000).toFixed(2)}M`;
  if (num >= 1000) return `${Math.round(num / 1000)}k`;
  return String(Math.round(num));
}

export function inferModelContextWindow(modelName, fallback = 1000000) {
  if (!modelName || typeof modelName !== "string") return fallback;
  const m = modelName.toLowerCase();
  if (m.includes("gemini")) return 1000000;
  if (m.includes("claude")) return 200000;
  if (m.includes("gpt-4.1") || m.includes("gpt-5")) return 1000000;
  if (m.includes("gpt-4") || m.includes("o1") || m.includes("o3") || m.includes("o4")) return 200000;
  return fallback;
}

export function classifyBand(score, tokens, settings) {
  const s = normalizeSettings(settings);
  if (score < 28 || tokens >= s.redTokens) return "rot";
  if (score < 50 || tokens >= s.orangeTokens) return "fatigued";
  if (score < 75 || tokens >= s.warnTokens) return "drifting";
  return "healthy";
}

export function computeHealthScore({
  totalCtxTokens,
  compactions,
  userTurns,
  plannerSteps,
  errorCount,
  settings,
}) {
  const s = normalizeSettings(settings);
  const tokens = Math.max(0, Number(totalCtxTokens) || 0);

  // D1: Context water-level pressure (max 48 pts)
  let tokenPenalty = 0;
  if (tokens <= s.warnTokens) {
    tokenPenalty = (tokens / Math.max(1, s.warnTokens)) * 14;
  } else if (tokens <= s.orangeTokens) {
    const ratio = (tokens - s.warnTokens) / Math.max(1, s.orangeTokens - s.warnTokens);
    tokenPenalty = 14 + ratio * 16; // 14 -> 30
  } else if (tokens <= s.redTokens) {
    const ratio = (tokens - s.orangeTokens) / Math.max(1, s.redTokens - s.orangeTokens);
    tokenPenalty = 30 + ratio * 12; // 30 -> 42
  } else {
    const excessRatio = clamp((tokens - s.redTokens) / Math.max(1, s.redTokens * 0.5), 0, 1);
    tokenPenalty = 42 + excessRatio * 6; // 42 -> 48
  }
  tokenPenalty = Math.round(clamp(tokenPenalty, 0, 48));

  // D2: Compaction distortion (max 24 pts)
  const compactionPenalty = Math.min(24, Math.max(0, compactions) * 8);

  // D3: Turn & reasoning dilution (max 16 pts)
  const turnPenalty =
    userTurns > 10 ? Math.min(10, Math.floor((userTurns - 10) / 4) * 2) : 0;
  const stepPenalty =
    plannerSteps > 50 ? Math.min(6, Math.floor((plannerSteps - 50) / 30) * 2) : 0;
  const dilutionPenalty = turnPenalty + stepPenalty;

  // D4: Error / retry noise (max 12 pts)
  const errorPenalty = Math.min(12, Math.max(0, errorCount) * 2);

  const rawScore = 100 - tokenPenalty - compactionPenalty - dilutionPenalty - errorPenalty;
  const score = Math.round(clamp(rawScore, 0, 100));
  const band = classifyBand(score, tokens, s);

  return {
    score,
    band,
    breakdown: {
      tokenPenalty,
      compactionPenalty,
      dilutionPenalty,
      errorPenalty,
    },
  };
}

function summarizeToolCallHint(tc) {
  if (!tc || typeof tc !== "object") return "";
  const args = tc.args && typeof tc.args === "object" ? tc.args : {};
  const candidate =
    args.Path ||
    args.path ||
    args.AbsolutePath ||
    args.CommandLine ||
    args.command ||
    args.query ||
    args.SearchPath ||
    args.Url ||
    args.ToolName ||
    args.Role ||
    "";
  if (!candidate) return "";
  const str = String(candidate).replace(/^"|"$/g, "").replace(/\s+/g, " ").trim();
  return str.length > 72 ? str.slice(0, 69) + "..." : str;
}

/**
 * Analyze a real Antigravity `transcript.jsonl` file.
 * Safely handles missing/empty files or truncated JSON lines.
 */
export function analyzeTranscript(transcriptPath, conversationId = "", settingsInput = {}) {
  const settings = normalizeSettings(settingsInput);
  const emptyResult = {
    conversationId: conversationId || "",
    transcriptPath: transcriptPath || "",
    exists: false,
    title: "New Conversation",
    model: "",
    contextWindowTokens: settings.contextWindowTokens,
    score: 100,
    band: "healthy",
    breakdown: {
      tokenPenalty: 0,
      compactionPenalty: 0,
      dilutionPenalty: 0,
      errorPenalty: 0,
    },
    totalCtxTokens: 0,
    peakCtxTokens: 0,
    lastInputTokens: 0,
    lastCacheReadTokens: 0,
    totalOutputTokens: 0,
    cacheHitRate: 0,
    userTurns: 0,
    plannerSteps: 0,
    toolCallCount: 0,
    compactions: 0,
    errorCount: 0,
    lastUpdatedAt: null,
    turns: [],
    topCulprits: [],
    touchedFiles: [],
    recentUserPrompts: [],
    lastCompactionStep: -1,
  };

  if (!transcriptPath || !fs.existsSync(transcriptPath)) {
    return emptyResult;
  }

  let raw;
  let stat;
  try {
    stat = fs.statSync(transcriptPath);
    raw = fs.readFileSync(transcriptPath, "utf8");
  } catch {
    return emptyResult;
  }

  if (!raw || !raw.trim()) {
    return {
      ...emptyResult,
      exists: true,
      lastUpdatedAt: stat ? stat.mtime.toISOString() : null,
    };
  }

  const lines = raw.split(/\r?\n/);
  const turns = [];
  const culprits = [];
  const touchedFilesSet = new Set();
  const userPrompts = [];

  let currentTurn = null;
  let compactions = 0;
  let lastCompactionStep = -1;
  let pendingCompactionBeforeNextTurn = false;

  let plannerSteps = 0;
  let toolCallCount = 0;
  let errorCount = 0;
  let totalOutputTokens = 0;
  let latestCtxTokens = 0;
  let peakCtxTokens = 0;
  let lastInputTokens = 0;
  let lastCacheReadTokens = 0;
  let prevPlannerCtxTokens = 0;
  let prevToolCalls = [];
  let model = "";
  let lastUpdatedAt = stat ? stat.mtime.toISOString() : null;
  let justCompacted = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line || line[0] !== "{") continue;
    let rec;
    try {
      rec = JSON.parse(line);
    } catch {
      continue;
    }

    const type = rec.type || "";
    const stepIndex = Number.isFinite(rec.step_index) ? rec.step_index : i;
    if (rec.created_at) lastUpdatedAt = rec.created_at;

    // Detect compaction checkpoint
    const isCompaction =
      type === "CHECKPOINT" ||
      (typeof rec.content === "string" &&
        (rec.content.includes("<CONTEXT_SUMMARY>") ||
          rec.content.startsWith("# Resuming from a compaction")));

    if (isCompaction) {
      compactions += 1;
      lastCompactionStep = stepIndex;
      justCompacted = true;
      const ckTokens = (Number(rec.input_tokens) || 0) + (Number(rec.cache_read_tokens) || 0);
      if (ckTokens > peakCtxTokens) peakCtxTokens = ckTokens;
      if (currentTurn) {
        currentTurn.hadCompactionDuring = true;
      } else {
        pendingCompactionBeforeNextTurn = true;
      }
      prevPlannerCtxTokens = 0;
      continue;
    }

    if (type === "USER_INPUT") {
      const cleaned = cleanUserText(rec.content || "");
      const preview = cleaned
        ? cleaned.length > 96
          ? cleaned.slice(0, 93) + "..."
          : cleaned
        : "(attachment / action)";
      if (cleaned) userPrompts.push(cleaned);

      currentTurn = {
        turnIndex: turns.length + 1,
        stepIndex,
        timestamp: rec.created_at || null,
        preview,
        startTokens: latestCtxTokens,
        endTokens: latestCtxTokens,
        deltaTokens: 0,
        plannerSteps: 0,
        toolCallsCount: 0,
        errorCount: 0,
        hadCompactionBefore: pendingCompactionBeforeNextTurn,
        hadCompactionDuring: false,
        topTool: "",
        topToolHint: "",
        maxStepDelta: 0,
        band: "healthy",
        scoreAtTurn: 100,
      };
      pendingCompactionBeforeNextTurn = false;
      turns.push(currentTurn);
      continue;
    }

    if (type === "PLANNER_RESPONSE") {
      plannerSteps += 1;
      if (rec.model) model = rec.model;

      const inp = Number(rec.input_tokens) || 0;
      const cache = Number(rec.cache_read_tokens) || 0;
      const out = Number(rec.output_tokens) || 0;
      const ctx = inp + cache;
      totalOutputTokens += out;

      if (ctx > 0) {
        if (ctx > peakCtxTokens) peakCtxTokens = ctx;
        const delta = !justCompacted && prevPlannerCtxTokens > 0 ? ctx - prevPlannerCtxTokens : 0;

        if (delta >= 4000) {
          const callsList = Array.isArray(prevToolCalls) ? prevToolCalls : [];
          const LIGHTWEIGHT_META_TOOLS = new Set(["update_focus", "update_steps"]);
          const leadCall =
            callsList.find((c) => c?.name && !LIGHTWEIGHT_META_TOOLS.has(c.name)) ||
            callsList[0] ||
            null;
          const toolName = leadCall?.name || (currentTurn ? "user_prompt" : "context_load");
          const targetHint = leadCall
            ? summarizeToolCallHint(leadCall)
            : currentTurn?.preview || "";
          culprits.push({
            turnIndex: currentTurn ? currentTurn.turnIndex : 1,
            stepIndex,
            deltaTokens: delta,
            afterTokens: ctx,
            toolName,
            targetHint,
          });
          if (currentTurn && delta > currentTurn.maxStepDelta) {
            currentTurn.maxStepDelta = delta;
            currentTurn.topTool = toolName;
            currentTurn.topToolHint = targetHint;
          }
        }

        latestCtxTokens = ctx;
        lastInputTokens = inp;
        lastCacheReadTokens = cache;
        prevPlannerCtxTokens = ctx;
        justCompacted = false;

        if (currentTurn) {
          if (currentTurn.plannerSteps === 0 && currentTurn.startTokens === 0) {
            currentTurn.startTokens = ctx;
          }
          currentTurn.endTokens = ctx;
          currentTurn.deltaTokens = Math.max(0, ctx - currentTurn.startTokens);
        }
      }

      const calls = Array.isArray(rec.tool_calls) ? rec.tool_calls : [];
      prevToolCalls = calls;
      if (calls.length > 0) {
        toolCallCount += calls.length;
        if (currentTurn) {
          currentTurn.toolCallsCount += calls.length;
          if (!currentTurn.topTool) {
            currentTurn.topTool = calls[0].name || "";
            currentTurn.topToolHint = summarizeToolCallHint(calls[0]);
          }
        }
        for (const c of calls) {
          const name = c?.name || "";
          if (name === "write_file" || name === "edit_file") {
            const p = c?.args?.Path || c?.args?.path;
            if (p && typeof p === "string") {
              const cleanedPath = p.replace(/^"|"$/g, "").trim();
              if (cleanedPath) touchedFilesSet.add(cleanedPath);
            }
          }
        }
      }

      if (currentTurn) {
        currentTurn.plannerSteps += 1;
        const turnEval = computeHealthScore({
          totalCtxTokens: currentTurn.endTokens,
          compactions,
          userTurns: currentTurn.turnIndex,
          plannerSteps,
          errorCount,
          settings,
        });
        currentTurn.band = turnEval.band;
        currentTurn.scoreAtTurn = turnEval.score;
      }
      continue;
    }

    if (type === "ERROR_MESSAGE" || rec.status === "ERROR" || Boolean(rec.error)) {
      errorCount += 1;
      if (currentTurn) currentTurn.errorCount += 1;
    }
  }

  // Finalize any turn without planner response yet
  for (const t of turns) {
    if (t.plannerSteps === 0 && t.endTokens === 0) {
      t.band = "healthy";
      t.scoreAtTurn = 100;
    }
  }

  const finalEval = computeHealthScore({
    totalCtxTokens: latestCtxTokens,
    compactions,
    userTurns: turns.length,
    plannerSteps,
    errorCount,
    settings,
  });

  const cacheHitRate =
    latestCtxTokens > 0 ? Math.round((lastCacheReadTokens / latestCtxTokens) * 100) : 0;

  // Sort culprits descending by deltaTokens, take top 5
  const topCulprits = culprits
    .sort((a, b) => b.deltaTokens - a.deltaTokens)
    .slice(0, 5);

  const firstPrompt = userPrompts[0] || "";
  const title = firstPrompt
    ? firstPrompt.length > 56
      ? firstPrompt.slice(0, 53) + "..."
      : firstPrompt
    : conversationId
      ? `Session ${conversationId.slice(0, 8)}`
      : "Untitled Conversation";

  const contextWindowTokens = inferModelContextWindow(model, settings.contextWindowTokens);

  return {
    conversationId: conversationId || "",
    transcriptPath,
    exists: true,
    title,
    model,
    contextWindowTokens,
    score: finalEval.score,
    band: finalEval.band,
    breakdown: finalEval.breakdown,
    totalCtxTokens: latestCtxTokens,
    peakCtxTokens,
    lastInputTokens,
    lastCacheReadTokens,
    totalOutputTokens,
    cacheHitRate,
    userTurns: turns.length,
    plannerSteps,
    toolCallCount,
    compactions,
    errorCount,
    lastUpdatedAt,
    turns,
    topCulprits,
    touchedFiles: Array.from(touchedFilesSet).slice(-16),
    recentUserPrompts: userPrompts.slice(-5),
    lastCompactionStep,
  };
}

/**
 * Safe read-only git status & diff summary for Smart Handoff.
 */
export function readGitSummary(workspace) {
  if (!workspace || !fs.existsSync(workspace)) return null;
  try {
    const inside = execFileSync("git", ["rev-parse", "--is-inside-work-tree"], {
      cwd: workspace,
      encoding: "utf8",
      timeout: 2000,
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (inside !== "true") return null;

    let branch = "HEAD";
    try {
      branch = execFileSync("git", ["symbolic-ref", "--short", "HEAD"], {
        cwd: workspace,
        encoding: "utf8",
        timeout: 2000,
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
    } catch {
      try {
        branch = execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
          cwd: workspace,
          encoding: "utf8",
          timeout: 2000,
          stdio: ["ignore", "pipe", "ignore"],
        }).trim();
      } catch {}
    }

    let status = [];
    try {
      status = execFileSync("git", ["status", "--short"], {
        cwd: workspace,
        encoding: "utf8",
        timeout: 2500,
        stdio: ["ignore", "pipe", "ignore"],
      })
        .trim()
        .split("\n")
        .filter(Boolean)
        .slice(0, 20);
    } catch {}

    let diffStat = [];
    try {
      diffStat = execFileSync("git", ["diff", "--stat"], {
        cwd: workspace,
        encoding: "utf8",
        timeout: 2500,
        stdio: ["ignore", "pipe", "ignore"],
      })
        .trim()
        .split("\n")
        .filter(Boolean)
        .slice(0, 15);
    } catch {}

    return { branch, status, diffStat };
  } catch {
    return null;
  }
}

export function buildCompactCommand(analysis) {
  const focus =
    analysis?.recentUserPrompts?.length > 0
      ? analysis.recentUserPrompts[analysis.recentUserPrompts.length - 1].slice(0, 72)
      : analysis?.title || "current active implementation";
  const cleanFocus = focus.replace(/[\r\n`]+/g, " ").trim();
  return `/compact Keep only decisions, modified files, and remaining steps for: ${cleanFocus}`;
}

export function buildHandoffDraft({
  analysis,
  workspace = "",
  includeGoal = true,
  includeFiles = true,
  includeGit = true,
  includeRecentRequests = true,
  includeTranscriptRef = true,
  customNote = "",
}) {
  const a = analysis || {};
  const lines = [];
  lines.push("# Smart Handoff — Continue in Fresh Context");
  lines.push("");

  if (includeGoal) {
    lines.push("## 1. Primary Objective");
    lines.push(`- ${a.title || "Continue ongoing task"}`);
    if (workspace) lines.push(`- Workspace: \`${workspace}\``);
    lines.push("");
  }

  if (includeRecentRequests && Array.isArray(a.recentUserPrompts) && a.recentUserPrompts.length > 0) {
    lines.push("## 2. Recent User Directives");
    const uniqueRecent = a.recentUserPrompts.slice(-4);
    for (const req of uniqueRecent) {
      const trimmed = req.length > 180 ? req.slice(0, 177) + "..." : req;
      lines.push(`- ${trimmed}`);
    }
    lines.push("");
  }

  if (includeFiles && Array.isArray(a.touchedFiles) && a.touchedFiles.length > 0) {
    lines.push("## 3. Key Modified Files");
    for (const f of a.touchedFiles.slice(-12)) {
      lines.push(`- \`${f}\``);
    }
    lines.push("");
  }

  let gitInfo = null;
  if (includeGit && workspace) {
    gitInfo = readGitSummary(workspace);
    if (gitInfo && (gitInfo.status.length > 0 || gitInfo.diffStat.length > 0)) {
      lines.push(`## 4. Workspace Git Snapshot (branch: \`${gitInfo.branch}\`)`);
      if (gitInfo.status.length > 0) {
        lines.push("```");
        lines.push(...gitInfo.status);
        lines.push("```");
      }
      if (gitInfo.diffStat.length > 0) {
        lines.push("Diff stat:");
        lines.push("```");
        lines.push(...gitInfo.diffStat);
        lines.push("```");
      }
      lines.push("");
    }
  }

  if (customNote && customNote.trim()) {
    lines.push("## Additional Instructions");
    lines.push(customNote.trim());
    lines.push("");
  }

  if (includeTranscriptRef && a.conversationId) {
    lines.push("## Reference (Optional)");
    lines.push(
      `- Prior session \`${a.conversationId}\` (Health ${a.score}/100, ${formatTokensCompact(
        a.totalCtxTokens
      )} tokens, ${a.compactions || 0} compactions).`
    );
    if (a.transcriptPath) {
      lines.push(`- Read only specific lines if deeper history is needed: \`${a.transcriptPath}\``);
    }
    lines.push("");
  }

  lines.push(
    "Please inspect the modified files above first, confirm current status briefly, and continue directly from the latest directive without repeating completed work."
  );

  const prompt = lines.join("\n").trim();
  const estimatedPromptTokens = Math.max(120, Math.round(prompt.length / 3.4));
  const currentTokens = Number(a.totalCtxTokens) || 0;
  const estimatedSavedTokens = Math.max(0, currentTokens - estimatedPromptTokens);

  return {
    prompt,
    estimatedPromptTokens,
    estimatedSavedTokens,
    gitInfo,
    compactCommand: buildCompactCommand(a),
  };
}

const CHAT_SYMBOL_PALETTE = [
  { rgb: [22, 163, 74], square: "🟩", dot: "🟢" },
  { rgb: [52, 211, 153], square: "🟩", dot: "🟢" },
  { rgb: [6, 182, 212], square: "🟦", dot: "🔵" },
  { rgb: [59, 130, 246], square: "🟦", dot: "🔵" },
  { rgb: [139, 92, 246], square: "🟪", dot: "🟣" },
  { rgb: [236, 72, 153], square: "🟪", dot: "🟣" },
  { rgb: [234, 179, 8], square: "🟨", dot: "🟡" },
  { rgb: [251, 191, 36], square: "🟨", dot: "🟡" },
  { rgb: [249, 115, 22], square: "🟧", dot: "🟠" },
  { rgb: [251, 146, 60], square: "🟧", dot: "🟠" },
  { rgb: [239, 68, 68], square: "🟥", dot: "🔴" },
  { rgb: [248, 113, 113], square: "🟥", dot: "🔴" },
  { rgb: [120, 72, 48], square: "🟫", dot: "🟤" },
  { rgb: [30, 41, 59], square: "⬛", dot: "⚫" },
  { rgb: [241, 245, 249], square: "⬜", dot: "⚪" },
];

export function hexToChatSymbol(hex, barStyle = "rounded") {
  const clean = normalizeHexColor(hex, DEFAULT_COLORS.healthy);
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  let best = CHAT_SYMBOL_PALETTE[0];
  let bestDist = Infinity;
  for (const entry of CHAT_SYMBOL_PALETTE) {
    const dr = r - entry.rgb[0];
    const dg = g - entry.rgb[1];
    const db = b - entry.rgb[2];
    const dist = dr * dr * 2 + dg * dg * 4 + db * db * 3;
    if (dist < bestDist) {
      bestDist = dist;
      best = entry;
    }
  }
  return barStyle === "dot" ? best.dot : best.square;
}

/**
 * Render a compact color-coded Turn Minimap strip for 0-token chat `user_markdown`.
 * Adapts both shape (rounded squares vs dots) and closest hue to the user's custom colors.
 */
export function buildCompactChatMinimap(turns = [], maxBlocks = 14, settingsInput = {}) {
  const s = normalizeSettings(settingsInput);
  const colorMap = {
    healthy: hexToChatSymbol(s.colors.healthy, s.barStyle),
    drifting: hexToChatSymbol(s.colors.drifting, s.barStyle),
    fatigued: hexToChatSymbol(s.colors.fatigued, s.barStyle),
    rot: hexToChatSymbol(s.colors.rot, s.barStyle),
  };
  if (!Array.isArray(turns) || turns.length === 0) return colorMap.healthy;
  let slice = turns;
  let prefix = "";
  if (turns.length > maxBlocks) {
    slice = turns.slice(-maxBlocks);
    prefix = "…";
  }
  const tokens = [];
  for (const t of slice) {
    if (t.hadCompactionBefore) tokens.push("┃");
    tokens.push(colorMap[t.band] || colorMap.healthy);
    if (t.hadCompactionDuring) tokens.push("┃");
  }
  return prefix + tokens.join("");
}

export class ContextDockManager {
  constructor(options = {}) {
    this.dataDir =
      options.dataDir ||
      process.env.PLUGIN_DATA ||
      path.join(os.homedir(), ".gemini", "config", "plugin-data", "context-dock");
    this.brainDirs = Array.isArray(options.brainDirs)
      ? options.brainDirs
      : process.env.CONTEXT_DOCK_BRAIN_DIR
        ? [process.env.CONTEXT_DOCK_BRAIN_DIR]
        : [
            path.join(os.homedir(), ".gemini", "antigravity", "brain"),
            path.join(os.homedir(), ".gemini", "antigravity-cli", "brain"),
          ];
  }

  getSettingsPath() {
    return path.join(this.dataDir, "settings.json");
  }

  getActiveSessionPath() {
    return path.join(this.dataDir, "active-session.json");
  }

  getHookStatePath() {
    return path.join(this.dataDir, "hook-state.json");
  }

  getSettings() {
    const raw = safeReadJson(this.getSettingsPath(), {});
    return normalizeSettings(raw);
  }

  saveSettings(patch = {}) {
    const current = this.getSettings();
    const mergedColors =
      patch && patch.colors && typeof patch.colors === "object"
        ? { ...current.colors, ...patch.colors }
        : current.colors;
    const merged = normalizeSettings({ ...current, ...patch, colors: mergedColors });
    atomicWriteJson(this.getSettingsPath(), merged);
    return merged;
  }

  getActiveSessionData() {
    const data = safeReadJson(this.getActiveSessionPath(), null);
    if (!data || typeof data !== "object") {
      return { active: null, sessions: {} };
    }
    return {
      active: data.active || null,
      sessions: data.sessions && typeof data.sessions === "object" ? data.sessions : {},
    };
  }

  recordSessionActivity({ conversationId = "", transcriptPath = "", workspace = "" } = {}) {
    if (!conversationId && !transcriptPath && !workspace) return null;
    const state = this.getActiveSessionData();
    const now = new Date().toISOString();
    const prev = conversationId && state.sessions[conversationId] ? state.sessions[conversationId] : {};
    const entry = {
      conversationId: conversationId || prev.conversationId || "",
      transcriptPath: transcriptPath || prev.transcriptPath || "",
      workspace: workspace || prev.workspace || "",
      updatedAt: now,
    };
    if (entry.conversationId) {
      state.sessions[entry.conversationId] = entry;
      // Keep most recent 40 tracked sessions
      const keys = Object.keys(state.sessions);
      if (keys.length > 40) {
        keys
          .sort((a, b) =>
            String(state.sessions[b]?.updatedAt || "").localeCompare(
              String(state.sessions[a]?.updatedAt || "")
            )
          )
          .slice(40)
          .forEach((k) => delete state.sessions[k]);
      }
    }
    state.active = entry;
    atomicWriteJson(this.getActiveSessionPath(), state);
    return entry;
  }

  findTranscriptByConversationId(conversationId) {
    if (!conversationId) return "";
    const tracked = this.getActiveSessionData().sessions?.[conversationId];
    if (tracked?.transcriptPath && fs.existsSync(tracked.transcriptPath)) {
      return tracked.transcriptPath;
    }
    for (const root of this.brainDirs) {
      const candidate = path.join(root, conversationId, ".system_generated", "logs", "transcript.jsonl");
      if (fs.existsSync(candidate)) return candidate;
    }
    return "";
  }

  resolveWorkspace(explicitWorkspace = "", mcpRoots = [], conversationId = "") {
    if (explicitWorkspace && fs.existsSync(explicitWorkspace)) {
      return path.resolve(explicitWorkspace);
    }
    if (Array.isArray(mcpRoots)) {
      for (const r of mcpRoots) {
        const uri = typeof r === "string" ? r : r?.uri;
        if (uri && uri.startsWith("file://")) {
          try {
            const p = decodeURIComponent(new URL(uri).pathname);
            if (fs.existsSync(p)) return p;
          } catch {}
        }
      }
    }
    const state = this.getActiveSessionData();
    if (conversationId && state.sessions?.[conversationId]?.workspace) {
      const w = state.sessions[conversationId].workspace;
      if (fs.existsSync(w)) return w;
    }
    if (state.active?.workspace && fs.existsSync(state.active.workspace)) {
      return state.active.workspace;
    }
    return "";
  }

  listRecentConversations(limit = 20, settingsInput = null) {
    const settings = settingsInput ? normalizeSettings(settingsInput) : this.getSettings();
    const trackedState = this.getActiveSessionData();
    const candidates = new Map();

    // 1. Add tracked sessions first
    for (const [cid, info] of Object.entries(trackedState.sessions || {})) {
      const tp = info.transcriptPath || this.findTranscriptByConversationId(cid);
      if (tp && fs.existsSync(tp)) {
        try {
          const st = fs.statSync(tp);
          candidates.set(cid, {
            conversationId: cid,
            transcriptPath: tp,
            workspace: info.workspace || "",
            mtimeMs: st.mtimeMs,
          });
        } catch {}
      }
    }

    // 2. Scan local brain directories
    for (const root of this.brainDirs) {
      if (!fs.existsSync(root)) continue;
      let dirs;
      try {
        dirs = fs.readdirSync(root, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const d of dirs) {
        if (!d.isDirectory()) continue;
        const cid = d.name;
        if (candidates.has(cid)) continue;
        const tp = path.join(root, cid, ".system_generated", "logs", "transcript.jsonl");
        if (!fs.existsSync(tp)) continue;
        try {
          const st = fs.statSync(tp);
          candidates.set(cid, {
            conversationId: cid,
            transcriptPath: tp,
            workspace: trackedState.sessions?.[cid]?.workspace || "",
            mtimeMs: st.mtimeMs,
          });
        } catch {}
      }
    }

    const sorted = Array.from(candidates.values())
      .sort((a, b) => b.mtimeMs - a.mtimeMs)
      .slice(0, Math.max(1, limit));

    const activeCid = trackedState.active?.conversationId || sorted[0]?.conversationId || "";

    return sorted.map((c) => {
      const a = analyzeTranscript(c.transcriptPath, c.conversationId, settings);
      return {
        conversationId: c.conversationId,
        transcriptPath: c.transcriptPath,
        workspace: c.workspace,
        title: a.title,
        score: a.score,
        band: a.band,
        totalCtxTokens: a.totalCtxTokens,
        peakCtxTokens: a.peakCtxTokens,
        userTurns: a.userTurns,
        compactions: a.compactions,
        errorCount: a.errorCount,
        lastUpdatedAt: a.lastUpdatedAt,
        isActive: c.conversationId === activeCid,
      };
    });
  }

  resolveCurrentConversation(explicitConversationId = "", settingsInput = null) {
    const settings = settingsInput ? normalizeSettings(settingsInput) : this.getSettings();
    const tracked = this.getActiveSessionData();

    if (explicitConversationId) {
      const tp = this.findTranscriptByConversationId(explicitConversationId);
      if (tp) {
        return {
          conversationId: explicitConversationId,
          transcriptPath: tp,
          workspace: tracked.sessions?.[explicitConversationId]?.workspace || "",
        };
      }
    }

    if (tracked.active?.transcriptPath && fs.existsSync(tracked.active.transcriptPath)) {
      return tracked.active;
    }

    const recent = this.listRecentConversations(1, settings);
    if (recent.length > 0) {
      return {
        conversationId: recent[0].conversationId,
        transcriptPath: recent[0].transcriptPath,
        workspace: recent[0].workspace || "",
      };
    }

    return { conversationId: "", transcriptPath: "", workspace: "" };
  }

  /**
   * Evaluate Hook payload and return official Antigravity Hook JSON output.
   * Uses `systemMessage: ""` + `metadata.user_markdown` for 0-token user-only chat health bar.
   */
  evaluateHealthHook(payload = {}) {
    const hookEvent = payload.hookEventName || payload.hook_event_name || "PostInvocation";
    const conversationId = payload.conversationId || payload.conversation_id || "";
    const transcriptPath =
      payload.transcriptPath ||
      payload.transcript_path ||
      this.findTranscriptByConversationId(conversationId);
    const wsList = Array.isArray(payload.workspacePaths) ? payload.workspacePaths : [];
    const workspace = wsList[0] || payload.cwd || "";

    // Always keep active session tracking fresh
    if (conversationId || transcriptPath || workspace) {
      this.recordSessionActivity({ conversationId, transcriptPath, workspace });
    }

    // Only emit chat health bar on PostInvocation to prevent double-firing on Pre+Post
    if (hookEvent !== "PostInvocation") {
      return {};
    }

    const settings = this.getSettings();
    if (settings.displayMode === "sidebar_only" || settings.chatTrigger === "off") {
      return {};
    }

    if (!transcriptPath || !fs.existsSync(transcriptPath)) {
      return {};
    }

    const analysis = analyzeTranscript(transcriptPath, conversationId, settings);
    if (analysis.userTurns === 0 && analysis.plannerSteps === 0) {
      return {};
    }

    const hookState = safeReadJson(this.getHookStatePath(), { conversations: {} });
    if (!hookState.conversations || typeof hookState.conversations !== "object") {
      hookState.conversations = {};
    }

    const convKey = conversationId || transcriptPath;
    const prev = hookState.conversations[convKey] || {
      lastAlertTurn: 0,
      lastAlertBand: "healthy",
      lastAlertCompactions: 0,
      welcomed: false,
    };

    const currentBandRank = BAND_ORDER[analysis.band] ?? 0;
    const prevBandRank = BAND_ORDER[prev.lastAlertBand] ?? 0;
    const hasNewTurn = analysis.userTurns > (prev.lastAlertTurn || 0);
    const hasNewCompaction = analysis.compactions > (prev.lastAlertCompactions || 0);
    const bandWorsened = currentBandRank > prevBandRank;

    let shouldEmit = false;
    let isWelcome = false;

    // First-run welcome bar once per conversation until onboarding is completed
    if (!settings.onboardingCompleted && !prev.welcomed && analysis.userTurns >= 1) {
      shouldEmit = true;
      isWelcome = true;
    } else if (settings.chatTrigger === "every_turn") {
      shouldEmit = hasNewTurn || hasNewCompaction;
    } else if (settings.chatTrigger === "threshold") {
      if (hasNewCompaction) {
        shouldEmit = true;
      } else if (bandWorsened && currentBandRank >= BAND_ORDER.drifting) {
        shouldEmit = true;
      } else if (
        analysis.band === "rot" &&
        analysis.userTurns - (prev.lastAlertTurn || 0) >= 5
      ) {
        shouldEmit = true;
      }
    } else if (settings.chatTrigger === "critical") {
      if (hasNewCompaction) {
        shouldEmit = true;
      } else if (
        analysis.band === "rot" &&
        (prev.lastAlertBand !== "rot" || analysis.userTurns - (prev.lastAlertTurn || 0) >= 3)
      ) {
        shouldEmit = true;
      }
    }

    if (!shouldEmit) {
      return {};
    }

    // Persist updated anti-spam state
    hookState.conversations[convKey] = {
      lastAlertTurn: analysis.userTurns,
      lastAlertBand: analysis.band,
      lastAlertCompactions: analysis.compactions,
      welcomed: true,
      updatedAt: new Date().toISOString(),
    };
    // Trim old hook state entries
    const keys = Object.keys(hookState.conversations);
    if (keys.length > 60) {
      keys
        .sort((a, b) =>
          String(hookState.conversations[b]?.updatedAt || "").localeCompare(
            String(hookState.conversations[a]?.updatedAt || "")
          )
        )
        .slice(60)
        .forEach((k) => delete hookState.conversations[k]);
    }
    atomicWriteJson(this.getHookStatePath(), hookState);

    const bandMeta = {
      healthy: {
        icon: hexToChatSymbol(settings.colors.healthy, settings.barStyle),
        label: "Healthy",
        advice: "Context is crisp and focused.",
      },
      drifting: {
        icon: hexToChatSymbol(settings.colors.drifting, settings.barStyle),
        label: "Drifting",
        advice: "Context is growing — run `/context` to inspect top token consumers.",
      },
      fatigued: {
        icon: hexToChatSymbol(settings.colors.fatigued, settings.barStyle),
        label: "Fatigued",
        advice: "Attention dilution rising — consider `/compact` or `/handoff` soon.",
      },
      rot: {
        icon: hexToChatSymbol(settings.colors.rot, settings.barStyle),
        label: "Context Rot",
        advice: "High drift risk — run `/handoff` to launch a clean conversation in 1 click.",
      },
    }[analysis.band];

    const minimap = buildCompactChatMinimap(analysis.turns, 12, settings);
    const mdLines = [
      `> ${bandMeta.icon} **Context Dock · ${analysis.score}/100 (${bandMeta.label})** · \`${formatTokensCompact(
        analysis.totalCtxTokens
      )}\` tok · ${analysis.userTurns} turns · ${analysis.compactions} compactions`,
      `> ${minimap} · ${bandMeta.advice}`,
    ];
    if (isWelcome) {
      mdLines.push(
        `> 💡 *First-time tip:* Open **Context Dock** in the side panel for the 3-step spotlight guide, or visit **Plugins → Context Dock** to switch Chat / Sidebar display & alert triggers.`
      );
    }

    return {
      injectSteps: [
        {
          systemMessage: {
            systemMessage: "",
            metadata: {
              user_markdown: mdLines.join("\n"),
            },
          },
        },
      ],
    };
  }
}
