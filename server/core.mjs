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
import crypto from "node:crypto";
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

const SAFE_CONVERSATION_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

export function isSafeConversationId(cid) {
  if (typeof cid !== "string") return false;
  const s = cid.trim();
  if (!s || s !== cid) return false;
  if (s === "." || s === ".." || s.includes("..") || s.includes("/") || s.includes("\\")) return false;
  return SAFE_CONVERSATION_ID_RE.test(s);
}

/**
 * Redact common credential / token / secret patterns from text before truncation or handoff export.
 * Preserves numeric token counts (e.g. "tokens: 45000") while redacting real credential values.
 */
export function redactSecrets(input) {
  if (typeof input !== "string" || !input) return "";
  let out = input;
  // 1. Authorization Bearer / Basic headers
  out = out.replace(/(Bearer\s+)[A-Za-z0-9._~+/-]{8,}=*/gi, "$1[REDACTED]");
  // 2. Known provider token prefixes
  out = out.replace(/\bsk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{12,}\b/g, "[REDACTED_KEY]");
  out = out.replace(/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{16,}\b/g, "[REDACTED_TOKEN]");
  out = out.replace(/\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, "[REDACTED_TOKEN]");
  out = out.replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, "[REDACTED_KEY]");
  out = out.replace(/\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g, "[REDACTED_TOKEN]");
  out = out.replace(/\bAKIA[0-9A-Z]{16}\b/g, "[REDACTED_KEY]");
  // 3. URLs with embedded user:pass credentials (scheme:// or protocol-relative //)
  out = out.replace(/((?:[a-zA-Z][a-zA-Z0-9+.-]*:)?\/\/)([^:@/\s]+):([^@/\s]+)@/g, "$1***:***@");
  // 4. Key=Value and JSON/YAML Key: Value credential assignments (skip pure numeric values like token: 12000)
  out = out.replace(
    /((?:["']?[A-Za-z0-9_.-]*?(?:api[_-]?key|access[_-]?token|auth[_-]?token|refresh[_-]?token|client[_-]?secret|private[_-]?key|secret[_-]?key|secret|password|passwd|token)["']?)\s*[:=]\s*)(?:"([^"\r\n]{4,})"|'([^'\r\n]{4,})'|([^\s,;'"`<>[\]{}]{6,}))/gi,
    (full, prefix, dq, sq, bare) => {
      const val = dq ?? sq ?? bare ?? "";
      if (!val || /^\[REDACTED/i.test(val) || /^\d+(?:\.\d+)?$/.test(val)) {
        return full;
      }
      if (dq !== undefined) return `${prefix}"[REDACTED]"`;
      if (sq !== undefined) return `${prefix}'[REDACTED]'`;
      return `${prefix}[REDACTED]`;
    }
  );
  return out;
}

function ensureDirMode(dir, dirMode = null) {
  fs.mkdirSync(dir, dirMode ? { recursive: true, mode: dirMode } : { recursive: true });
  if (dirMode && process.platform !== "win32") {
    try {
      fs.chmodSync(dir, dirMode);
    } catch {}
  }
}

function readJsonStrict(filePath) {
  let rawText;
  try {
    rawText = fs.readFileSync(filePath, "utf8");
  } catch (err) {
    if (err && err.code === "ENOENT") {
      return { status: "missing", data: null, rawText: null, error: null, errorCode: "ENOENT" };
    }
    return {
      status: "unreadable",
      data: null,
      rawText: null,
      error: err?.message || String(err),
      errorCode: err?.code || "READ_ERROR",
    };
  }
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        status: "corrupted",
        data: null,
        rawText,
        error: "JSON root must be an object",
        errorCode: "INVALID_SHAPE",
      };
    }
    return { status: "ok", data: parsed, rawText, error: null, errorCode: null };
  } catch (err) {
    return {
      status: "corrupted",
      data: null,
      rawText,
      error: err?.message || "Invalid JSON",
      errorCode: "SYNTAX_ERROR",
    };
  }
}

function safeReadJson(filePath, fallback = null) {
  const res = readJsonStrict(filePath);
  return res.status === "ok" ? res.data : fallback;
}

function atomicWriteJson(filePath, data, { mode = 0o600, dirMode = 0o700 } = {}) {
  const dir = path.dirname(filePath);
  ensureDirMode(dir, dirMode);
  const tmp = path.join(
    dir,
    `.${path.basename(filePath)}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`
  );
  try {
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n", mode ? { encoding: "utf8", mode } : "utf8");
    if (mode && process.platform !== "win32") {
      try {
        fs.chmodSync(tmp, mode);
      } catch {}
    }
    fs.renameSync(tmp, filePath);
  } catch (err) {
    try {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    } catch {}
    throw err;
  }
}

function backupCorruptedJson(dataDir, filePath, rawText, reason = "corrupted") {
  if (typeof rawText !== "string" || !dataDir) return "";
  try {
    ensureDirMode(dataDir, 0o700);
    const backupsDir = path.join(dataDir, "backups");
    ensureDirMode(backupsDir, 0o700);
    const base = path.basename(filePath).replace(/[^a-z0-9._-]/gi, "_");
    const hash8 = crypto.createHash("sha256").update(rawText).digest("hex").slice(0, 8);
    const backupPath = path.join(backupsDir, `${base}.${reason}.${hash8}.bak`);
    if (!fs.existsSync(backupPath)) {
      const tmp = path.join(
        backupsDir,
        `.${path.basename(backupPath)}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`
      );
      try {
        fs.writeFileSync(tmp, rawText, { encoding: "utf8", mode: 0o600 });
        if (process.platform !== "win32") {
          try {
            fs.chmodSync(tmp, 0o600);
          } catch {}
        }
        fs.renameSync(tmp, backupPath);
      } catch (err) {
        try {
          if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
        } catch {}
        throw err;
      }
    } else if (process.platform !== "win32") {
      try {
        fs.chmodSync(backupPath, 0o600);
      } catch {}
    }
    try {
      const files = fs
        .readdirSync(backupsDir)
        .filter((f) => f.endsWith(".bak"))
        .map((f) => {
          const p = path.join(backupsDir, f);
          return { p, mtime: fs.statSync(p).mtimeMs };
        })
        .sort((a, b) => b.mtime - a.mtime);
      for (const old of files.slice(20)) {
        try {
          fs.unlinkSync(old.p);
        } catch {}
      }
    } catch {}
    return backupPath;
  } catch {
    return "";
  }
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

export function decodePbtxtString(raw = "") {
  if (!raw || typeof raw !== "string") return "";
  const bytes = [];
  const flushBytes = () => {
    if (bytes.length === 0) return "";
    const out = Buffer.from(bytes).toString("utf8");
    bytes.length = 0;
    return out;
  };
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch !== "\\" || i + 1 >= raw.length) {
      out += flushBytes() + ch;
      continue;
    }
    const next = raw[i + 1];
    // Octal byte escape \NNN (e.g. \347\267\250 for UTF-8 bytes)
    if (next >= "0" && next <= "7") {
      let oct = next;
      let j = i + 2;
      while (j < raw.length && oct.length < 3 && raw[j] >= "0" && raw[j] <= "7") {
        oct += raw[j];
        j++;
      }
      bytes.push(parseInt(oct, 8) & 0xff);
      i = j - 1;
      continue;
    }
    // Hex byte escape \xHH
    if (next === "x" && i + 3 < raw.length && /^[0-9a-fA-F]{2}$/.test(raw.slice(i + 2, i + 4))) {
      bytes.push(parseInt(raw.slice(i + 2, i + 4), 16) & 0xff);
      i += 3;
      continue;
    }
    out += flushBytes();
    if (next === "n") out += "\n";
    else if (next === "r") out += "\r";
    else if (next === "t") out += "\t";
    else if (next === '"' || next === "'" || next === "\\") out += next;
    else out += next;
    i += 1;
  }
  out += flushBytes();
  return out;
}

export function parsePbtxtAnnotation(rawText = "") {
  if (!rawText || typeof rawText !== "string") {
    return {
      title: "",
      lastUserViewMs: 0,
      pinned: false,
      archived: false,
      sideQuestionIds: [],
    };
  }
  let title = "";
  const titleMatch = rawText.match(/(?:^|\s)title\s*:\s*"((?:[^"\\]|\\.)*)"/);
  if (titleMatch && titleMatch[1]) {
    title = decodePbtxtString(titleMatch[1]).replace(/\s+/g, " ").trim();
  }

  let lastUserViewMs = 0;
  const viewMatch = rawText.match(
    /(?:^|\s)last_user_view_time\s*:\s*\{[^}]*seconds\s*:\s*(\d+)(?:[^}]*nanos\s*:\s*(\d+))?[^}]*\}/
  );
  if (viewMatch && viewMatch[1]) {
    const sec = Number(viewMatch[1]) || 0;
    const nanos = Number(viewMatch[2]) || 0;
    lastUserViewMs = sec * 1000 + Math.floor(nanos / 1e6);
  }

  const pinned = /(?:^|\s)pinned\s*:\s*true\b/.test(rawText);
  const archived = /(?:^|\s)archived\s*:\s*true\b/.test(rawText);

  const sideQuestionIds = [];
  for (const m of rawText.matchAll(/(?:^|\s)side_question_cascade_ids\s*:\s*"([^"]+)"/g)) {
    if (m[1]) sideQuestionIds.push(m[1]);
  }

  return { title, lastUserViewMs, pinned, archived, sideQuestionIds };
}

function fileUriToPath(uri = "") {
  if (!uri || typeof uri !== "string") return "";
  const trimmed = uri.trim();
  if (!trimmed.startsWith("file://")) return "";
  try {
    let p = decodeURIComponent(new URL(trimmed).pathname);
    // Normalize Windows drive URI `/C:/foo` -> `C:/foo`
    if (/^\/[a-zA-Z]:\//.test(p)) p = p.slice(1);
    return path.resolve(p);
  } catch {
    return "";
  }
}

export function isScratchWorkspacePath(dirPath = "") {
  const norm = String(dirPath || "").replace(/\\/g, "/").toLowerCase();
  return /\/\.gemini\/antigravity(?:-cli)?\/scratch(?:\/|$)/.test(norm);
}

export function loadProjectsIndex(projectsDirs = []) {
  const byId = new Map();
  const folderMatchers = [];
  const seenFolders = new Set();

  for (const dir of projectsDirs) {
    if (!dir || !fs.existsSync(dir)) continue;
    let files;
    try {
      files = fs.readdirSync(dir);
    } catch {
      continue;
    }
    for (const f of files) {
      if (!f.endsWith(".json")) continue;
      const fullPath = path.join(dir, f);
      const data = safeReadJson(fullPath, null);
      if (!data || typeof data !== "object") continue;
      const id = String(data.id || f.replace(/\.json$/i, "")).trim();
      if (!id) continue;
      const name = String(data.name || "").trim();
      const isSidecar = Boolean(data.sidecar);
      const folders = [];
      const resources = Array.isArray(data.projectResources?.resources)
        ? data.projectResources.resources
        : [];
      for (const r of resources) {
        const folderPath = fileUriToPath(r?.folderUri || r?.gitFolder?.folderUri || "");
        if (folderPath) folders.push(folderPath);
      }
      const entry = {
        id,
        name: name || (folders[0] ? path.basename(folders[0]) : id),
        isSidecar,
        folders,
      };
      byId.set(id, entry);
      for (const folderPath of folders) {
        const key = folderPath.toLowerCase();
        if (seenFolders.has(key)) continue;
        seenFolders.add(key);
        folderMatchers.push({ folderPath, project: entry });
      }
    }
  }

  // Sort longest path first so nested projects (e.g. antigravity/Nraft.do) win over parent folders
  folderMatchers.sort((a, b) => b.folderPath.length - a.folderPath.length);
  return { byId, folderMatchers };
}

export function matchProjectByPath(projectsIndex, targetPath = "") {
  if (!targetPath || typeof targetPath !== "string") return null;
  let resolved;
  try {
    resolved = path.resolve(targetPath);
  } catch {
    return null;
  }
  const matchers = projectsIndex?.folderMatchers || [];
  for (const m of matchers) {
    if (resolved === m.folderPath || resolved.startsWith(m.folderPath + path.sep)) {
      return {
        id: m.project.id,
        name: m.project.name,
        isSidecar: m.project.isSidecar,
        folderPath: m.folderPath,
      };
    }
  }
  if (isScratchWorkspacePath(resolved)) {
    const norm = resolved.replace(/\\/g, "/");
    const m = norm.match(/\/\.gemini\/antigravity(?:-cli)?\/scratch\/([^/]+)/i);
    const sub = m?.[1] || "";
    // Never treat a filename like main.py / main.go / run_daily.sh as a project folder name
    const looksLikeFile = /\.[a-z0-9]{1,8}$/i.test(sub);
    const folderName = sub && !looksLikeFile ? sub : "scratch";
    const scratchRoot = norm.replace(/(\/\.gemini\/antigravity(?:-cli)?\/scratch)(?:\/.*)?$/i, "$1");
    const folderPath = sub && !looksLikeFile ? path.resolve(scratchRoot, sub) : path.resolve(scratchRoot);
    return {
      id: "",
      name: folderName,
      isSidecar: true,
      folderPath,
    };
  }
  return null;
}

function isSystemPathHint(filePath = "") {
  const norm = String(filePath || "").replace(/\\/g, "/");
  if (!norm || !path.isAbsolute(filePath)) return true;
  if (/\/\.gemini\/antigravity(?:-cli)?\/(?:brain|builtin|cache|log|mcp|plugin_data|skills|annotations|conversations|worktrees)\//i.test(norm)) {
    return true;
  }
  if (/\/\.gemini\/config\//i.test(norm)) return true;
  if (/\/\.system_generated\//i.test(norm)) return true;
  if (/\/node_modules\//i.test(norm)) return true;
  return false;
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

const LOW_SIGNAL_PHRASES = new Set([
  "ok",
  "okay",
  "k",
  "kk",
  "yes",
  "yep",
  "yeah",
  "y",
  "no",
  "nope",
  "good",
  "nice",
  "great",
  "cool",
  "thanks",
  "thank you",
  "thx",
  "ty",
  "continue",
  "go",
  "go ahead",
  "proceed",
  "done",
  "test",
  "testing",
  "ping",
  "hi",
  "hello",
  "hey",
  "retry",
  "again",
  "好",
  "好的",
  "好喔",
  "好哦",
  "嗯",
  "嗯嗯",
  "可以",
  "行",
  "沒問題",
  "繼續",
  "開始",
  "執行",
  "同意",
  "確認",
  "收到",
  "了解",
  "知道了",
  "謝謝",
  "感謝",
  "試試",
  "試試看",
  "測試",
  "對話測試",
  "測試一下",
  "測一下",
  "看看",
  "看一下",
  "再試一次",
]);

export function isLowSignalPrompt(text = "") {
  const cleaned = String(text || "").trim();
  if (!cleaned) return true;
  // Pure slash commands without arguments (e.g. /context, /handoff)
  if (/^\/[a-z0-9_-]+\s*$/i.test(cleaned)) return true;
  const normalized = cleaned
    .toLowerCase()
    .replace(/[\s~`!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?，。！？、；：「」『』（）【】…—·]+/g, " ")
    .trim();
  if (!normalized) return true;
  if (LOW_SIGNAL_PHRASES.has(normalized)) return true;
  const compactNoSpace = normalized.replace(/\s+/g, "");
  if (LOW_SIGNAL_PHRASES.has(compactNoSpace)) return true;
  return false;
}

function unwrapNestedHandoffPrompt(text = "") {
  const str = String(text || "").trim();
  if (!/^#\s*Smart Handoff\b/i.test(str)) return str;
  const objMatch = str.match(/##\s*1\.\s*(?:Current|Primary)\s+Objective[\s\S]*?-\s+([^\n]+)/i);
  if (objMatch && objMatch[1]) {
    return objMatch[1].trim();
  }
  return str.slice(0, 180);
}

export function isEphemeralFilePath(filePath = "", workspace = "") {
  const norm = String(filePath || "").replace(/\\/g, "/");
  if (!norm) return true;
  // Always exclude cross-session Antigravity brain/scratch artifacts & node_modules
  if (/\/\.gemini\/antigravity(?:-cli)?\/brain\//i.test(norm)) return true;
  if (/\/\.system_generated\//i.test(norm)) return true;
  if (/\/node_modules\//i.test(norm)) return true;
  // Only treat OS temp paths as ephemeral when they are OUTSIDE the active workspace
  if (/^\/(?:tmp|private\/tmp|var\/folders)\//i.test(norm)) {
    if (workspace) {
      const wsNorm = path.resolve(workspace).replace(/\\/g, "/");
      const fileNorm = path.isAbsolute(filePath) ? path.resolve(filePath).replace(/\\/g, "/") : norm;
      if (fileNorm === wsNorm || fileNorm.startsWith(wsNorm + "/")) {
        return false;
      }
      return true;
    }
    return false;
  }
  return false;
}

function extractKeyTerms(text = "") {
  const terms = new Set();
  const str = String(text || "").toLowerCase();
  // Latin / identifier tokens (len >= 3)
  for (const m of str.matchAll(/[a-z][a-z0-9_-]{2,}/g)) {
    const tok = m[0];
    if (tok.length >= 3 && !["the", "and", "for", "with", "this", "that", "from"].includes(tok)) {
      terms.add(tok);
    }
  }
  // CJK bigrams for Chinese/Japanese/Korean topic matching
  const cjkRuns = str.match(/[\u4e00-\u9fff]{2,}/g) || [];
  for (const run of cjkRuns) {
    for (let i = 0; i < run.length - 1; i++) {
      terms.add(run.slice(i, i + 2));
    }
  }
  return terms;
}

function computeTermOverlap(aTerms, bTerms) {
  if (!aTerms.size || !bTerms.size) return 0;
  let shared = 0;
  for (const t of aTerms) {
    if (bTerms.has(t)) shared += 1;
  }
  return shared / Math.min(aTerms.size, bTerms.size);
}

const PROJECT_MARKERS = [
  ".git",
  "package.json",
  "plugin.json",
  "pyproject.toml",
  "Cargo.toml",
  "go.mod",
  "pom.xml",
];

function findNearestProjectRoot(dirPath, stopAtDir = "") {
  if (!dirPath) return "";
  let cur = path.resolve(dirPath);
  const stopNorm = stopAtDir ? path.resolve(stopAtDir) : "";
  for (let depth = 0; depth < 8; depth++) {
    try {
      if (fs.existsSync(cur) && fs.statSync(cur).isDirectory()) {
        for (const marker of PROJECT_MARKERS) {
          if (fs.existsSync(path.join(cur, marker))) {
            return cur;
          }
        }
      }
    } catch {}
    if (stopNorm && cur === stopNorm) break;
    const parent = path.dirname(cur);
    if (!parent || parent === cur) break;
    cur = parent;
  }
  return "";
}

export function inferActiveProjectDir(files = [], workspace = "") {
  const projectFiles = (Array.isArray(files) ? files : []).filter((f) => !isEphemeralFilePath(f, workspace));
  if (projectFiles.length === 0) return "";
  const wsResolved = workspace ? path.resolve(workspace) : "";
  const recent = projectFiles.slice(-12);

  // Prefer files inside the workspace if any exist
  const scoped = wsResolved
    ? recent.filter((f) => {
        const resolved = path.isAbsolute(f) ? path.resolve(f) : path.resolve(wsResolved, f);
        return resolved === wsResolved || resolved.startsWith(wsResolved + path.sep);
      })
    : [];
  const pool = scoped.length > 0 ? scoped : recent;

  // Score candidate project roots (recent files get higher weight)
  const rootWeights = new Map();
  for (let i = 0; i < pool.length; i++) {
    const rawFile = pool[i];
    const absFile =
      path.isAbsolute(rawFile) || !wsResolved
        ? path.resolve(rawFile)
        : path.resolve(wsResolved, rawFile);
    const weight = i + 1;
    let root = findNearestProjectRoot(path.dirname(absFile), wsResolved);
    if (!root && wsResolved && absFile.startsWith(wsResolved + path.sep)) {
      const rel = path.relative(wsResolved, absFile);
      const firstSeg = rel.split(path.sep)[0];
      if (firstSeg && rel.includes(path.sep)) {
        root = path.join(wsResolved, firstSeg);
      } else {
        root = wsResolved;
      }
    }
    if (root) {
      rootWeights.set(root, (rootWeights.get(root) || 0) + weight);
    }
  }

  let bestRoot = "";
  let bestScore = -1;
  for (const [dir, score] of rootWeights.entries()) {
    if (score > bestScore) {
      bestScore = score;
      bestRoot = dir;
    }
  }
  return bestRoot;
}

export function extractAssistantSummary(rawContent = "") {
  if (!rawContent || typeof rawContent !== "string") return "";
  let text = rawContent
    // Strip closed or unclosed <thinking> blocks
    .replace(/<thinking>[\s\S]*?<\/thinking>/gi, "")
    .replace(/<thinking>[\s\S]*$/gi, "")
    // Strip fenced code blocks
    .replace(/```[\s\S]*?```/g, "")
    // Simplify markdown links [label](url) -> label
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    // Strip inline formatting noise
    .replace(/[*_~]+/g, "")
    .replace(/^#+\s*/gm, "")
    .replace(/\p{Extended_Pictographic}/gu, "")
    .trim();

  if (!text) return "";

  const rawLines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/^[-*•\d.)\s]+/, "").trim())
    .filter((l) => l.length >= 6);

  if (rawLines.length === 0) return "";

  const picked = [];
  let totalLen = 0;
  for (const line of rawLines) {
    // Skip section heading labels that carry no standalone content
    if (/^(交付摘要|完成內容|驗證結果|summary|overview|deliverables)[:：]?$/i.test(line)) {
      continue;
    }
    const cleanLine = line.replace(/\s+/g, " ").trim();
    if (!cleanLine) continue;
    if (picked.length > 0 && totalLen + cleanLine.length > 240) break;
    picked.push(cleanLine);
    totalLen += cleanLine.length;
    if (picked.length >= 2 || totalLen >= 170) break;
  }

  if (picked.length === 0) return "";
  const joined = picked.join(" ");
  return joined.length > 240 ? joined.slice(0, 237) + "..." : joined;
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

function compactPathForHint(str = "", maxLen = 72) {
  if (!str) return "";
  const isAbsPath = (str.startsWith("/") || /^[A-Za-z]:[\\/]/.test(str)) && !/\s/.test(str);
  if (isAbsPath && str.length > maxLen) {
    const norm = str.replace(/\\/g, "/");
    const parts = norm.split("/").filter(Boolean);
    if (parts.length >= 3) {
      const tail = parts.slice(-3).join("/");
      const short = `.../${tail}`;
      if (short.length <= maxLen) return short;
      const tail2 = parts.slice(-2).join("/");
      const short2 = `.../${tail2}`;
      if (short2.length <= maxLen) return short2;
    }
    return "..." + str.slice(-(maxLen - 3));
  }
  return str.length > maxLen ? str.slice(0, maxLen - 3) + "..." : str;
}

function extractToolCallMeta(tc) {
  if (!tc || typeof tc !== "object") {
    return { name: "", hint: "", fullTarget: "", filePath: "" };
  }
  const name = String(tc.name || "").trim();
  const args = tc.args && typeof tc.args === "object" ? tc.args : {};
  const rawFileCandidate =
    args.Path || args.path || args.AbsolutePath || args.FilePath || args.filePath || "";
  const candidate =
    rawFileCandidate ||
    args.CommandLine ||
    args.command ||
    args.query ||
    args.Query ||
    args.SearchPath ||
    args.DirectoryPath ||
    args.Url ||
    args.url ||
    args.uri ||
    args.Uri ||
    args.ToolName ||
    args.Role ||
    args.Message ||
    args.message ||
    args.Text ||
    args.text ||
    args.body ||
    args.brief ||
    args.Prompt ||
    args.prompt ||
    args.title ||
    args.Recipient ||
    (args.action ? `${args.action}${args.name ? ` ${args.name}` : ""}` : "") ||
    args.name ||
    "";

  const fullStr = candidate
    ? String(candidate).replace(/^["']|["']$/g, "").replace(/\s+/g, " ").trim()
    : "";
  const fullTarget = fullStr.length > 260 ? fullStr.slice(0, 257) + "..." : fullStr;
  const hint = compactPathForHint(fullStr, 72);

  let filePath = "";
  if (rawFileCandidate && typeof rawFileCandidate === "string") {
    const cleaned = rawFileCandidate.replace(/^["']|["']$/g, "").trim();
    if (cleaned && path.isAbsolute(cleaned)) {
      filePath = cleaned;
    }
  }
  return { name, hint, fullTarget, filePath };
}

function summarizeToolCallHint(tc) {
  return extractToolCallMeta(tc).hint;
}

export function deriveCurrentFocus({
  firstSubstantivePrompt = "",
  substantivePrompts = [],
  allPrompts = [],
  activeProjectDir = "",
  workspace = "",
  userTurns = 0,
  compactions = 0,
  fallbackTitle = "",
}) {
  const cleanFirst = unwrapNestedHandoffPrompt(firstSubstantivePrompt || allPrompts[0] || "");
  const subList = (Array.isArray(substantivePrompts) ? substantivePrompts : [])
    .map(unwrapNestedHandoffPrompt)
    .filter(Boolean);
  const recentSub = subList.slice(-4);
  const latestSub = recentSub[recentSub.length - 1] || "";

  const wsResolved = workspace ? path.resolve(workspace) : "";
  const projResolved = activeProjectDir ? path.resolve(activeProjectDir) : "";
  const isSubProject = Boolean(projResolved && wsResolved && projResolved !== wsResolved);
  const activeProjectName = projResolved ? path.basename(projResolved) : "";

  const firstTerms = extractKeyTerms(cleanFirst);
  const recentTerms = extractKeyTerms(recentSub.join(" "));
  const overlap = computeTermOverlap(firstTerms, recentTerms);

  const firstLower = cleanFirst.toLowerCase();
  const projectUnmentionedInFirst = Boolean(
    isSubProject &&
      activeProjectName &&
      activeProjectName.length >= 3 &&
      !firstLower.includes(activeProjectName.toLowerCase())
  );

  const topicShifted = Boolean(
    latestSub &&
      latestSub !== cleanFirst &&
      ((userTurns >= 6 && overlap < 0.15) ||
        (compactions >= 1 && userTurns >= 5 && overlap < 0.25) ||
        (projectUnmentionedInFirst && userTurns >= 4))
  );

  let objective = "";
  if (topicShifted) {
    // Pick the most descriptive recent directive (prefer the latest substantive directive;
    // if it's brief, pair with the preceding substantive directive for fuller context).
    let focusCore = latestSub;
    if (focusCore.length < 28 && recentSub.length >= 2) {
      const prevSub = recentSub[recentSub.length - 2];
      if (prevSub && prevSub !== focusCore) {
        focusCore = `${prevSub} -> ${focusCore}`;
      }
    }
    if (focusCore.length > 200) focusCore = focusCore.slice(0, 197) + "...";
    objective =
      isSubProject && activeProjectName
        ? `Active project \`${activeProjectName}\` — ${focusCore}`
        : focusCore;
  } else {
    const base = cleanFirst || latestSub || fallbackTitle || "Continue ongoing task";
    const clipped = base.length > 200 ? base.slice(0, 197) + "..." : base;
    objective =
      isSubProject &&
      activeProjectName &&
      !clipped.toLowerCase().includes(activeProjectName.toLowerCase())
        ? `\`${activeProjectName}\`: ${clipped}`
        : clipped;
  }

  return {
    objective,
    topicShifted,
    activeProjectDir: projResolved,
    activeProjectName,
    initialTopic: cleanFirst ? (cleanFirst.length > 120 ? cleanFirst.slice(0, 117) + "..." : cleanFirst) : "",
  };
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
    pathHints: [],
    recentUserPrompts: [],
    substantiveUserPrompts: [],
    substantiveAfterCompaction: [],
    firstSubstantivePrompt: "",
    lastAssistantSummary: "",
    latestDirectiveAnswered: false,
    activeProjectDir: "",
    currentFocus: null,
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
  // Keep touched files ordered by latest modification (delete + set refreshes recency)
  const touchedFilesMap = new Map();
  const pathHintsSet = new Set();
  const addPathHint = (candidate) => {
    if (!candidate || typeof candidate !== "string" || pathHintsSet.size >= 16) return;
    const cleaned = candidate.replace(/^["'`]|["'`]$/g, "").trim();
    if (!cleaned || isSystemPathHint(cleaned)) return;
    pathHintsSet.add(cleaned);
  };
  const userPrompts = [];
  const substantivePrompts = [];
  let substantiveAfterCompaction = [];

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
  let prevStepIndex = -1;
  let prevToolCalls = [];
  let prevTurnToolEntries = [];
  let model = "";
  let lastUpdatedAt = stat ? stat.mtime.toISOString() : null;
  let justCompacted = false;
  let lastUserStepIndex = -1;
  let lastAssistantSummary = "";
  let lastAssistantContentStepIndex = -1;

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

    // Detect trajectory rewind/branching (user edited/resent earlier turn) to avoid false delta spikes
    if (prevStepIndex >= 0 && stepIndex < prevStepIndex) {
      prevPlannerCtxTokens = 0;
      prevToolCalls = [];
      prevTurnToolEntries = [];
    }
    prevStepIndex = stepIndex;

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
      substantiveAfterCompaction = [];
      const ckTokens = (Number(rec.input_tokens) || 0) + (Number(rec.cache_read_tokens) || 0);
      if (ckTokens > peakCtxTokens) peakCtxTokens = ckTokens;
      if (currentTurn) {
        currentTurn.hadCompactionDuring = true;
      } else {
        pendingCompactionBeforeNextTurn = true;
      }
      prevPlannerCtxTokens = 0;
      prevToolCalls = [];
      prevTurnToolEntries = [];
      continue;
    }

    if (type === "USER_INPUT") {
      const cleaned = cleanUserText(rec.content || "");
      const preview = cleaned
        ? cleaned.length > 96
          ? cleaned.slice(0, 93) + "..."
          : cleaned
        : "(attachment / action)";
      const fullPrompt = cleaned
        ? cleaned.length > 500
          ? cleaned.slice(0, 497) + "..."
          : cleaned
        : "(attachment / action)";
      if (cleaned) {
        userPrompts.push(cleaned);
        if (!isLowSignalPrompt(cleaned)) {
          substantivePrompts.push(cleaned);
          if (compactions > 0) substantiveAfterCompaction.push(cleaned);
        }
      }
      lastUserStepIndex = stepIndex;

      currentTurn = {
        turnIndex: turns.length + 1,
        stepIndex,
        timestamp: rec.created_at || null,
        endTimestamp: rec.created_at || null,
        preview,
        fullPrompt,
        assistantSummary: "",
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
        toolsDetail: [],
        filesTouched: [],
        errorsDetail: [],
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
      if (currentTurn && rec.created_at) currentTurn.endTimestamp = rec.created_at;

      const inp = Number(rec.input_tokens) || 0;
      const cache = Number(rec.cache_read_tokens) || 0;
      const out = Number(rec.output_tokens) || 0;
      const ctx = inp + cache;
      totalOutputTokens += out;

      if (typeof rec.content === "string" && rec.content.trim()) {
        const summary = extractAssistantSummary(rec.content);
        if (summary) {
          lastAssistantSummary = summary;
          lastAssistantContentStepIndex = stepIndex;
          if (currentTurn) currentTurn.assistantSummary = summary;
        }
      }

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
          const leadMeta = leadCall ? extractToolCallMeta(leadCall) : null;
          const toolName = leadMeta?.name || (currentTurn ? "user_prompt" : "context_load");
          const targetHint = leadMeta
            ? leadMeta.hint
            : currentTurn?.preview || "";
          const targetFull = leadMeta
            ? leadMeta.fullTarget
            : currentTurn?.fullPrompt || currentTurn?.preview || "";
          const filePath = leadMeta?.filePath || "";
          const allTools = callsList
            .map((c) => c?.name)
            .filter(Boolean)
            .slice(0, 5);
          const beforeTokens = Math.max(0, ctx - delta);

          // Attribute step delta back onto the matching tool entry in the current turn
          if (leadCall && prevTurnToolEntries.length > 0) {
            const matchEntry =
              prevTurnToolEntries.find((e) => e.name === toolName && e.hint === targetHint) ||
              prevTurnToolEntries[0];
            if (matchEntry && delta > (matchEntry.deltaTokens || 0)) {
              matchEntry.deltaTokens = delta;
            }
          }

          culprits.push({
            turnIndex: currentTurn ? currentTurn.turnIndex : 1,
            stepIndex,
            deltaTokens: delta,
            beforeTokens,
            afterTokens: ctx,
            toolName,
            targetHint,
            targetFull,
            filePath,
            allTools,
            turnPreview: currentTurn?.preview || "",
            timestamp: rec.created_at || currentTurn?.timestamp || null,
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
      prevTurnToolEntries = [];
      if (calls.length > 0) {
        toolCallCount += calls.length;
        if (currentTurn) {
          currentTurn.toolCallsCount += calls.length;
          if (!currentTurn.topTool) {
            const firstMeta = extractToolCallMeta(calls[0]);
            currentTurn.topTool = firstMeta.name;
            currentTurn.topToolHint = firstMeta.hint;
          }
        }
        const LIGHTWEIGHT_META_TOOLS = new Set(["update_focus", "update_steps"]);
        for (const c of calls) {
          const meta = extractToolCallMeta(c);
          const name = meta.name;
          const args = c?.args && typeof c.args === "object" ? c.args : {};
          if (currentTurn && name && !LIGHTWEIGHT_META_TOOLS.has(name) && currentTurn.toolsDetail.length < 10) {
            const detailItem = {
              name,
              hint: meta.hint,
              fullTarget: meta.fullTarget,
              filePath: meta.filePath,
              stepIndex,
              deltaTokens: 0,
            };
            currentTurn.toolsDetail.push(detailItem);
            prevTurnToolEntries.push(detailItem);
          }
          const pathArg =
            args.Path ||
            args.path ||
            args.AbsolutePath ||
            args.SearchPath ||
            args.DirectoryPath ||
            args.Cwd ||
            args.cwd ||
            "";
          if (pathArg && typeof pathArg === "string") {
            addPathHint(pathArg);
          }
          if (pathHintsSet.size < 16 && typeof args.CommandLine === "string") {
            const cmdPaths = args.CommandLine.match(/(?:\/[A-Za-z0-9._\u4e00-\u9fff-]+){2,}/g);
            if (cmdPaths) {
              for (const cp of cmdPaths) {
                if (pathHintsSet.size >= 16) break;
                addPathHint(cp);
              }
            }
          }
          if (name === "write_file" || name === "edit_file") {
            const p = args.Path || args.path;
            if (p && typeof p === "string") {
              const cleanedPath = p.replace(/^"|"$/g, "").trim();
              if (cleanedPath) {
                touchedFilesMap.delete(cleanedPath);
                touchedFilesMap.set(cleanedPath, stepIndex);
                if (
                  currentTurn &&
                  currentTurn.filesTouched.length < 6 &&
                  !currentTurn.filesTouched.includes(cleanedPath)
                ) {
                  currentTurn.filesTouched.push(cleanedPath);
                }
              }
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
      if (currentTurn) {
        currentTurn.errorCount += 1;
        if (currentTurn.errorsDetail.length < 3) {
          const errRaw =
            (typeof rec.error === "string" && rec.error) ||
            (typeof rec.content === "string" && rec.content) ||
            (typeof rec.message === "string" && rec.message) ||
            "Tool or execution error";
          const cleanErr = errRaw.replace(/\s+/g, " ").trim();
          if (cleanErr) {
            currentTurn.errorsDetail.push(
              cleanErr.length > 160 ? cleanErr.slice(0, 157) + "..." : cleanErr
            );
          }
        }
      }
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

  const allTouchedFiles = Array.from(touchedFilesMap.keys());
  const firstPrompt = userPrompts[0] || "";
  const firstSubstantivePrompt = substantivePrompts[0] || firstPrompt;
  const activeProjectDir = inferActiveProjectDir(allTouchedFiles);
  const currentFocus = deriveCurrentFocus({
    firstSubstantivePrompt,
    substantivePrompts,
    allPrompts: userPrompts,
    activeProjectDir,
    userTurns: turns.length,
    compactions,
    fallbackTitle: firstPrompt,
  });

  const title = firstPrompt
    ? firstPrompt.length > 56
      ? firstPrompt.slice(0, 53) + "..."
      : firstPrompt
    : conversationId
      ? `Session ${conversationId.slice(0, 8)}`
      : "Untitled Conversation";

  const contextWindowTokens = inferModelContextWindow(model, settings.contextWindowTokens);
  const latestDirectiveAnswered = Boolean(
    lastAssistantSummary && lastAssistantContentStepIndex > lastUserStepIndex
  );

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
    touchedFiles: allTouchedFiles.slice(-16),
    pathHints: Array.from(pathHintsSet),
    recentUserPrompts: userPrompts.slice(-5),
    substantiveUserPrompts: substantivePrompts.slice(-8),
    substantiveAfterCompaction: substantiveAfterCompaction.slice(-6),
    firstSubstantivePrompt,
    lastAssistantSummary,
    latestDirectiveAnswered,
    activeProjectDir,
    currentFocus,
    lastCompactionStep,
  };
}

function readGitSummaryInDir(dirPath) {
  if (!dirPath || !fs.existsSync(dirPath)) return null;
  try {
    const inside = execFileSync("git", ["-c", "core.fsmonitor=false", "rev-parse", "--is-inside-work-tree"], {
      cwd: dirPath,
      encoding: "utf8",
      timeout: 2000,
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (inside !== "true") return null;

    let repoRoot = path.resolve(dirPath);
    try {
      const top = execFileSync("git", ["-c", "core.fsmonitor=false", "rev-parse", "--show-toplevel"], {
        cwd: dirPath,
        encoding: "utf8",
        timeout: 2000,
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
      if (top) repoRoot = path.resolve(top);
    } catch {}

    let branch = "HEAD";
    try {
      branch = execFileSync("git", ["-c", "core.fsmonitor=false", "symbolic-ref", "--short", "HEAD"], {
        cwd: repoRoot,
        encoding: "utf8",
        timeout: 2000,
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
    } catch {
      try {
        branch = execFileSync("git", ["-c", "core.fsmonitor=false", "rev-parse", "--abbrev-ref", "HEAD"], {
          cwd: repoRoot,
          encoding: "utf8",
          timeout: 2000,
          stdio: ["ignore", "pipe", "ignore"],
        }).trim();
      } catch {}
    }

    let status = [];
    try {
      status = execFileSync("git", ["-c", "core.fsmonitor=false", "status", "--short"], {
        cwd: repoRoot,
        encoding: "utf8",
        timeout: 2500,
        stdio: ["ignore", "pipe", "ignore"],
      })
        .replace(/\r?\n$/, "")
        .split(/\r?\n/)
        .filter((l) => l.trim().length > 0)
        .slice(0, 20);
    } catch {}

    let diffStat = [];
    try {
      diffStat = execFileSync(
        "git",
        ["--no-pager", "-c", "core.fsmonitor=false", "diff", "--no-ext-diff", "--no-textconv", "--stat"],
        {
          cwd: repoRoot,
          encoding: "utf8",
          timeout: 2500,
          stdio: ["ignore", "pipe", "ignore"],
        }
      )
        .trim()
        .split("\n")
        .filter(Boolean)
        .slice(0, 15);
    } catch {}

    let recentCommits = [];
    try {
      recentCommits = execFileSync(
        "git",
        ["--no-pager", "-c", "core.fsmonitor=false", "log", "--no-ext-diff", "--no-textconv", "-n", "3", "--oneline"],
        {
          cwd: repoRoot,
          encoding: "utf8",
          timeout: 2500,
          stdio: ["ignore", "pipe", "ignore"],
        }
      )
        .trim()
        .split("\n")
        .filter(Boolean)
        .slice(0, 3);
    } catch {}

    return {
      repoRoot,
      branch,
      status,
      diffStat,
      recentCommits,
      isClean: status.length === 0 && diffStat.length === 0,
    };
  } catch {
    return null;
  }
}

/**
 * Safe read-only git status, diff & recent commits summary for Smart Handoff.
 * Automatically discovers nested active project repositories inside a multi-project workspace.
 */
export function readGitSummary(workspace, preferredDir = "") {
  const candidates = [];
  if (preferredDir) candidates.push(path.resolve(preferredDir));
  if (workspace) candidates.push(path.resolve(workspace));
  const seen = new Set();
  for (const dir of candidates) {
    if (!dir || seen.has(dir)) continue;
    seen.add(dir);
    const info = readGitSummaryInDir(dir);
    if (info) return info;
  }
  return null;
}

export function buildCompactCommand(analysis) {
  const substantive = Array.isArray(analysis?.substantiveUserPrompts)
    ? analysis.substantiveUserPrompts
    : [];
  const rawRecent = Array.isArray(analysis?.recentUserPrompts)
    ? analysis.recentUserPrompts.filter((p) => !isLowSignalPrompt(p))
    : [];
  const pick =
    substantive[substantive.length - 1] ||
    rawRecent[rawRecent.length - 1] ||
    analysis?.currentFocus?.objective ||
    analysis?.recentUserPrompts?.[analysis.recentUserPrompts.length - 1] ||
    analysis?.title ||
    "current active implementation";
  // Redact BEFORE truncating so long secrets crossing the 72-char boundary are never leaked partially
  const redacted = redactSecrets(String(pick));
  const cleanFocus = redacted.replace(/[\r\n`]+/g, " ").trim().slice(0, 72);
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

  const rawFiles = Array.isArray(a.touchedFiles) ? a.touchedFiles : [];
  const projectFiles = rawFiles.filter((f) => !isEphemeralFilePath(f, workspace));
  const effectiveFiles = projectFiles.length > 0 ? projectFiles : rawFiles;
  const activeProjectDir =
    inferActiveProjectDir(effectiveFiles, workspace) || a.activeProjectDir || "";

  // Re-evaluate focus with workspace context so nested project detection is exact
  const substantiveList =
    Array.isArray(a.substantiveUserPrompts) && a.substantiveUserPrompts.length > 0
      ? a.substantiveUserPrompts
      : Array.isArray(a.recentUserPrompts)
        ? a.recentUserPrompts.filter((p) => !isLowSignalPrompt(p))
        : [];
  const rawFocus = deriveCurrentFocus({
    firstSubstantivePrompt: a.firstSubstantivePrompt || a.title || "",
    substantivePrompts: substantiveList,
    allPrompts: Array.isArray(a.recentUserPrompts) ? a.recentUserPrompts : [],
    activeProjectDir,
    workspace,
    userTurns: Number(a.userTurns) || 0,
    compactions: Number(a.compactions) || 0,
    fallbackTitle: a.title || "",
  });
  const focus = {
    ...rawFocus,
    objective: redactSecrets(rawFocus.objective || ""),
  };

  if (includeGoal) {
    lines.push("## 1. Current Objective");
    lines.push(`- ${focus.objective || redactSecrets(a.title || "") || "Continue ongoing task"}`);
    if (activeProjectDir && (!workspace || path.resolve(activeProjectDir) !== path.resolve(workspace))) {
      lines.push(`- Active Project: \`${activeProjectDir}\``);
    }
    if (workspace) {
      lines.push(`- Workspace: \`${workspace}\``);
    }
    if (a.lastAssistantSummary) {
      lines.push(`- Latest Completed Status: ${redactSecrets(a.lastAssistantSummary)}`);
    }
    lines.push("");
  }

  if (includeRecentRequests) {
    const postCompaction =
      focus.topicShifted &&
      Array.isArray(a.substantiveAfterCompaction) &&
      a.substantiveAfterCompaction.length > 0
        ? a.substantiveAfterCompaction
        : null;
    const sourcePrompts =
      postCompaction ||
      (substantiveList.length > 0
        ? substantiveList
        : Array.isArray(a.recentUserPrompts)
          ? a.recentUserPrompts
          : []);
    // Deduplicate while keeping latest occurrence order
    const deduped = [];
    for (const req of sourcePrompts) {
      const cleaned = unwrapNestedHandoffPrompt(req);
      if (!cleaned) continue;
      const existingIdx = deduped.indexOf(cleaned);
      if (existingIdx !== -1) deduped.splice(existingIdx, 1);
      deduped.push(cleaned);
    }
    const staleFirst = focus.topicShifted
      ? unwrapNestedHandoffPrompt(a.firstSubstantivePrompt || "")
      : "";
    const filteredDirectives =
      staleFirst && deduped.length > 1 ? deduped.filter((d) => d !== staleFirst) : deduped;
    const recentDirectives = filteredDirectives.slice(-4);
    if (recentDirectives.length > 0) {
      lines.push("## 2. Recent User Directives");
      for (const req of recentDirectives) {
        // Redact secrets BEFORE truncating so secrets straddling char 177 cannot bypass detection
        const redactedReq = redactSecrets(req);
        const trimmed = redactedReq.length > 180 ? redactedReq.slice(0, 177) + "..." : redactedReq;
        lines.push(`- ${trimmed}`);
      }
      lines.push("");
    }
  }

  if (includeFiles && effectiveFiles.length > 0) {
    lines.push("## 3. Key Modified Files");
    const baseDir = activeProjectDir || workspace || "";
    const baseResolved = baseDir ? path.resolve(baseDir) : "";
    for (const f of effectiveFiles.slice(-12)) {
      let displayPath = f;
      if (baseResolved && path.isAbsolute(f)) {
        const resolvedF = path.resolve(f);
        if (resolvedF.startsWith(baseResolved + path.sep)) {
          displayPath = path.relative(baseResolved, resolvedF);
        }
      }
      lines.push(`- \`${displayPath}\``);
    }
    lines.push("");
  }

  let gitInfo = null;
  if (includeGit && (workspace || activeProjectDir)) {
    gitInfo = readGitSummary(workspace, activeProjectDir);
    if (
      gitInfo &&
      (gitInfo.status.length > 0 ||
        gitInfo.diffStat.length > 0 ||
        (Array.isArray(gitInfo.recentCommits) && gitInfo.recentCommits.length > 0))
    ) {
      lines.push(`## 4. Workspace Git Snapshot (branch: \`${gitInfo.branch}\`)`);
      if (gitInfo.repoRoot && workspace && path.resolve(gitInfo.repoRoot) !== path.resolve(workspace)) {
        lines.push(`Repo: \`${gitInfo.repoRoot}\``);
      }
      if (gitInfo.isClean) {
        lines.push("Working tree clean (no uncommitted changes).");
      }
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
      if (Array.isArray(gitInfo.recentCommits) && gitInfo.recentCommits.length > 0) {
        gitInfo = {
          ...gitInfo,
          recentCommits: gitInfo.recentCommits.map((c) => redactSecrets(c)),
        };
        lines.push("Recent commits:");
        lines.push("```");
        lines.push(...gitInfo.recentCommits);
        lines.push("```");
      }
      lines.push("");
    }
  }

  if (customNote && customNote.trim()) {
    lines.push("## Additional Instructions");
    lines.push(redactSecrets(customNote.trim()));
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

  if (a.latestDirectiveAnswered) {
    lines.push(
      "The latest directive above was already addressed in the prior session (see Latest Completed Status and Git Snapshot). Please verify the current state briefly and ask what to tackle next without repeating completed work."
    );
  } else {
    lines.push(
      "Please inspect the modified files above first, confirm current status briefly, and continue directly from the latest directive without repeating completed work."
    );
  }

  const prompt = lines.join("\n").trim();
  const estimatedPromptTokens = Math.max(120, Math.round(prompt.length / 3.4));
  const currentTokens = Number(a.totalCtxTokens) || 0;
  const estimatedSavedTokens = Math.max(0, currentTokens - estimatedPromptTokens);

  return {
    prompt,
    estimatedPromptTokens,
    estimatedSavedTokens,
    gitInfo,
    focus,
    compactCommand: buildCompactCommand(a),
  };
}

export function hexToChatSymbol(hex, barStyle = "rounded") {
  // Pure geometric characters (zero emoji) matching barStyle
  normalizeHexColor(hex, DEFAULT_COLORS.healthy);
  if (barStyle === "dot") return "●";
  if (barStyle === "square") return "■";
  return "▰";
}

/**
 * Render a clean, zero-emoji geometric Turn Minimap strip for 0-token chat `user_markdown`.
 */
export function buildCompactChatMinimap(turns = [], maxBlocks = 14, settingsInput = {}) {
  const s = normalizeSettings(settingsInput);
  const fillChar = hexToChatSymbol(s.colors.healthy, s.barStyle);
  const emptyChar = s.barStyle === "dot" ? "○" : s.barStyle === "square" ? "□" : "▱";
  if (!Array.isArray(turns) || turns.length === 0) return `[${emptyChar.repeat(6)}]`;

  let slice = turns;
  let prefix = "";
  if (turns.length > maxBlocks) {
    slice = turns.slice(-maxBlocks);
    prefix = "…";
  }
  const tokens = [];
  for (const t of slice) {
    if (t.hadCompactionBefore) tokens.push("|");
    tokens.push(t.band === "healthy" ? emptyChar : fillChar);
    if (t.hadCompactionDuring) tokens.push("|");
  }
  return `[${prefix}${tokens.join("")}]`;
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
    this.annotationsDirs = Array.isArray(options.annotationsDirs)
      ? options.annotationsDirs
      : process.env.CONTEXT_DOCK_ANNOTATIONS_DIR
        ? [process.env.CONTEXT_DOCK_ANNOTATIONS_DIR]
        : this.brainDirs.map((b) => path.join(path.dirname(b), "annotations"));
    this.projectsDirs = Array.isArray(options.projectsDirs)
      ? options.projectsDirs
      : process.env.CONTEXT_DOCK_PROJECTS_DIR
        ? [process.env.CONTEXT_DOCK_PROJECTS_DIR]
        : [path.join(os.homedir(), ".gemini", "config", "projects")];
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
    const settingsPath = this.getSettingsPath();
    const before = readJsonStrict(settingsPath);
    if (before.status === "unreadable") {
      throw new Error(`Cannot read settings "${settingsPath}" (${before.errorCode}: ${before.error}). Refusing to overwrite.`);
    }
    if (before.status === "corrupted") {
      backupCorruptedJson(this.dataDir, settingsPath, before.rawText, "settings");
    }
    const current = normalizeSettings(before.status === "ok" ? before.data : {});
    const mergedColors =
      patch && patch.colors && typeof patch.colors === "object"
        ? { ...current.colors, ...patch.colors }
        : current.colors;
    const merged = normalizeSettings({ ...current, ...patch, colors: mergedColors });
    atomicWriteJson(settingsPath, merged, { mode: 0o600, dirMode: 0o700 });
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

  readAnnotationsIndex() {
    const annotationsMap = new Map();
    const sideQuestionIds = new Set();
    for (const dir of this.annotationsDirs) {
      if (!dir || !fs.existsSync(dir)) continue;
      let files;
      try {
        files = fs.readdirSync(dir);
      } catch {
        continue;
      }
      for (const f of files) {
        if (!f.endsWith(".pbtxt")) continue;
        const cid = f.slice(0, -6);
        if (!cid || annotationsMap.has(cid)) continue;
        try {
          const raw = fs.readFileSync(path.join(dir, f), "utf8");
          const parsed = parsePbtxtAnnotation(raw);
          annotationsMap.set(cid, parsed);
          for (const sqId of parsed.sideQuestionIds) {
            sideQuestionIds.add(sqId);
          }
        } catch {}
      }
    }
    return { annotationsMap, sideQuestionIds };
  }

  collectSubagentIds() {
    const subagentIds = new Set();
    for (const root of this.brainDirs) {
      if (!root || !fs.existsSync(root)) continue;
      let dirs;
      try {
        dirs = fs.readdirSync(root, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const d of dirs) {
        if (!d.isDirectory()) continue;
        const subDir = path.join(root, d.name, ".system_generated", "subagents");
        if (!fs.existsSync(subDir)) continue;
        try {
          for (const sf of fs.readdirSync(subDir)) {
            if (sf.endsWith(".json")) {
              subagentIds.add(sf.slice(0, -5));
            }
          }
        } catch {}
      }
    }
    return subagentIds;
  }

  collectEnvironmentMetadata() {
    const projectsIndex = loadProjectsIndex(this.projectsDirs);
    const { annotationsMap, sideQuestionIds } = this.readAnnotationsIndex();
    const subagentIds = this.collectSubagentIds();
    return { projectsIndex, annotationsMap, sideQuestionIds, subagentIds };
  }

  extractRootsWorkspaces(mcpRoots = []) {
    const paths = [];
    if (!Array.isArray(mcpRoots)) return paths;
    for (const r of mcpRoots) {
      const uri = typeof r === "string" ? r : r?.uri;
      if (!uri) continue;
      const p = uri.startsWith("file://") ? fileUriToPath(uri) : path.resolve(uri);
      if (p && fs.existsSync(p) && !paths.includes(p)) {
        paths.push(p);
      }
    }
    return paths;
  }

  peekTranscriptPathHints(transcriptPath, projectsIndex = null) {
    if (!transcriptPath || !fs.existsSync(transcriptPath)) return [];
    const hints = [];
    const seen = new Set();
    let fd = -1;
    try {
      const stat = fs.statSync(transcriptPath);
      if (stat.size <= 0) return [];
      fd = fs.openSync(transcriptPath, "r");
      const headSize = Math.min(stat.size, 131072);
      const headBuf = Buffer.allocUnsafe(headSize);
      fs.readSync(fd, headBuf, 0, headSize, 0);
      let text = headBuf.toString("utf8");
      if (stat.size > headSize) {
        const tailSize = Math.min(stat.size - headSize, 65536);
        const tailBuf = Buffer.allocUnsafe(tailSize);
        fs.readSync(fd, tailBuf, 0, tailSize, stat.size - tailSize);
        text += "\n" + tailBuf.toString("utf8");
      }

      // 1. Direct longest-first match against registered project folders (handles spaces like "WordPress Sites")
      const matchers = projectsIndex?.folderMatchers || [];
      if (matchers.length > 0) {
        const normText = text.replace(/\\\\/g, "/");
        const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const validFolders = matchers.filter((m) => m.folderPath && m.folderPath.length >= 4);
        if (validFolders.length > 0) {
          const re = new RegExp(
            "(" + validFolders.map((m) => esc(m.folderPath.replace(/\\/g, "/"))).join("|") + ")(?=[/\\\\\"'\\s),:;\\]`]|$)",
            "g"
          );
          const counts = new Map();
          for (const m of normText.matchAll(re)) {
            const fp = m[1];
            counts.set(fp, (counts.get(fp) || 0) + 1);
          }
          const ranked = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
          for (const [fp] of ranked.slice(0, 6)) {
            if (!seen.has(fp)) {
              seen.add(fp);
              hints.push(fp);
            }
          }
        }
      }

      // 2. Fallback: extract real absolute paths (skip short relative web/doc paths like /docs/...)
      for (const m of text.matchAll(/(?:\/(?:Users|home|workspace|workspaces|var|opt|srv|Volumes|mnt|Projects|tmp)\/[^\s"\\<>|*?`']{2,}|[A-Za-z]:\\[^\s"<>|*?`']{2,})/g)) {
        const candidate = m[0].replace(/[.,;:)\]]+$/, "");
        if (!candidate || seen.has(candidate) || isSystemPathHint(candidate)) continue;
        seen.add(candidate);
        hints.push(candidate);
        if (hints.length >= 18) break;
      }
    } catch {
      return [];
    } finally {
      if (fd >= 0) {
        try {
          fs.closeSync(fd);
        } catch {}
      }
    }
    return hints;
  }

  inferProjectInfo({
    projectId = "",
    workspace = "",
    touchedFiles = [],
    pathHints = [],
    projectsIndex = null,
  } = {}) {
    const idx = projectsIndex || loadProjectsIndex(this.projectsDirs);
    if (projectId && idx.byId.has(projectId)) {
      const p = idx.byId.get(projectId);
      return {
        projectId: p.id,
        projectName: p.name,
        isSidecar: p.isSidecar,
        workspace: workspace || p.folders[0] || "",
      };
    }

    if (workspace) {
      const matched = matchProjectByPath(idx, workspace);
      if (matched) {
        return {
          projectId: matched.id,
          projectName: matched.name,
          isSidecar: matched.isSidecar,
          workspace: path.resolve(workspace),
        };
      }
    }

    // Infer from touched files (most recent first) and tool path hints
    const votes = new Map();
    const scorePath = (rawPath, weight) => {
      if (!rawPath || typeof rawPath !== "string" || isSystemPathHint(rawPath)) return;
      const matched = matchProjectByPath(idx, rawPath);
      if (!matched) return;
      const key = matched.id || matched.folderPath;
      const prev = votes.get(key) || { matched, score: 0 };
      prev.score += weight;
      votes.set(key, prev);
    };

    const files = Array.isArray(touchedFiles) ? touchedFiles : [];
    for (let i = 0; i < files.length; i++) {
      scorePath(files[i], i + 2);
    }
    const hints = Array.isArray(pathHints) ? pathHints : [];
    for (let i = 0; i < hints.length; i++) {
      scorePath(hints[i], 1);
    }

    let best = null;
    for (const v of votes.values()) {
      if (!best || v.score > best.score) best = v;
    }
    if (best) {
      return {
        projectId: best.matched.id,
        projectName: best.matched.name,
        isSidecar: best.matched.isSidecar,
        workspace: workspace || best.matched.folderPath || "",
      };
    }

    if (workspace) {
      const resolvedWs = path.resolve(workspace);
      let dirForName = resolvedWs;
      try {
        if (fs.existsSync(resolvedWs) && fs.statSync(resolvedWs).isFile()) {
          dirForName = path.dirname(resolvedWs);
        }
      } catch {}
      const candidateName = path.basename(dirForName);
      const safeName = /\.[a-z0-9]{1,8}$/i.test(candidateName)
        ? path.basename(path.dirname(dirForName))
        : candidateName;
      return {
        projectId: "",
        projectName: safeName || "",
        isSidecar: isScratchWorkspacePath(dirForName),
        workspace: dirForName,
      };
    }

    return { projectId: "", projectName: "", isSidecar: false, workspace: "" };
  }

  recordSessionActivity({
    conversationId = "",
    transcriptPath = "",
    workspace = "",
    projectId = "",
  } = {}) {
    if (!conversationId && !transcriptPath && !workspace) return null;
    const sessionPath = this.getActiveSessionPath();
    const before = readJsonStrict(sessionPath);
    if (before.status === "unreadable") {
      return null;
    }
    if (before.status === "corrupted") {
      backupCorruptedJson(this.dataDir, sessionPath, before.rawText, "session");
    }
    const state =
      before.status === "ok" && before.data
        ? {
            active: before.data.active || null,
            sessions: before.data.sessions && typeof before.data.sessions === "object" ? before.data.sessions : {},
          }
        : { active: null, sessions: {} };
    const now = new Date().toISOString();
    const prev = conversationId && state.sessions[conversationId] ? state.sessions[conversationId] : {};
    const effectiveProjectId = projectId || prev.projectId || process.env.ANTIGRAVITY_PROJECT_ID || "";
    const effectiveWorkspace = workspace || prev.workspace || "";

    const projectsIndex = loadProjectsIndex(this.projectsDirs);
    const projInfo = this.inferProjectInfo({
      projectId: effectiveProjectId,
      workspace: effectiveWorkspace,
      projectsIndex,
    });
    const subagentIds = conversationId ? this.collectSubagentIds() : new Set();
    const isSubagent = Boolean(conversationId && subagentIds.has(conversationId));
    const isBackground = Boolean(
      isSubagent || projInfo.isSidecar || isScratchWorkspacePath(effectiveWorkspace)
    );

    const entry = {
      conversationId: conversationId || prev.conversationId || "",
      transcriptPath: transcriptPath || prev.transcriptPath || "",
      workspace: effectiveWorkspace || projInfo.workspace || "",
      projectId: projInfo.projectId || effectiveProjectId || "",
      projectName: projInfo.projectName || prev.projectName || "",
      isBackground,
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

    // Never let background sidecar automations or subagents hijack the user's active conversation
    const prevActiveBg = Boolean(
      state.active?.isBackground || isScratchWorkspacePath(state.active?.workspace || "")
    );
    if (!isBackground || !state.active || prevActiveBg) {
      state.active = entry;
    }

    atomicWriteJson(this.getActiveSessionPath(), state);
    return entry;
  }

  _isPathInsideAnyBrainDir(candidatePath, { requireTranscriptFile = false } = {}) {
    if (typeof candidatePath !== "string" || !candidatePath.trim()) return false;
    let realCand;
    try {
      realCand = fs.realpathSync(candidatePath);
    } catch {
      return false;
    }
    if (requireTranscriptFile && path.basename(realCand) !== "transcript.jsonl") {
      return false;
    }
    for (const root of this.brainDirs) {
      if (!root) continue;
      let realRoot;
      try {
        realRoot = fs.realpathSync(root);
      } catch {
        continue;
      }
      const rel = path.relative(realRoot, realCand);
      if (rel && !rel.startsWith("..") && !path.isAbsolute(rel)) {
        return true;
      }
    }
    return false;
  }

  findTranscriptByConversationId(conversationId) {
    if (!isSafeConversationId(conversationId)) return "";
    const tracked = this.getActiveSessionData().sessions?.[conversationId];
    if (
      tracked?.transcriptPath &&
      this._isPathInsideAnyBrainDir(tracked.transcriptPath, { requireTranscriptFile: true })
    ) {
      return tracked.transcriptPath;
    }
    for (const root of this.brainDirs) {
      const candidate = path.join(root, conversationId, ".system_generated", "logs", "transcript.jsonl");
      if (this._isPathInsideAnyBrainDir(candidate, { requireTranscriptFile: true })) {
        return candidate;
      }
    }
    return "";
  }

  resolveWorkspace(explicitWorkspace = "", mcpRoots = [], conversationId = "") {
    if (explicitWorkspace && fs.existsSync(explicitWorkspace)) {
      return path.resolve(explicitWorkspace);
    }
    const rootPaths = this.extractRootsWorkspaces(mcpRoots);
    if (rootPaths.length > 0) return rootPaths[0];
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

  gatherSessionCandidates(trackedState, envMeta) {
    const { projectsIndex, annotationsMap, sideQuestionIds, subagentIds } = envMeta;
    const candidates = new Map();

    const addCandidate = (cid, tp, trackedInfo = null) => {
      if (!isSafeConversationId(cid) || !tp) return;
      if (!this._isPathInsideAnyBrainDir(tp, { requireTranscriptFile: true })) return;
      let st;
      try {
        st = fs.statSync(tp);
      } catch {
        return;
      }
      const ann = annotationsMap.get(cid) || null;
      const hookTimeMs = trackedInfo?.updatedAt ? Date.parse(trackedInfo.updatedAt) || 0 : 0;
      const viewTimeMs = ann?.lastUserViewMs || 0;
      const isSubagent = subagentIds.has(cid);
      const isSideQuestion = sideQuestionIds.has(cid);
      const isArchived = Boolean(ann?.archived);
      const isPinned = Boolean(ann?.pinned);

      const projInfo = this.inferProjectInfo({
        projectId: trackedInfo?.projectId || "",
        workspace: trackedInfo?.workspace || "",
        projectsIndex,
      });

      const isSidecar = Boolean(
        projInfo.isSidecar || trackedInfo?.isBackground || isScratchWorkspacePath(trackedInfo?.workspace || "")
      );
      // Background tasks do not compete with interactive focus unless the user explicitly viewed them
      const isBackground = Boolean(
        isSubagent || isSideQuestion || (isSidecar && viewTimeMs === 0)
      );

      candidates.set(cid, {
        conversationId: cid,
        transcriptPath: tp,
        workspace: trackedInfo?.workspace || projInfo.workspace || "",
        projectId: projInfo.projectId || trackedInfo?.projectId || "",
        projectName: projInfo.projectName || trackedInfo?.projectName || "",
        officialTitle: ann?.title || "",
        isPinned,
        isArchived,
        isSubagent,
        isSideQuestion,
        isSidecar,
        isBackground,
        mtimeMs: st.mtimeMs,
        viewTimeMs,
        hookTimeMs,
        focusTimeMs: isBackground ? 0 : Math.max(viewTimeMs, hookTimeMs),
        activityMs: Math.max(viewTimeMs, hookTimeMs, st.mtimeMs),
      });
    };

    // 1. Tracked sessions
    for (const [cid, info] of Object.entries(trackedState.sessions || {})) {
      const tp = info.transcriptPath || this.findTranscriptByConversationId(cid);
      if (tp) addCandidate(cid, tp, info);
    }

    // 2. Conversations with annotations (ensures recently viewed older threads are always included)
    for (const cid of annotationsMap.keys()) {
      if (candidates.has(cid)) continue;
      const tp = this.findTranscriptByConversationId(cid);
      if (tp) addCandidate(cid, tp, trackedState.sessions?.[cid] || null);
    }

    // 3. Scan local brain directories
    for (const root of this.brainDirs) {
      if (!root || !fs.existsSync(root)) continue;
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
        addCandidate(cid, tp, trackedState.sessions?.[cid] || null);
      }
    }

    return candidates;
  }

  enrichAnalysis(analysis, resolvedMeta = {}, envMeta = null) {
    const meta = envMeta || this.collectEnvironmentMetadata();
    const cid = analysis?.conversationId || resolvedMeta.conversationId || "";
    const ann = cid ? meta.annotationsMap.get(cid) : null;
    const projInfo = this.inferProjectInfo({
      projectId: resolvedMeta.projectId || "",
      workspace: resolvedMeta.workspace || "",
      touchedFiles: analysis?.touchedFiles || [],
      pathHints: analysis?.pathHints || [],
      projectsIndex: meta.projectsIndex,
    });
    const officialTitle = resolvedMeta.officialTitle || ann?.title || "";
    const isSubagent = Boolean(resolvedMeta.isSubagent || (cid && meta.subagentIds.has(cid)));
    const isSideQuestion = Boolean(
      resolvedMeta.isSideQuestion || (cid && meta.sideQuestionIds.has(cid))
    );
    const isSidecar = Boolean(resolvedMeta.isSidecar || projInfo.isSidecar);
    const viewTimeMs = ann?.lastUserViewMs || resolvedMeta.viewTimeMs || 0;
    const isBackground = Boolean(
      isSubagent || isSideQuestion || (isSidecar && viewTimeMs === 0)
    );
    const effectiveTitle = officialTitle || analysis.title || "Untitled Conversation";

    return {
      ...analysis,
      officialTitle,
      title: effectiveTitle,
      projectId: projInfo.projectId || resolvedMeta.projectId || "",
      projectName: projInfo.projectName || resolvedMeta.projectName || "",
      workspace: resolvedMeta.workspace || projInfo.workspace || "",
      isPinned: Boolean(ann?.pinned || resolvedMeta.isPinned),
      isArchived: Boolean(ann?.archived || resolvedMeta.isArchived),
      isSubagent,
      isSideQuestion,
      isSidecar,
      isBackground,
      lastUserViewAt: viewTimeMs > 0 ? new Date(viewTimeMs).toISOString() : null,
      selectionReason: resolvedMeta.selectionReason || "",
    };
  }

  listRecentConversations(limit = 20, settingsInput = null, options = {}) {
    const settings = settingsInput ? normalizeSettings(settingsInput) : this.getSettings();
    const trackedState = this.getActiveSessionData();
    const envMeta = options.envMeta || this.collectEnvironmentMetadata();
    const candidates = this.gatherSessionCandidates(trackedState, envMeta);

    const all = Array.from(candidates.values());
    const interactive = [];
    const background = [];
    for (const c of all) {
      if (c.isArchived) continue;
      if (c.isBackground) background.push(c);
      else interactive.push(c);
    }

    const maxInteractiveViewMs = interactive.reduce((mx, c) => Math.max(mx, c.viewTimeMs || 0), 0);
    const effectiveFocusMs = (c) => {
      if (c.isBackground) return 0;
      if (c.viewTimeMs > 0 && c.viewTimeMs < maxInteractiveViewMs) {
        return c.viewTimeMs;
      }
      return Math.max(c.viewTimeMs || 0, c.hookTimeMs || 0);
    };

    // Prioritize interactive conversations so subagents/automations never crowd out user threads
    interactive.sort(
      (a, b) => (effectiveFocusMs(b) - effectiveFocusMs(a)) || (b.activityMs - a.activityMs)
    );
    background.sort((a, b) => b.activityMs - a.activityMs);

    const maxInteractive = Math.max(1, limit);
    const pickedInteractive = interactive.slice(0, maxInteractive);
    if (
      options.activeConversationId &&
      !pickedInteractive.some((c) => c.conversationId === options.activeConversationId)
    ) {
      const activeCand = candidates.get(options.activeConversationId);
      if (activeCand && !activeCand.isArchived) {
        pickedInteractive.unshift(activeCand);
      }
    }
    const includeBackground = options.includeBackground !== false;
    const maxBg = includeBackground ? Math.min(8, Math.max(3, Math.floor(maxInteractive / 3))) : 0;
    const picked = includeBackground
      ? [...pickedInteractive, ...background.slice(0, maxBg)]
      : pickedInteractive;

    const autoActiveCid =
      options.activeConversationId ||
      pickedInteractive[0]?.conversationId ||
      trackedState.active?.conversationId ||
      picked[0]?.conversationId ||
      "";

    return picked.map((c) => {
      const rawAnalysis = analyzeTranscript(c.transcriptPath, c.conversationId, settings);
      const a = this.enrichAnalysis(rawAnalysis, c, envMeta);
      return {
        conversationId: c.conversationId,
        transcriptPath: c.transcriptPath,
        workspace: a.workspace,
        projectId: a.projectId,
        projectName: a.projectName,
        officialTitle: a.officialTitle,
        title: a.title,
        score: a.score,
        band: a.band,
        totalCtxTokens: a.totalCtxTokens,
        peakCtxTokens: a.peakCtxTokens,
        userTurns: a.userTurns,
        compactions: a.compactions,
        errorCount: a.errorCount,
        lastUpdatedAt: a.lastUpdatedAt,
        lastUserViewAt: a.lastUserViewAt,
        isPinned: a.isPinned,
        isBackground: a.isBackground,
        isSubagent: a.isSubagent,
        isSideQuestion: a.isSideQuestion,
        isSidecar: a.isSidecar,
        isActive: c.conversationId === autoActiveCid,
      };
    });
  }

  resolveCurrentConversation(
    explicitConversationId = "",
    settingsInput = null,
    mcpRoots = [],
    options = {}
  ) {
    const settings = settingsInput ? normalizeSettings(settingsInput) : this.getSettings();
    const tracked = this.getActiveSessionData();
    const envMeta = options.envMeta || this.collectEnvironmentMetadata();
    const candidates = this.gatherSessionCandidates(tracked, envMeta);

    const rootPaths = this.extractRootsWorkspaces(mcpRoots);
    let currentRootProject = null;
    if (rootPaths.length > 0) {
      const matched = matchProjectByPath(envMeta.projectsIndex, rootPaths[0]);
      currentRootProject = matched
        ? { id: matched.id, name: matched.name, folderPath: matched.folderPath }
        : { id: "", name: path.basename(rootPaths[0]), folderPath: rootPaths[0] };
    }

    const resolveById = (cid, reason, hostArtifactsDir = "", allowMissingTranscript = false) => {
      if (!isSafeConversationId(cid)) return null;
      const existing = candidates.get(cid);
      if (existing) {
        return {
          ...existing,
          selectionReason: reason,
          currentRootProject,
        };
      }
      const safeArtifactDir =
        hostArtifactsDir && this._isPathInsideAnyBrainDir(hostArtifactsDir) ? hostArtifactsDir : "";
      const artifactCandidate = safeArtifactDir
        ? path.join(safeArtifactDir, ".system_generated", "logs", "transcript.jsonl")
        : "";
      const artifactTp =
        artifactCandidate && this._isPathInsideAnyBrainDir(artifactCandidate, { requireTranscriptFile: true })
          ? artifactCandidate
          : "";
      const tp = artifactTp || this.findTranscriptByConversationId(cid);
      if (tp || allowMissingTranscript) {
        const ann = envMeta.annotationsMap.get(cid);
        const trackedEntry = tracked.sessions?.[cid] || null;
        return {
          conversationId: cid,
          transcriptPath: tp || "",
          workspace: trackedEntry?.workspace || "",
          projectId: trackedEntry?.projectId || "",
          projectName: trackedEntry?.projectName || "",
          officialTitle: ann?.title || "",
          isPinned: Boolean(ann?.pinned),
          isBackground: false,
          selectionReason: reason,
          currentRootProject,
        };
      }
      return null;
    };

    // 1. Explicit conversationId always wins (user switched manually or /context passed an ID)
    if (explicitConversationId) {
      const explicitMatch = resolveById(
        explicitConversationId,
        "explicit",
        options.hostConversationId === explicitConversationId ? options.hostArtifactsDir || "" : "",
        false
      );
      if (explicitMatch) return explicitMatch;
    }

    // 2. Host-authoritative owning conversation (e.g. Antigravity extra._meta["antigravity.google/conversation_id"])
    const hostCid = String(options.hostConversationId || "").trim();
    if (hostCid) {
      const hostMatch = resolveById(hostCid, "host_context", options.hostArtifactsDir || "", true);
      if (hostMatch) return hostMatch;
    }

    const allCandidates = Array.from(candidates.values()).filter((c) => !c.isArchived);
    const interactiveCandidates = allCandidates.filter((c) => !c.isBackground);
    const pool = interactiveCandidates.length > 0 ? interactiveCandidates : allCandidates;

    if (pool.length === 0) {
      return {
        conversationId: "",
        transcriptPath: "",
        workspace: rootPaths[0] || "",
        projectId: currentRootProject?.id || "",
        projectName: currentRootProject?.name || "",
        officialTitle: "",
        isPinned: false,
        isBackground: false,
        selectionReason: "none",
        currentRootProject,
      };
    }

    // Prevent a background-running interactive chat's Hook timestamps from overriding a conversation
    // that the user explicitly viewed more recently in the Antigravity UI.
    const maxPoolViewMs = pool.reduce((mx, c) => Math.max(mx, c.viewTimeMs || 0), 0);
    const effectiveFocusMs = (c) => {
      if (c.isBackground) return 0;
      if (c.viewTimeMs > 0 && c.viewTimeMs < maxPoolViewMs) {
        return c.viewTimeMs;
      }
      return Math.max(c.viewTimeMs || 0, c.hookTimeMs || 0);
    };

    // Lazy-infer project for top candidates lacking tracked workspace when mcpRoots scoping applies
    const sortedByFocus = [...pool].sort(
      (a, b) => (effectiveFocusMs(b) - effectiveFocusMs(a)) || (b.mtimeMs - a.mtimeMs)
    );

    if (rootPaths.length > 0) {
      const topSlice = sortedByFocus.slice(0, 15);
      for (const c of topSlice) {
        if (!c.projectId && !c.workspace) {
          const hints = this.peekTranscriptPathHints(c.transcriptPath, envMeta.projectsIndex);
          const inferred = this.inferProjectInfo({
            pathHints: hints,
            projectsIndex: envMeta.projectsIndex,
          });
          if (inferred.projectId || inferred.workspace) {
            c.projectId = inferred.projectId;
            c.projectName = inferred.projectName;
            c.workspace = inferred.workspace;
            c.isSidecar = inferred.isSidecar;
            if (inferred.isSidecar && c.viewTimeMs === 0) {
              c.isBackground = true;
            }
          }
        }
      }

      const matchesRoot = (c) => {
        if (c.isBackground) return false;
        if (currentRootProject?.id && c.projectId) {
          return c.projectId === currentRootProject.id;
        }
        if (c.workspace) {
          const cw = path.resolve(c.workspace);
          return rootPaths.some((rp) => {
            const matchedRoot = matchProjectByPath(envMeta.projectsIndex, rp);
            const matchedCand = matchProjectByPath(envMeta.projectsIndex, cw);
            if (matchedRoot?.id && matchedCand?.id) return matchedRoot.id === matchedCand.id;
            return cw === rp;
          });
        }
        return false;
      };

      const sameProject = topSlice.filter(matchesRoot);
      if (sameProject.length > 0) {
        const best = sameProject[0];
        const reason =
          best.viewTimeMs >= best.hookTimeMs && best.viewTimeMs > 0
            ? "workspace_viewed"
            : best.hookTimeMs > 0
              ? "workspace_active"
              : "workspace_recent";
        return { ...best, selectionReason: reason, currentRootProject };
      }
    }

    // Filter out any newly detected unviewed sidecars from peek
    const cleanSorted = sortedByFocus.filter((c) => !c.isBackground);
    const chosen = cleanSorted[0] || sortedByFocus[0];
    let reason = "recent";
    if (chosen.viewTimeMs > 0 && chosen.viewTimeMs >= chosen.hookTimeMs) {
      reason = "viewed";
    } else if (chosen.hookTimeMs > 0) {
      reason = "active_hook";
    } else if (
      tracked.active?.conversationId &&
      !tracked.active.isBackground &&
      tracked.active.transcriptPath &&
      fs.existsSync(tracked.active.transcriptPath)
    ) {
      const activeCand = candidates.get(tracked.active.conversationId);
      if (activeCand && !activeCand.isBackground) {
        return { ...activeCand, selectionReason: "active_hook", currentRootProject };
      }
    }

    return { ...chosen, selectionReason: reason, currentRootProject };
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
    const projectId =
      payload.projectId || payload.project_id || process.env.ANTIGRAVITY_PROJECT_ID || "";

    // Always keep active session tracking fresh (background automations never hijack active focus)
    if (conversationId || transcriptPath || workspace) {
      this.recordSessionActivity({ conversationId, transcriptPath, workspace, projectId });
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

    const hookStatePath = this.getHookStatePath();
    const hookBefore = readJsonStrict(hookStatePath);
    if (hookBefore.status === "unreadable") {
      return {};
    }
    if (hookBefore.status === "corrupted") {
      backupCorruptedJson(this.dataDir, hookStatePath, hookBefore.rawText, "hook_state");
    }
    const hookState =
      hookBefore.status === "ok" && hookBefore.data
        ? hookBefore.data
        : { conversations: {} };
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
        label: "Healthy",
        advice: "Context is crisp and focused.",
      },
      drifting: {
        label: "Drifting",
        advice: "Context is growing — run `/context` to inspect top token consumers.",
      },
      fatigued: {
        label: "Fatigued",
        advice: "Attention dilution rising — consider `/compact` or `/handoff` soon.",
      },
      rot: {
        label: "Context Rot",
        advice: "High drift risk — run `/handoff` to launch a clean conversation in one click.",
      },
    }[analysis.band];

    const minimap = buildCompactChatMinimap(analysis.turns, 12, settings);
    const mdLines = [
      `> **Context Dock** · \`${analysis.score}/100\` **${bandMeta.label}** · \`${formatTokensCompact(
        analysis.totalCtxTokens
      )}\` tok · ${analysis.userTurns} turns · ${analysis.compactions} compactions`,
      `> \`${minimap}\` — ${bandMeta.advice}`,
    ];
    if (isWelcome) {
      mdLines.push(
        `> *First-time tip:* Open **Context Dock** in the side panel for the 3-step guide, or visit **Plugins → Context Dock** to switch Chat / Sidebar display & alert triggers.`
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
