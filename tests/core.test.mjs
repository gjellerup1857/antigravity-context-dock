import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  ContextDockManager,
  DEFAULT_COLORS,
  DEFAULT_SETTINGS,
  analyzeTranscript,
  buildCompactChatMinimap,
  buildCompactCommand,
  buildHandoffDraft,
  decodePbtxtString,
  extractAssistantSummary,
  hexToChatSymbol,
  isLowSignalPrompt,
  isSafeConversationId,
  loadProjectsIndex,
  matchProjectByPath,
  normalizeSettings,
  parsePbtxtAnnotation,
  redactSecrets,
} from "../server/core.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function mkTmpDir(prefix = "cd-test-") {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeJsonl(filePath, records) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const lines = records.map((r) => (typeof r === "string" ? r : JSON.stringify(r)));
  fs.writeFileSync(filePath, lines.join("\n") + "\n", "utf8");
}

function runHook(scriptRelPath, payload, envExtra = {}) {
  const scriptPath = path.join(ROOT, scriptRelPath);
  const out = execFileSync(process.execPath, [scriptPath], {
    input: JSON.stringify(payload),
    encoding: "utf8",
    env: { ...process.env, ...envExtra },
    timeout: 5000,
  });
  return JSON.parse(out.trim());
}

test("1. analyzeTranscript parses real Antigravity JSONL with compactions, culprits, and bands", () => {
  const tmp = mkTmpDir();
  const tp = path.join(tmp, "transcript.jsonl");
  writeJsonl(tp, [
    {
      step_index: 0,
      type: "USER_INPUT",
      created_at: "2026-12-02T01:00:00Z",
      content: "<USER_REQUEST>\nRefactor payment gateway retry queue\n</USER_REQUEST>",
    },
    {
      step_index: 1,
      type: "PLANNER_RESPONSE",
      created_at: "2026-12-02T01:00:02Z",
      model: "gemini-4-neon-xhigh",
      input_tokens: 32000,
      cache_read_tokens: 0,
      output_tokens: 900,
      tool_calls: [{ name: "read_file", args: { Path: "/repo/src/payment.ts" } }],
    },
    {
      step_index: 2,
      type: "USER_INPUT",
      created_at: "2026-12-02T01:05:00Z",
      content: "<USER_REQUEST>\nRun full test log dump\n</USER_REQUEST>",
    },
    {
      step_index: 3,
      type: "PLANNER_RESPONSE",
      created_at: "2026-12-02T01:05:03Z",
      model: "gemini-4-neon-xhigh",
      input_tokens: 15000,
      cache_read_tokens: 145000,
      output_tokens: 1200,
      tool_calls: [
        { name: "run_command", args: { CommandLine: "npm test -- --verbose" } },
        { name: "edit_file", args: { Path: "/repo/src/payment.ts" } },
      ],
    },
    {
      step_index: 4,
      type: "ERROR_MESSAGE",
      created_at: "2026-12-02T01:06:00Z",
      error: "timeout",
    },
    {
      step_index: 5,
      type: "CHECKPOINT",
      created_at: "2026-12-02T01:10:00Z",
      input_tokens: 12000,
      cache_read_tokens: 410000,
      content: "# Resuming from a compaction\nSummary...",
    },
    {
      step_index: 6,
      type: "USER_INPUT",
      created_at: "2026-12-02T01:12:00Z",
      content: "<USER_REQUEST>\nNow deploy and check logs\n</USER_REQUEST>",
    },
    {
      step_index: 7,
      type: "PLANNER_RESPONSE",
      created_at: "2026-12-02T01:12:04Z",
      model: "gemini-4-neon-xhigh",
      input_tokens: 18000,
      cache_read_tokens: 405000,
      output_tokens: 1100,
      tool_calls: [{ name: "write_file", args: { Path: "/repo/src/retry.ts" } }],
    },
  ]);

  const res = analyzeTranscript(tp, "conv-001", DEFAULT_SETTINGS);
  assert.equal(res.exists, true);
  assert.equal(res.title, "Refactor payment gateway retry queue");
  assert.equal(res.userTurns, 3);
  assert.equal(res.plannerSteps, 3);
  assert.equal(res.compactions, 1);
  assert.equal(res.errorCount, 1);
  assert.equal(res.totalCtxTokens, 423000);
  assert.equal(res.peakCtxTokens, 423000);
  assert.equal(res.band, "rot");
  assert.ok(res.score < 50);
  assert.equal(res.turns[0].band, "healthy");
  assert.equal(res.turns[1].band, "drifting");
  assert.equal(res.turns[1].hadCompactionDuring, true);
  assert.equal(res.turns[2].band, "rot");
  assert.ok(res.topCulprits.length >= 1);
  assert.equal(res.topCulprits[0].toolName, "read_file");
  assert.deepEqual(res.touchedFiles, ["/repo/src/payment.ts", "/repo/src/retry.ts"]);
});

test("2. analyzeTranscript handles missing file and malformed JSONL gracefully", () => {
  const missing = analyzeTranscript("/nonexistent/path/transcript.jsonl", "conv-empty");
  assert.equal(missing.exists, false);
  assert.equal(missing.score, 100);
  assert.equal(missing.band, "healthy");

  const tmp = mkTmpDir();
  const broken = path.join(tmp, "broken.jsonl");
  writeJsonl(broken, [
    "{not-valid-json",
    "",
    { step_index: 0, type: "USER_INPUT", content: "Hello" },
  ]);
  const res = analyzeTranscript(broken, "conv-broken");
  assert.equal(res.exists, true);
  assert.equal(res.userTurns, 1);
  assert.equal(res.score, 100);
  assert.equal(res.band, "healthy");
});

test("3. Settings normalization & persistence enforce safe thresholds", () => {
  const tmp = mkTmpDir();
  const mgr = new ContextDockManager({ dataDir: tmp });
  assert.deepEqual(mgr.getSettings(), DEFAULT_SETTINGS);

  const saved = mgr.saveSettings({
    displayMode: "chat_only",
    chatTrigger: "every_turn",
    minimapOrientation: "vertical",
    warnTokens: 200000,
    orangeTokens: 150000, // inverted on purpose
    redTokens: 100000, // inverted on purpose
    onboardingCompleted: true,
    locale: "zh-TW",
  });
  assert.equal(saved.displayMode, "chat_only");
  assert.equal(saved.chatTrigger, "every_turn");
  assert.equal(saved.minimapOrientation, "vertical");
  assert.ok(saved.warnTokens < saved.orangeTokens);
  assert.ok(saved.orangeTokens < saved.redTokens);
  assert.equal(saved.onboardingCompleted, true);
  assert.deepEqual(mgr.getSettings(), saved);

  const normalizedInvalid = normalizeSettings({ displayMode: "invalid", chatTrigger: "nope" });
  assert.equal(normalizedInvalid.displayMode, "both");
  assert.equal(normalizedInvalid.chatTrigger, "threshold");
});

test("4. Bundled health-hook.mjs emits 0-token user_markdown with strict anti-spam", () => {
  const tmp = mkTmpDir();
  const dataDir = path.join(tmp, "data");
  const tp = path.join(tmp, "transcript.jsonl");
  writeJsonl(tp, [
    { step_index: 0, type: "USER_INPUT", content: "Start API work" },
    { step_index: 1, type: "PLANNER_RESPONSE", input_tokens: 40000, cache_read_tokens: 0 },
  ]);

  // PreInvocation must NOT inject duplicate health bar
  const preOut = runHook(
    "scripts/health-hook.mjs",
    {
      hookEventName: "PreInvocation",
      conversationId: "conv-hook-1",
      transcriptPath: tp,
      workspacePaths: [tmp],
    },
    { PLUGIN_DATA: dataDir }
  );
  assert.deepEqual(preOut, {});

  // First PostInvocation (onboardingCompleted=false) -> welcome 0-token bar
  const firstPost = runHook(
    "scripts/health-hook.mjs",
    {
      hookEventName: "PostInvocation",
      conversationId: "conv-hook-1",
      transcriptPath: tp,
      workspacePaths: [tmp],
    },
    { PLUGIN_DATA: dataDir }
  );
  assert.equal(firstPost.injectSteps.length, 1);
  assert.equal(firstPost.injectSteps[0].systemMessage.systemMessage, "");
  const md1 = firstPost.injectSteps[0].systemMessage.metadata.user_markdown;
  assert.match(md1, /Context Dock/);
  assert.match(md1, /First-time tip/);

  // Repeated PostInvocation in same healthy band -> anti-spam suppresses it
  const secondPost = runHook(
    "scripts/health-hook.mjs",
    {
      hookEventName: "PostInvocation",
      conversationId: "conv-hook-1",
      transcriptPath: tp,
    },
    { PLUGIN_DATA: dataDir }
  );
  assert.deepEqual(secondPost, {});

  // Escalate to red band (Context Rot) -> triggers alert once
  writeJsonl(tp, [
    { step_index: 0, type: "USER_INPUT", content: "Start API work" },
    { step_index: 1, type: "PLANNER_RESPONSE", input_tokens: 40000, cache_read_tokens: 0 },
    { step_index: 2, type: "USER_INPUT", content: "Huge build" },
    { step_index: 3, type: "PLANNER_RESPONSE", input_tokens: 20000, cache_read_tokens: 410000 },
  ]);
  const rotPost = runHook(
    "scripts/health-hook.mjs",
    {
      hookEventName: "PostInvocation",
      conversationId: "conv-hook-1",
      transcriptPath: tp,
    },
    { PLUGIN_DATA: dataDir }
  );
  assert.equal(rotPost.injectSteps.length, 1);
  assert.equal(rotPost.injectSteps[0].systemMessage.systemMessage, "");
  assert.match(rotPost.injectSteps[0].systemMessage.metadata.user_markdown, /Context Rot/);

  // Switch displayMode to sidebar_only -> completely silent even after compaction
  const mgr = new ContextDockManager({ dataDir });
  mgr.saveSettings({ displayMode: "sidebar_only", onboardingCompleted: true });
  writeJsonl(tp, [
    { step_index: 0, type: "USER_INPUT", content: "Start API work" },
    { step_index: 1, type: "CHECKPOINT", content: "# Resuming from a compaction" },
    { step_index: 2, type: "USER_INPUT", content: "After compaction" },
    { step_index: 3, type: "PLANNER_RESPONSE", input_tokens: 15000, cache_read_tokens: 420000 },
  ]);
  const silentPost = runHook(
    "scripts/health-hook.mjs",
    {
      hookEventName: "PostInvocation",
      conversationId: "conv-hook-1",
      transcriptPath: tp,
    },
    { PLUGIN_DATA: dataDir }
  );
  assert.deepEqual(silentPost, {});
});

test("5. Bundled track-session.mjs records active session cleanly", () => {
  const tmp = mkTmpDir();
  const dataDir = path.join(tmp, "data");
  const res = runHook(
    "scripts/track-session.mjs",
    {
      hookEventName: "SessionStart",
      conversationId: "conv-start-99",
      transcriptPath: path.join(tmp, "t.jsonl"),
      workspacePaths: [tmp],
    },
    { PLUGIN_DATA: dataDir }
  );
  assert.deepEqual(res, {});
  const mgr = new ContextDockManager({ dataDir });
  const active = mgr.getActiveSessionData().active;
  assert.equal(active.conversationId, "conv-start-99");
  assert.equal(active.workspace, tmp);
});

test("6. listRecentConversations scans isolated brain directory and ranks sessions", () => {
  const tmp = mkTmpDir();
  const brainDir = path.join(tmp, "brain");
  const dataDir = path.join(tmp, "data");

  const t1 = path.join(brainDir, "sess-healthy", ".system_generated", "logs", "transcript.jsonl");
  const t2 = path.join(brainDir, "sess-heavy", ".system_generated", "logs", "transcript.jsonl");
  writeJsonl(t1, [
    { step_index: 0, type: "USER_INPUT", content: "Quick CSS tweak" },
    { step_index: 1, type: "PLANNER_RESPONSE", input_tokens: 22000, cache_read_tokens: 0 },
  ]);
  writeJsonl(t2, [
    { step_index: 0, type: "USER_INPUT", content: "Large monorepo migration" },
    { step_index: 1, type: "PLANNER_RESPONSE", input_tokens: 10000, cache_read_tokens: 395000 },
  ]);

  const mgr = new ContextDockManager({ dataDir, brainDirs: [brainDir] });
  const list = mgr.listRecentConversations(10);
  assert.equal(list.length, 2);
  const byId = Object.fromEntries(list.map((s) => [s.conversationId, s]));
  assert.equal(byId["sess-healthy"].band, "healthy");
  assert.equal(byId["sess-heavy"].band, "rot");
});

test("7. buildHandoffDraft includes real read-only git snapshot & computes token savings", () => {
  const tmp = mkTmpDir();
  execFileSync("git", ["init", "-q"], { cwd: tmp });
  fs.writeFileSync(path.join(tmp, "app.js"), "console.log('hi');\n", "utf8");

  const analysis = {
    conversationId: "conv-git-1",
    transcriptPath: path.join(tmp, "transcript.jsonl"),
    title: "Build Smart Handoff",
    score: 26,
    band: "rot",
    totalCtxTokens: 430000,
    compactions: 3,
    touchedFiles: [path.join(tmp, "app.js")],
    recentUserPrompts: ["Build Smart Handoff", "Verify git snapshot"],
  };

  const draft = buildHandoffDraft({ analysis, workspace: tmp });
  assert.match(draft.prompt, /Build Smart Handoff/);
  assert.match(draft.prompt, /app\.js/);
  assert.match(draft.prompt, /Workspace Git Snapshot/);
  assert.ok(draft.estimatedSavedTokens > 420000);
  assert.match(draft.compactCommand, /^\/compact /);
});

test("8. Zero-dependency bundled dist/server.mjs passes full MCP Stdio JSON-RPC E2E", async () => {
  const tmp = mkTmpDir();
  const brainDir = path.join(tmp, "brain");
  const dataDir = path.join(tmp, "data");
  const tp = path.join(brainDir, "conv-e2e", ".system_generated", "logs", "transcript.jsonl");
  writeJsonl(tp, [
    { step_index: 0, type: "USER_INPUT", content: "<USER_REQUEST>Build Context Dock</USER_REQUEST>" },
    { step_index: 1, type: "PLANNER_RESPONSE", input_tokens: 15000, cache_read_tokens: 150000 },
  ]);

  const proc = spawn(
    process.execPath,
    [path.join(ROOT, "dist", "server.mjs"), `--data-dir=${dataDir}`],
    {
      env: { ...process.env, CONTEXT_DOCK_BRAIN_DIR: brainDir },
      stdio: ["pipe", "pipe", "pipe"],
    }
  );

  let buf = "";
  const pending = new Map();
  proc.stdout.on("data", (chunk) => {
    buf += chunk.toString("utf8");
    let nl;
    while ((nl = buf.indexOf("\n")) !== -1) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      try {
        const msg = JSON.parse(line);
        if (msg.id !== undefined && pending.has(msg.id)) {
          pending.get(msg.id)(msg);
          pending.delete(msg.id);
        }
      } catch {}
    }
  });

  let nextId = 1;
  const rpc = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => reject(new Error(`RPC timeout: ${method}`)), 5000);
      pending.set(id, (msg) => {
        clearTimeout(timer);
        resolve(msg);
      });
      proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    });

  try {
    const init = await rpc("initialize", {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "test-harness", version: "1.0.0" },
    });
    assert.equal(init.result.serverInfo.name, "context-dock");

    const toolsRes = await rpc("tools/list");
    const tools = toolsRes.result.tools;
    const names = tools.map((t) => t.name).sort();
    assert.deepEqual(names, [
      "cd_build_handoff",
      "cd_get_state",
      "cd_update_settings",
      "open_context_dock",
      "open_context_inline",
      "open_smart_handoff",
    ]);

    const openInline = tools.find((t) => t.name === "open_context_inline");
    assert.equal(openInline._meta?.["com.google.antigravity/ui"], undefined);

    const openDock = tools.find((t) => t.name === "open_context_dock");
    assert.equal(openDock._meta["com.google.antigravity/ui"].entrypoints.length, 2);

    const panelHtml = await rpc("resources/read", { uri: "ui://context-dock/panel.html" });
    assert.match(panelHtml.result.contents[0].text, /Context Dock/);

    const inlineHtml = await rpc("resources/read", { uri: "ui://context-dock/inline.html" });
    assert.match(inlineHtml.result.contents[0].text, /inline-mode/);

    const callDock = await rpc("tools/call", { name: "open_context_dock", arguments: {} });
    assert.equal(callDock.result.structuredContent.ok, true);
    assert.equal(callDock.result.structuredContent.analysis.band, "drifting");

    const upd = await rpc("tools/call", {
      name: "cd_update_settings",
      arguments: {
        displayMode: "chat_only",
        barStyle: "rounded",
        colors: { healthy: "#06b6d4", rot: "#e11d48" },
        onboardingCompleted: true,
      },
    });
    assert.equal(upd.result.structuredContent.settings.displayMode, "chat_only");
    assert.equal(upd.result.structuredContent.settings.barStyle, "rounded");
    assert.equal(upd.result.structuredContent.settings.colors.healthy, "#06b6d4");
    assert.equal(upd.result.structuredContent.settings.colors.rot, "#e11d48");
    assert.equal(upd.result.structuredContent.settings.colors.drifting, DEFAULT_COLORS.drifting);
    assert.equal(upd.result.structuredContent.settings.onboardingCompleted, true);
  } finally {
    proc.kill();
  }
});

test("9. Custom barStyle & hex colors sanitize inputs and emit zero-emoji geometric strips", () => {
  const tmp = mkTmpDir();
  const mgr = new ContextDockManager({ dataDir: tmp });
  const defaults = mgr.getSettings();
  assert.equal(defaults.barStyle, "rounded");
  // Default Soft Pastel palette
  assert.equal(defaults.colors.healthy, "#34d399");
  assert.equal(defaults.colors.drifting, "#fbbf24");
  assert.equal(defaults.colors.fatigued, "#fb923c");
  assert.equal(defaults.colors.rot, "#f87171");
  assert.equal(defaults.colors.compaction, "#60a5fa");
  assert.equal(hexToChatSymbol(defaults.colors.healthy, "rounded"), "▰");
  assert.equal(hexToChatSymbol(defaults.colors.healthy, "square"), "■");
  assert.equal(hexToChatSymbol(defaults.colors.healthy, "dot"), "●");

  // Reject CSS injection / malformed hex and expand 3-char hex safely
  const saved = mgr.saveSettings({
    barStyle: "rounded",
    colors: {
      healthy: "#0bf", // 3-char hex -> #00bbff
      drifting: "red; background:url(javascript:alert(1))", // rejected -> default
      rot: "#E11D48",
    },
  });
  assert.equal(saved.colors.healthy, "#00bbff");
  assert.equal(saved.colors.drifting, DEFAULT_COLORS.drifting);
  assert.equal(saved.colors.rot, "#e11d48");

  // Partial update preserves previous custom colors
  const partial = mgr.saveSettings({ colors: { fatigued: "#8b5cf6" } });
  assert.equal(partial.colors.healthy, "#00bbff");
  assert.equal(partial.colors.fatigued, "#8b5cf6");
  assert.equal(partial.colors.rot, "#e11d48");

  const strip = buildCompactChatMinimap(
    [
      { band: "healthy", hadCompactionBefore: false, hadCompactionDuring: false },
      { band: "fatigued", hadCompactionBefore: false, hadCompactionDuring: true },
      { band: "rot", hadCompactionBefore: false, hadCompactionDuring: false },
    ],
    10,
    partial
  );
  assert.equal(strip, "[▱▰|▰]");
});

test("10. UI & Server enforce minimum 14px font size and zero pictographic emojis", () => {
  const uiDir = path.join(ROOT, "ui", "src");
  const serverDir = path.join(ROOT, "server");
  const sizeViolations = [];
  const emojiViolations = [];
  const emojiRe = /\p{Extended_Pictographic}/gu;

  for (const f of fs.readdirSync(uiDir)) {
    const text = fs.readFileSync(path.join(uiDir, f), "utf8");
    for (const m of text.matchAll(/font-size\s*:\s*([0-9.]+)px/g)) {
      const px = parseFloat(m[1]);
      if (px < 14) sizeViolations.push(`${f}: ${m[0]}`);
    }
    const emojis = text.match(emojiRe);
    if (emojis) emojiViolations.push(`ui/src/${f}: ${[...new Set(emojis)].join(" ")}`);
  }

  for (const f of fs.readdirSync(serverDir)) {
    const text = fs.readFileSync(path.join(serverDir, f), "utf8");
    const emojis = text.match(emojiRe);
    if (emojis) emojiViolations.push(`server/${f}: ${[...new Set(emojis)].join(" ")}`);
  }

  assert.deepEqual(sizeViolations, []);
  assert.deepEqual(emojiViolations, []);
});

test("11. Smart Handoff focuses on active topic, filters low-signal noise & scratch files, and captures completion status", () => {
  const tmp = mkTmpDir("cd-handoff-focus-");
  const ws = path.join(tmp, "workspace");
  const subProj = path.join(ws, "widget-app");
  fs.mkdirSync(path.join(subProj, "src"), { recursive: true });
  fs.writeFileSync(path.join(subProj, "package.json"), '{"name":"widget-app"}\n', "utf8");
  fs.writeFileSync(path.join(subProj, "src", "theme.css"), "body{}\n", "utf8");
  fs.writeFileSync(path.join(subProj, "src", "card.js"), "export {};\n", "utf8");

  const tp = path.join(tmp, "transcript.jsonl");
  const scratchScript = "/Users/demo/.gemini/antigravity/brain/old-sess/scratch/capture.mjs";
  writeJsonl(tp, [
    {
      step_index: 0,
      type: "USER_INPUT",
      content: "<USER_REQUEST>Search GitHub for two unrelated Rust parser crates</USER_REQUEST>",
    },
    {
      step_index: 1,
      type: "PLANNER_RESPONSE",
      input_tokens: 20000,
      cache_read_tokens: 0,
      content: "Found two Rust crates.",
    },
    {
      step_index: 2,
      type: "CHECKPOINT",
      input_tokens: 10000,
      cache_read_tokens: 200000,
      content: "# Resuming from a compaction",
    },
    {
      step_index: 3,
      type: "USER_INPUT",
      content: "<USER_REQUEST>Build widget-app status card with bounded 404px width</USER_REQUEST>",
    },
    {
      step_index: 4,
      type: "PLANNER_RESPONSE",
      input_tokens: 15000,
      cache_read_tokens: 220000,
      tool_calls: [{ name: "write_file", args: { Path: path.join(subProj, "src", "card.js") } }],
    },
    {
      step_index: 5,
      type: "USER_INPUT",
      content: "<USER_REQUEST>對話測試</USER_REQUEST>",
    },
    {
      step_index: 6,
      type: "PLANNER_RESPONSE",
      input_tokens: 12000,
      cache_read_tokens: 240000,
      content: "Test acknowledged.",
    },
    {
      step_index: 7,
      type: "USER_INPUT",
      content: "<USER_REQUEST>ok</USER_REQUEST>",
    },
    {
      step_index: 8,
      type: "USER_INPUT",
      content: "<USER_REQUEST>/context</USER_REQUEST>",
    },
    {
      step_index: 9,
      type: "USER_INPUT",
      content: "<USER_REQUEST>Upgrade typography to 14px minimum and refine contrast</USER_REQUEST>",
    },
    {
      step_index: 10,
      type: "PLANNER_RESPONSE",
      input_tokens: 18000,
      cache_read_tokens: 310000,
      tool_calls: [
        { name: "edit_file", args: { Path: path.join(subProj, "src", "theme.css") } },
        { name: "write_file", args: { Path: scratchScript } },
      ],
    },
    {
      step_index: 11,
      type: "PLANNER_RESPONSE",
      input_tokens: 19000,
      cache_read_tokens: 315000,
      content:
        "<thinking>\nInternal reasoning should never leak into handoff summary.\n</thinking>\nCompleted v1.3.1 contrast polish and verified all 12 unit tests pass.",
    },
  ]);

  assert.equal(isLowSignalPrompt("對話測試"), true);
  assert.equal(isLowSignalPrompt("ok"), true);
  assert.equal(isLowSignalPrompt("/context"), true);
  assert.equal(isLowSignalPrompt("Upgrade typography to 14px minimum"), false);
  assert.doesNotMatch(
    extractAssistantSummary("<thinking>secret</thinking>\nDone shipping v1.3.1."),
    /secret/
  );

  const analysis = analyzeTranscript(tp, "conv-focus-1", DEFAULT_SETTINGS);
  assert.equal(analysis.latestDirectiveAnswered, true);
  assert.match(analysis.lastAssistantSummary, /Completed v1\.3\.1 contrast polish/);
  assert.doesNotMatch(analysis.lastAssistantSummary, /Internal reasoning/);

  const draft = buildHandoffDraft({ analysis, workspace: ws });
  // Must pivot Current Objective away from stale Rust search toward widget-app active work
  assert.equal(draft.focus.topicShifted, true);
  assert.match(draft.prompt, /## 1\. Current Objective/);
  assert.match(draft.prompt, /widget-app/);
  assert.match(draft.prompt, /Upgrade typography to 14px minimum/);
  assert.doesNotMatch(draft.prompt, /Rust parser crates/);
  // Must filter low-signal noise directives
  assert.doesNotMatch(draft.prompt, /- 對話測試/);
  assert.doesNotMatch(draft.prompt, /- ok\b/);
  assert.doesNotMatch(draft.prompt, /- \/context\b/);
  // Must filter ephemeral scratch files and show clean relative project paths
  assert.doesNotMatch(draft.prompt, /scratch\/capture\.mjs/);
  assert.match(draft.prompt, /`src\/theme\.css`/);
  assert.match(draft.prompt, /`src\/card\.js`/);
  // Must reflect completed status so fresh session does not repeat finished work
  assert.match(draft.prompt, /Latest Completed Status:/);
  assert.match(draft.prompt, /already addressed in the prior session/);
  // Compact command must also skip noise
  assert.match(draft.compactCommand, /Upgrade typography to 14px minimum/);
});

test("12. Smart Handoff discovers nested git repositories and reports clean status with recent commits", () => {
  const tmp = mkTmpDir("cd-nested-git-");
  const ws = path.join(tmp, "multi-repo-ws");
  const subRepo = path.join(ws, "my-plugin");
  fs.mkdirSync(subRepo, { recursive: true });
  execFileSync("git", ["init", "-q", "-b", "main"], { cwd: subRepo });
  execFileSync("git", ["config", "user.email", "dev@example.com"], { cwd: subRepo });
  execFileSync("git", ["config", "user.name", "Dev"], { cwd: subRepo });
  const targetFile = path.join(subRepo, "index.mjs");
  fs.writeFileSync(targetFile, "export const v = 1;\n", "utf8");
  execFileSync("git", ["add", "index.mjs"], { cwd: subRepo });
  execFileSync("git", ["commit", "-q", "-m", "feat: initial plugin release"], { cwd: subRepo });

  const analysis = {
    conversationId: "conv-nested-1",
    title: "Ship my-plugin release",
    score: 40,
    band: "fatigued",
    totalCtxTokens: 280000,
    compactions: 1,
    userTurns: 6,
    touchedFiles: [targetFile],
    substantiveUserPrompts: ["Ship my-plugin release"],
    recentUserPrompts: ["Ship my-plugin release"],
  };

  const draft = buildHandoffDraft({ analysis, workspace: ws });
  assert.match(draft.prompt, /Workspace Git Snapshot \(branch: `main`\)/);
  assert.match(draft.prompt, /Working tree clean/);
  assert.match(draft.prompt, /feat: initial plugin release/);
  assert.equal(draft.gitInfo?.isClean, true);
});

test("13. parsePbtxtAnnotation decodes official titles (UTF-8 & octal), view timestamps, and side questions", () => {
  const raw =
    'title:"Antigravity Skills Security \\"v2\\""  last_user_view_time:{seconds:1796263004  nanos:887000000}  pinned:true  side_question_cascade_ids:"sq-1"  side_question_cascade_ids:"sq-2"';
  const parsed = parsePbtxtAnnotation(raw);
  assert.equal(parsed.title, 'Antigravity Skills Security "v2"');
  assert.equal(parsed.lastUserViewMs, 1796263004887);
  assert.equal(parsed.pinned, true);
  assert.equal(parsed.archived, false);
  assert.deepEqual(parsed.sideQuestionIds, ["sq-1", "sq-2"]);

  // Octal UTF-8 bytes for "測試" (\346\270\254\350\251\246)
  assert.equal(decodePbtxtString("\\346\\270\\254\\350\\251\\246 OK"), "測試 OK");

  // Direct UTF-8 CJK title
  const cjk = parsePbtxtAnnotation('title:"編輯器打字卡頓與重複輸入修復"  archived:true');
  assert.equal(cjk.title, "編輯器打字卡頓與重複輸入修復");
  assert.equal(cjk.archived, true);
});

test("14. Background automations & subagents never hijack focus; last_user_view_time & nested projects resolve accurately", () => {
  const tmp = mkTmpDir("cd-focus-lock-");
  const brainDir = path.join(tmp, "brain");
  const annDir = path.join(tmp, "annotations");
  const projDir = path.join(tmp, "projects");
  const dataDir = path.join(tmp, "data");
  const wsParent = path.join(tmp, "ws", "antigravity");
  const wsChild = path.join(wsParent, "Nraft.do");
  const wsScratch = path.join(tmp, ".gemini", "antigravity", "scratch", "awesome-daily-collector");
  fs.mkdirSync(wsChild, { recursive: true });
  fs.mkdirSync(wsScratch, { recursive: true });
  fs.mkdirSync(annDir, { recursive: true });
  fs.mkdirSync(projDir, { recursive: true });

  // Register parent project, nested child project, and sidecar automation project
  fs.writeFileSync(
    path.join(projDir, "proj-parent.json"),
    JSON.stringify({
      id: "proj-parent",
      name: "antigravity",
      projectResources: { resources: [{ folderUri: `file://${wsParent}` }] },
    })
  );
  fs.writeFileSync(
    path.join(projDir, "proj-child.json"),
    JSON.stringify({
      id: "proj-child",
      name: "Nraft.do",
      projectResources: { resources: [{ folderUri: `file://${wsChild}` }] },
    })
  );
  fs.writeFileSync(
    path.join(projDir, "proj-sidecar.json"),
    JSON.stringify({
      id: "proj-sidecar",
      name: "daily-awesome-collector",
      projectResources: { resources: [{ folderUri: `file://${wsScratch}` }] },
      sidecar: { sidecarId: "daily-awesome-collector" },
    })
  );

  // Verify longest-path matching distinguishes nested Nraft.do from parent antigravity
  const idx = loadProjectsIndex([projDir]);
  assert.equal(matchProjectByPath(idx, path.join(wsChild, "src", "app.ts"))?.name, "Nraft.do");
  assert.equal(matchProjectByPath(idx, path.join(wsParent, "README.md"))?.name, "antigravity");

  const mkConv = (cid, prompt, fileTouched = "") => {
    const tp = path.join(brainDir, cid, ".system_generated", "logs", "transcript.jsonl");
    const recs = [
      { step_index: 0, type: "USER_INPUT", content: prompt },
      {
        step_index: 1,
        type: "PLANNER_RESPONSE",
        input_tokens: 18000,
        cache_read_tokens: 60000,
        tool_calls: fileTouched ? [{ name: "edit_file", args: { Path: fileTouched } }] : [],
      },
    ];
    writeJsonl(tp, recs);
    return tp;
  };

  const tpMain = mkConv("conv-main", "Evaluate Antigravity skills", path.join(wsParent, "a.js"));
  const tpOlder = mkConv("conv-older", "Redesign dock UI", path.join(wsParent, "b.js"));
  const tpChild = mkConv("conv-child", "Fix editor lag", path.join(wsChild, "Editor.tsx"));
  const tpAuto = mkConv("conv-auto", "Run daily GitHub Awesome collector", path.join(wsScratch, "main.py"));
  const tpSub = mkConv("conv-sub", "Subagent check", path.join(wsParent, "a.js"));
  const tpSideQ = mkConv("conv-sideq", "Quick side question");

  // Register subagent marker under conv-main
  const subDir = path.join(brainDir, "conv-main", ".system_generated", "subagents");
  fs.mkdirSync(subDir, { recursive: true });
  fs.writeFileSync(path.join(subDir, "conv-sub.json"), "{}\n", "utf8");

  // Official annotations: conv-main viewed at T=1000, conv-child at T=900, conv-older at T=800
  fs.writeFileSync(
    path.join(annDir, "conv-main.pbtxt"),
    'title:"Antigravity Skills Security"  last_user_view_time:{seconds:1796260100  nanos:0}  pinned:true  side_question_cascade_ids:"conv-sideq"\n'
  );
  fs.writeFileSync(
    path.join(annDir, "conv-older.pbtxt"),
    'title:"Context Dock UI Redesign"  last_user_view_time:{seconds:1796260050  nanos:0}\n'
  );
  fs.writeFileSync(
    path.join(annDir, "conv-child.pbtxt"),
    'title:"編輯器打字卡頓修復"  last_user_view_time:{seconds:1796260080  nanos:0}\n'
  );

  const mgr = new ContextDockManager({
    dataDir,
    brainDirs: [brainDir],
    annotationsDirs: [annDir],
    projectsDirs: [projDir],
  });

  // Scenario A: User works in conv-main, then background automation & subagent fire Hooks
  mgr.recordSessionActivity({ conversationId: "conv-main", transcriptPath: tpMain, workspace: wsParent });
  mgr.recordSessionActivity({ conversationId: "conv-auto", transcriptPath: tpAuto, workspace: wsScratch });
  mgr.recordSessionActivity({ conversationId: "conv-sub", transcriptPath: tpSub, workspace: wsParent });

  // Active session must remain conv-main (never hijacked by conv-auto or conv-sub)
  assert.equal(mgr.getActiveSessionData().active.conversationId, "conv-main");
  const resolvedA = mgr.resolveCurrentConversation("", null, [{ uri: `file://${wsParent}` }]);
  assert.equal(resolvedA.conversationId, "conv-main");
  assert.equal(resolvedA.officialTitle, "Antigravity Skills Security");
  assert.equal(resolvedA.projectName, "antigravity");

  // Scenario B: User clicks conv-older in Antigravity UI (updates last_user_view_time without triggering Hooks)
  const futureSec = Math.floor(Date.now() / 1000) + 60;
  fs.writeFileSync(
    path.join(annDir, "conv-older.pbtxt"),
    `title:"Context Dock UI Redesign"  last_user_view_time:{seconds:${futureSec}  nanos:0}\n`
  );
  const resolvedB = mgr.resolveCurrentConversation("", null, [{ uri: `file://${wsParent}` }]);
  assert.equal(resolvedB.conversationId, "conv-older");
  assert.equal(resolvedB.officialTitle, "Context Dock UI Redesign");

  // Scenario C: Opening panel from nested project Nraft.do scopes to conv-child
  const resolvedC = mgr.resolveCurrentConversation("", null, [{ uri: `file://${wsChild}` }]);
  assert.equal(resolvedC.conversationId, "conv-child");
  assert.equal(resolvedC.officialTitle, "編輯器打字卡頓修復");
  assert.equal(resolvedC.projectName, "Nraft.do");

  // Scenario D: Session list prioritizes interactive conversations & flags background/subagent/sideQuestion
  const sessions = mgr.listRecentConversations(10, null, { activeConversationId: "conv-older" });
  const byId = Object.fromEntries(sessions.map((s) => [s.conversationId, s]));
  assert.equal(byId["conv-older"].isBackground, false);
  assert.equal(byId["conv-older"].isActive, true);
  assert.equal(byId["conv-main"].isPinned, true);
  assert.equal(byId["conv-child"].projectName, "Nraft.do");
  assert.equal(byId["conv-auto"].isBackground, true);
  assert.equal(byId["conv-auto"].isSidecar, true);
  assert.equal(byId["conv-sub"].isSubagent, true);
  assert.equal(byId["conv-sub"].isBackground, true);
  assert.equal(byId["conv-sideq"].isSideQuestion, true);
  assert.equal(byId["conv-sideq"].isBackground, true);
  // Ensure unused transcript variables stay referenced
  assert.ok(tpOlder && tpChild && tpSideQ);
});

test("15. Bundled dist/server.mjs serves official title, project identity & active metadata over MCP stdio", async () => {
  const tmp = mkTmpDir("cd-e2e-identity-");
  const brainDir = path.join(tmp, "brain");
  const annDir = path.join(tmp, "annotations");
  const projDir = path.join(tmp, "projects");
  const dataDir = path.join(tmp, "data");
  const wsDir = path.join(tmp, "repo-alpha");
  fs.mkdirSync(wsDir, { recursive: true });
  fs.mkdirSync(annDir, { recursive: true });
  fs.mkdirSync(projDir, { recursive: true });

  fs.writeFileSync(
    path.join(projDir, "p-alpha.json"),
    JSON.stringify({
      id: "p-alpha",
      name: "alpha-project",
      projectResources: { resources: [{ folderUri: `file://${wsDir}` }] },
    })
  );
  const tp = path.join(brainDir, "conv-alpha", ".system_generated", "logs", "transcript.jsonl");
  writeJsonl(tp, [
    { step_index: 0, type: "USER_INPUT", content: "Initial raw prompt text" },
    {
      step_index: 1,
      type: "PLANNER_RESPONSE",
      input_tokens: 10000,
      cache_read_tokens: 45000,
      tool_calls: [{ name: "write_file", args: { Path: path.join(wsDir, "index.js") } }],
    },
  ]);
  fs.writeFileSync(
    path.join(annDir, "conv-alpha.pbtxt"),
    'title:"Alpha Official Title"  last_user_view_time:{seconds:1796263100  nanos:0}\n'
  );

  const proc = spawn(
    process.execPath,
    [path.join(ROOT, "dist", "server.mjs"), `--data-dir=${dataDir}`],
    {
      env: {
        ...process.env,
        CONTEXT_DOCK_BRAIN_DIR: brainDir,
        CONTEXT_DOCK_ANNOTATIONS_DIR: annDir,
        CONTEXT_DOCK_PROJECTS_DIR: projDir,
      },
      stdio: ["pipe", "pipe", "pipe"],
    }
  );

  let buf = "";
  const pending = new Map();
  proc.stdout.on("data", (chunk) => {
    buf += chunk.toString("utf8");
    let nl;
    while ((nl = buf.indexOf("\n")) !== -1) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      try {
        const msg = JSON.parse(line);
        if (msg.id !== undefined && pending.has(msg.id)) {
          pending.get(msg.id)(msg);
          pending.delete(msg.id);
        }
      } catch {}
    }
  });

  let nextId = 1;
  const rpc = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => reject(new Error(`RPC timeout: ${method}`)), 5000);
      pending.set(id, (msg) => {
        clearTimeout(timer);
        resolve(msg);
      });
      proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    });

  try {
    await rpc("initialize", {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "test-harness", version: "1.0.0" },
    });
    const res = await rpc("tools/call", { name: "open_context_dock", arguments: {} });
    const sc = res.result.structuredContent;
    assert.equal(sc.ok, true);
    assert.equal(sc.activeConversationId, "conv-alpha");
    assert.equal(sc.isManualSelection, false);
    assert.equal(sc.analysis.officialTitle, "Alpha Official Title");
    assert.equal(sc.analysis.title, "Alpha Official Title");
    assert.equal(sc.analysis.projectName, "alpha-project");
    assert.equal(sc.currentProject.name, "alpha-project");
    assert.equal(sc.sessions[0].officialTitle, "Alpha Official Title");
    assert.equal(sc.sessions[0].projectName, "alpha-project");
  } finally {
    proc.kill();
  }
});

test("16. Panel UX contract: icon-only topbar (16px+), dismissible notice, KPI tooltips, pure project tag & first-run tour", () => {
  const panelSrc = fs.readFileSync(path.join(ROOT, "ui", "src", "panel.js"), "utf8");
  const sharedSrc = fs.readFileSync(path.join(ROOT, "ui", "src", "shared.js"), "utf8");

  // 1. Default first-run onboarding is enabled
  assert.equal(DEFAULT_SETTINGS.onboardingCompleted, false);

  // 2. Dismissible chat_only notice with close X icon (no restore-both button)
  assert.match(panelSrc, /chatOnlyBannerDismissed/);
  assert.match(panelSrc, /data-action="dismiss-chat-only-banner"/);
  assert.doesNotMatch(panelSrc, /data-action="restore-both"/);

  // 3. Topbar has icon-only refresh (left) and gear settings (right, tour step-3), no tabbar settings tab
  const actionsMatch = panelSrc.match(/<div class="topbar-actions">([\s\S]*?)<\/div>/);
  assert.ok(actionsMatch, "topbar-actions container must exist");
  const actionsHtml = actionsMatch[1];
  const refreshPos = actionsHtml.indexOf('data-action="refresh"');
  const settingsPos = actionsHtml.indexOf('data-action="toggle-settings"');
  assert.ok(refreshPos >= 0 && settingsPos > refreshPos, "refresh icon must sit to the left of gear icon");
  assert.match(actionsHtml, /data-tour="step-3"/);
  assert.doesNotMatch(actionsHtml, /<span>/);
  assert.doesNotMatch(panelSrc, /data-tab="settings"/);

  // 4. Refresh, gear, close, chevronLeft, and info SVG icons are at least 16x16px
  for (const iconKey of ["refresh", "gear", "close", "chevronLeft", "info"]) {
    const m = sharedSrc.match(new RegExp(`${iconKey}:\\s*svgWrap\\([^)]+,\\s*(\\d+)\\)`));
    assert.ok(m, `ICONS.${iconKey} must be defined`);
    assert.ok(Number(m[1]) >= 16, `ICONS.${iconKey} must be >= 16px, got ${m[1]}px`);
  }

  // 4b. Smart Handoff panel header: icon-only "<" back button, top-right saving pill, 100% width title
  const handoffBackMatch = panelSrc.match(/<button[^>]*data-action="close-handoff"[^>]*>([\s\S]*?)<\/button>/);
  assert.ok(handoffBackMatch, "close-handoff back button must exist");
  assert.match(handoffBackMatch[1], /ICONS\.chevronLeft/);
  assert.doesNotMatch(handoffBackMatch[1], /<span>/);
  assert.match(panelSrc, /handoff-header-bar/);
  assert.match(panelSrc, /handoff-full-title/);

  // 5. Language selector & tour replay live inside Settings
  assert.match(panelSrc, /data-action="set-locale"/);
  assert.match(panelSrc, /data-action="replay-tour"/);

  // 6. All 4 KPI cards render hover tooltip triggers & tooltips, and project tag never concatenates subfolder
  assert.match(sharedSrc, /kpi-tip-trigger/);
  assert.match(sharedSrc, /role="tooltip"/);
  assert.match(sharedSrc, /tipKpiTokens/);
  assert.match(sharedSrc, /tipKpiTurns/);
  assert.match(sharedSrc, /tipKpiCompactions/);
  assert.match(sharedSrc, /tipKpiCache/);
  assert.doesNotMatch(sharedSrc, /primaryProject\} \/ \$\{subModuleName/);
});

test("17. Interactive drill-down: rich per-turn details, smart culprit attribution & trajectory rewind guard", () => {
  const tmp = mkTmpDir("cd-drilldown-");
  const tp = path.join(tmp, "transcript.jsonl");
  const deepFile = "/Users/demo/workspace/app/frontend/src/components/Calendar/CalendarView.tsx";
  const longPrompt =
    "Investigate why the calendar header date stays frozen while scrolling horizontally across weeks and refactor the sticky position calculation safely across mobile and desktop viewports.";
  writeJsonl(tp, [
    {
      step_index: 10,
      type: "USER_INPUT",
      created_at: "2026-12-01T01:00:00Z",
      content: `<USER_REQUEST>${longPrompt}</USER_REQUEST>`,
    },
    {
      step_index: 11,
      type: "PLANNER_RESPONSE",
      created_at: "2026-12-01T01:00:05Z",
      input_tokens: 10000,
      cache_read_tokens: 90000,
      tool_calls: [{ name: "read_file", args: { Path: deepFile } }],
    },
    {
      step_index: 12,
      type: "PLANNER_RESPONSE",
      created_at: "2026-12-01T01:00:12Z",
      input_tokens: 12000,
      cache_read_tokens: 126000,
      tool_calls: [{ name: "edit_file", args: { Path: deepFile } }],
      content: "Fixed sticky header offset calculation in CalendarView.tsx and verified scroll sync.",
    },
    {
      step_index: 13,
      type: "ERROR_MESSAGE",
      created_at: "2026-12-01T01:00:15Z",
      error: "TypeScript check failed: missing scrollLeft type",
    },
    // Simulate a trajectory rewind/branch (step_index moves backward from 13 to 8, ctx jumps)
    {
      step_index: 8,
      type: "USER_INPUT",
      created_at: "2026-12-01T01:05:00Z",
      content: "<USER_REQUEST>好 請開始</USER_REQUEST>",
    },
    {
      step_index: 9,
      type: "PLANNER_RESPONSE",
      created_at: "2026-12-01T01:05:03Z",
      input_tokens: 10000,
      cache_read_tokens: 490000,
      content: "Proceeding with the updated plan.",
    },
  ]);

  const res = analyzeTranscript(tp, "conv-drill-1", DEFAULT_SETTINGS);
  assert.equal(res.turns.length, 2);

  // Turn 1 carries full prompt, assistant summary, toolsDetail with attributed delta, filesTouched & errorsDetail
  const t1 = res.turns[0];
  assert.equal(t1.fullPrompt, longPrompt);
  assert.match(t1.assistantSummary, /Fixed sticky header offset calculation/);
  assert.equal(t1.toolsDetail.length, 2);
  assert.equal(t1.toolsDetail[0].name, "read_file");
  assert.equal(t1.toolsDetail[0].filePath, deepFile);
  assert.equal(t1.toolsDetail[0].deltaTokens, 38000);
  assert.deepEqual(t1.filesTouched, [deepFile]);
  assert.equal(t1.errorsDetail.length, 1);
  assert.match(t1.errorsDetail[0], /missing scrollLeft type/);

  // Rewind turn must NOT create a bogus +362k culprit for "好 請開始"
  assert.equal(res.topCulprits.length, 1);
  const c = res.topCulprits[0];
  assert.equal(c.toolName, "read_file");
  assert.equal(c.deltaTokens, 38000);
  assert.equal(c.beforeTokens, 100000);
  assert.equal(c.afterTokens, 138000);
  assert.equal(c.filePath, deepFile);
  assert.equal(c.targetFull, deepFile);
  assert.match(c.targetHint, /CalendarView\.tsx$/);
  assert.ok(c.turnPreview.includes("Investigate why the calendar header"));

  // Panel & shared UI wire interactive drill-down actions
  const panelSrc = fs.readFileSync(path.join(ROOT, "ui", "src", "panel.js"), "utf8");
  const sharedSrc = fs.readFileSync(path.join(ROOT, "ui", "src", "shared.js"), "utf8");
  for (const act of ["toggle-turn-details", "toggle-turn-prompt", "toggle-culprit", "jump-turn", "open-file", "copy-text"]) {
    assert.match(panelSrc, new RegExp(act), `panel.js must handle ${act}`);
    assert.match(sharedSrc, new RegExp(act), `shared.js must render ${act}`);
  }
});

test("18. Cascading project -> dynamic session dropdowns, tabbar removed, and scratch filenames never become project names", () => {
  const panelSrc = fs.readFileSync(path.join(ROOT, "ui", "src", "panel.js"), "utf8");

  // 1. Tabbar and Sessions tab completely removed
  assert.doesNotMatch(panelSrc, /<nav class="tabbar">/);
  assert.doesNotMatch(panelSrc, /renderSessionsTab/);

  // 2. Cascading project selector & dynamic session selector exist
  assert.match(panelSrc, /id="cd-project-select"/);
  assert.match(panelSrc, /data-action-select="switch-project"/);
  assert.match(panelSrc, /id="cd-session-select"/);
  assert.match(panelSrc, /data-action-select="switch-session"/);
  assert.match(panelSrc, /buildProjectGroups/);

  // 3. Scratch file paths extract parent folder name, never filenames like main.py / run_daily.sh / main.go
  const emptyIdx = { byId: new Map(), folderMatchers: [] };
  assert.equal(
    matchProjectByPath(emptyIdx, "/Users/demo/.gemini/antigravity/scratch/awesome-daily-collector/main.py")?.name,
    "awesome-daily-collector"
  );
  assert.equal(
    matchProjectByPath(emptyIdx, "/Users/demo/.gemini/antigravity/scratch/main.go")?.name,
    "scratch"
  );
  assert.equal(
    matchProjectByPath(emptyIdx, "/Users/demo/.gemini/antigravity/scratch/run_daily.sh")?.name,
    "scratch"
  );
});

test("19. Host extra._meta conversation_id locks owning project chat (Nraft.do vs active antigravity), viewTime beats background hook, and gitFolder projects resolve", async () => {
  const tmp = mkTmpDir("cd-host-lock-");
  const brainDir = path.join(tmp, "brain");
  const annDir = path.join(tmp, "annotations");
  const projDir = path.join(tmp, "projects");
  const dataDir = path.join(tmp, "data");
  const wsParent = path.join(tmp, "antigravity");
  const wsChild = path.join(wsParent, "Nraft.do");
  const wsGit = path.join(tmp, "Default Project", "BraveBar");
  fs.mkdirSync(wsChild, { recursive: true });
  fs.mkdirSync(wsGit, { recursive: true });
  fs.mkdirSync(annDir, { recursive: true });
  fs.mkdirSync(projDir, { recursive: true });

  fs.writeFileSync(
    path.join(projDir, "p-agy.json"),
    JSON.stringify({
      id: "p-agy",
      name: "antigravity",
      projectResources: { resources: [{ folderUri: `file://${wsParent}` }] },
    })
  );
  fs.writeFileSync(
    path.join(projDir, "p-nraft.json"),
    JSON.stringify({
      id: "p-nraft",
      name: "Nraft.do",
      projectResources: { resources: [{ folderUri: `file://${wsChild}` }] },
    })
  );
  fs.writeFileSync(
    path.join(projDir, "p-git.json"),
    JSON.stringify({
      id: "p-git",
      name: "BraveBar",
      projectResources: {
        resources: [{ gitFolder: { folderUri: `file://${wsGit}`, defaultBranch: "main" } }],
      },
    })
  );

  // Verify gitFolder.folderUri support in loadProjectsIndex
  const idx = loadProjectsIndex([projDir]);
  assert.equal(matchProjectByPath(idx, path.join(wsGit, "src", "main.ts"))?.name, "BraveBar");

  // Create noisy Nraft.do transcript (15 relative /docs/... links before the real project path)
  const noiseLinks = Array.from({ length: 15 }, (_, i) => `/docs/user_feedback_transfer/img_${i}.png`).join(" ");
  const tpNraft = path.join(brainDir, "conv-nraft", ".system_generated", "logs", "transcript.jsonl");
  writeJsonl(tpNraft, [
    { step_index: 0, type: "USER_INPUT", content: `<USER_REQUEST>Fix editor lag ${noiseLinks}</USER_REQUEST>` },
    {
      step_index: 1,
      type: "PLANNER_RESPONSE",
      input_tokens: 15000,
      cache_read_tokens: 80000,
      tool_calls: [{ name: "edit_file", args: { Path: path.join(wsChild, "frontend", "Editor.tsx") } }],
    },
  ]);

  const tpAgy = path.join(brainDir, "conv-agy", ".system_generated", "logs", "transcript.jsonl");
  writeJsonl(tpAgy, [
    { step_index: 0, type: "USER_INPUT", content: "<USER_REQUEST>Build Context Dock</USER_REQUEST>" },
    {
      step_index: 1,
      type: "PLANNER_RESPONSE",
      input_tokens: 20000,
      cache_read_tokens: 240000,
      tool_calls: [{ name: "edit_file", args: { Path: path.join(wsParent, "README.md") } }],
    },
  ]);

  // Nraft.do was viewed 5s AFTER antigravity, while antigravity keeps firing Hooks in the background
  const baseSec = Math.floor(Date.now() / 1000) - 30;
  fs.writeFileSync(
    path.join(annDir, "conv-agy.pbtxt"),
    `title:"Antigravity Skills Security"  last_user_view_time:{seconds:${baseSec}  nanos:0}\n`
  );
  fs.writeFileSync(
    path.join(annDir, "conv-nraft.pbtxt"),
    `title:"編輯器打字卡頓與重複輸入修復"  last_user_view_time:{seconds:${baseSec + 5}  nanos:0}  pinned:true\n`
  );

  const mgr = new ContextDockManager({
    dataDir,
    brainDirs: [brainDir],
    annotationsDirs: [annDir],
    projectsDirs: [projDir],
  });
  // Simulate active Hook running in conv-agy right now (newer than conv-nraft's viewTimeMs)
  mgr.recordSessionActivity({
    conversationId: "conv-agy",
    transcriptPath: tpAgy,
    workspace: wsParent,
    projectId: "p-agy",
  });

  // 1. peekTranscriptPathHints must skip relative /docs/... noise and resolve Nraft.do
  const hints = mgr.peekTranscriptPathHints(tpNraft, idx);
  assert.equal(mgr.inferProjectInfo({ pathHints: hints, projectsIndex: idx }).projectName, "Nraft.do");

  // 2. Fallback (no host_context): more recently viewed conv-nraft must NOT be overridden by conv-agy's background Hook
  const fallbackRes = mgr.resolveCurrentConversation("", null, []);
  assert.equal(fallbackRes.conversationId, "conv-nraft");

  // 3. E2E over bundled dist/server.mjs with Antigravity host _meta["antigravity.google/conversation_id"]
  // Even when conv-agy has a NEWER viewTimeMs AND newer Hook, host _meta must lock to conv-nraft!
  fs.writeFileSync(
    path.join(annDir, "conv-agy.pbtxt"),
    `title:"Antigravity Skills Security"  last_user_view_time:{seconds:${baseSec + 120}  nanos:0}\n`
  );

  const proc = spawn(
    process.execPath,
    [path.join(ROOT, "dist", "server.mjs"), `--data-dir=${dataDir}`],
    {
      env: {
        ...process.env,
        CONTEXT_DOCK_BRAIN_DIR: brainDir,
        CONTEXT_DOCK_ANNOTATIONS_DIR: annDir,
        CONTEXT_DOCK_PROJECTS_DIR: projDir,
      },
      stdio: ["pipe", "pipe", "pipe"],
    }
  );

  let buf = "";
  const pending = new Map();
  proc.stdout.on("data", (chunk) => {
    buf += chunk.toString("utf8");
    let nl;
    while ((nl = buf.indexOf("\n")) !== -1) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      try {
        const msg = JSON.parse(line);
        if (msg.id !== undefined && pending.has(msg.id)) {
          pending.get(msg.id)(msg);
          pending.delete(msg.id);
        }
      } catch {}
    }
  });

  let nextId = 1;
  const rpc = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => reject(new Error(`RPC timeout: ${method}`)), 5000);
      pending.set(id, (msg) => {
        clearTimeout(timer);
        resolve(msg);
      });
      proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    });

  try {
    await rpc("initialize", {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "antigravity-host-sim", version: "2.0.0" },
    });

    // Open Context Dock from Nraft.do conversation (host supplies antigravity.google/conversation_id in _meta)
    const openRes = await rpc("tools/call", {
      name: "open_context_dock",
      arguments: {},
      _meta: {
        "antigravity.google/conversation_id": "conv-nraft",
        "antigravity.google/artifacts_dir": path.join(brainDir, "conv-nraft"),
      },
    });
    const sc1 = openRes.result.structuredContent;
    assert.equal(sc1.ok, true);
    assert.equal(sc1.analysis.conversationId, "conv-nraft");
    assert.equal(sc1.activeConversationId, "conv-nraft");
    assert.equal(sc1.hostConversationId, "conv-nraft");
    assert.equal(sc1.isManualSelection, false);
    assert.equal(sc1.analysis.projectName, "Nraft.do");
    assert.equal(sc1.analysis.selectionReason, "host_context");

    // Manual switch to inspect conv-agy while preserving hostConversationId=conv-nraft
    const switchRes = await rpc("tools/call", {
      name: "cd_get_state",
      arguments: { conversationId: "conv-agy", hostConversationId: "conv-nraft" },
    });
    const sc2 = switchRes.result.structuredContent;
    assert.equal(sc2.analysis.conversationId, "conv-agy");
    assert.equal(sc2.activeConversationId, "conv-nraft");
    assert.equal(sc2.isManualSelection, true);

    // Return to active conversation without _meta (relies on frontend-forwarded hostConversationId)
    const backRes = await rpc("tools/call", {
      name: "cd_get_state",
      arguments: { hostConversationId: "conv-nraft" },
    });
    const sc3 = backRes.result.structuredContent;
    assert.equal(sc3.analysis.conversationId, "conv-nraft");
    assert.equal(sc3.activeConversationId, "conv-nraft");
    assert.equal(sc3.isManualSelection, false);
    assert.equal(sc3.analysis.projectName, "Nraft.do");
  } finally {
    proc.kill();
  }
});

test("MCP server tools/list exposes all 4 standard annotations on every tool", async () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const pluginRoot = path.resolve(testDir, "..");
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cd-ann-test-"));
  const child = spawn(process.execPath, [path.join(pluginRoot, "dist", "server.mjs"), `--data-dir=${tmpDir}`], {
    stdio: ["pipe", "pipe", "pipe"],
  });
  let buf = "";
  const pending = new Map();
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    buf += chunk;
    const lines = buf.split("\n");
    buf = lines.pop() || "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const msg = JSON.parse(line);
      if (msg.id && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
      }
    }
  });
  const rpc = (id, method, params = {}) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`RPC timeout: ${method}`)), 8000);
      pending.set(id, (msg) => {
        clearTimeout(timer);
        resolve(msg);
      });
      child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    });

  try {
    const init = await rpc(1, "initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "test", version: "1.0.0" },
    });
    assert.equal(init.result?.serverInfo?.name, "context-dock");
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");

    const listRes = await rpc(2, "tools/list", {});
    const tools = listRes.result?.tools || [];
    assert.equal(tools.length, 6);
    for (const t of tools) {
      assert.ok(t.annotations, `Missing annotations on ${t.name}`);
      for (const k of ["readOnlyHint", "destructiveHint", "idempotentHint", "openWorldHint"]) {
        assert.equal(typeof t.annotations[k], "boolean", `Expected boolean ${k} on ${t.name}`);
      }
      assert.equal(t.annotations.openWorldHint, false);
      assert.equal(t.annotations.destructiveHint, false);
    }
    const byName = new Map(tools.map((t) => [t.name, t]));
    assert.equal(byName.get("open_context_dock").annotations.readOnlyHint, true);
    assert.equal(byName.get("open_context_inline").annotations.readOnlyHint, true);
    assert.equal(byName.get("open_smart_handoff").annotations.readOnlyHint, true);
    assert.equal(byName.get("cd_get_state").annotations.readOnlyHint, true);
    assert.equal(byName.get("cd_build_handoff").annotations.readOnlyHint, true);
    assert.equal(byName.get("cd_update_settings").annotations.readOnlyHint, false);
  } finally {
    child.kill();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("Security Hardening: blocks conversationId, hostConversationId, hostArtifactsDir & tracked.transcriptPath traversal and symlinks", () => {
  const tmp = mkTmpDir("cd-sec-path-");
  try {
    const brainDir = path.join(tmp, "brain");
    const dataDir = path.join(tmp, "data");
    const outsideDir = path.join(tmp, "outside");
    fs.mkdirSync(brainDir, { recursive: true });
    fs.mkdirSync(dataDir, { recursive: true });

    const outsideTp = path.join(outsideDir, ".system_generated", "logs", "transcript.jsonl");
    writeJsonl(outsideTp, [{ step_index: 0, type: "USER_INPUT", content: "OUTSIDE_SECRET_DO_NOT_READ" }]);

    // Valid conversation inside brainDir
    const okTp = path.join(brainDir, "conv-safe-1", ".system_generated", "logs", "transcript.jsonl");
    writeJsonl(okTp, [{ step_index: 0, type: "USER_INPUT", content: "Safe conversation" }]);

    // Symlink inside brainDir pointing outside
    if (process.platform !== "win32") {
      fs.symlinkSync(outsideDir, path.join(brainDir, "conv-symlink"));
    }

    const mgr = new ContextDockManager({ dataDir, brainDirs: [brainDir] });

    // Unsafe conversationId rejected
    for (const badCid of ["../outside", "a/b", "a\\b", "..", ".", "conv\0bad"]) {
      assert.equal(isSafeConversationId(badCid), false);
      assert.equal(mgr.findTranscriptByConversationId(badCid), "");
    }
    assert.equal(isSafeConversationId("conv-safe-1"), true);

    // Symlink conversation inside brainDir escaping outside must be blocked
    if (process.platform !== "win32") {
      assert.equal(mgr.findTranscriptByConversationId("conv-symlink"), "");
    }

    // Tampered active-session.json pointing outside brainDir must NOT be trusted
    fs.writeFileSync(
      mgr.getActiveSessionPath(),
      JSON.stringify({
        active: { conversationId: "conv-tampered", transcriptPath: outsideTp },
        sessions: {
          "conv-tampered": { conversationId: "conv-tampered", transcriptPath: outsideTp },
        },
      })
    );
    assert.equal(mgr.findTranscriptByConversationId("conv-tampered"), "");

    // resolveCurrentConversation rejects unsafe hostConversationId & outside hostArtifactsDir
    const resBadHost = mgr.resolveCurrentConversation("", null, [], {
      hostConversationId: "../outside",
      hostArtifactsDir: outsideDir,
    });
    assert.notEqual(resBadHost.conversationId, "../outside");
    assert.notEqual(resBadHost.transcriptPath, outsideTp);

    const resOutsideArt = mgr.resolveCurrentConversation("conv-new-1", null, [], {
      hostConversationId: "conv-new-1",
      hostArtifactsDir: outsideDir,
    });
    assert.equal(resOutsideArt.transcriptPath, "", "outside hostArtifactsDir must be ignored");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("Security Hardening: redacts secrets BEFORE truncation across Handoff, buildCompactCommand, focus & customNote", () => {
  // Long directive where secret straddles char 177 truncation boundary
  const pad = "a".repeat(165);
  const longDirectiveWithSecret = `${pad} Bearer super_secret_bearer_token_999999999 and tail`;
  const compactLong = `${"b".repeat(60)} sk-proj-1234567890abcdef1234567890`;

  const handoff = buildHandoffDraft({
    analysis: {
      conversationId: "conv-redact",
      title: "Fix auth with https://alice:MyPass123!@db.internal/prod",
      firstSubstantivePrompt: 'Use "api_key": "live_secret_value_abc" and token: secret_yaml_tok_99',
      substantiveUserPrompts: [
        longDirectiveWithSecret,
        'API_KEY=plain_env_secret_7777 and GITHUB_TOKEN=ghp_1234567890abcdef1234567890',
        "Keep context under tokens: 45000 while testing AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz",
        compactLong,
      ],
      recentUserPrompts: [longDirectiveWithSecret, compactLong],
      lastAssistantSummary: "Updated Authorization: Bearer assistant_secret_token_888",
      touchedFiles: [],
      userTurns: 4,
      compactions: 0,
      score: 75,
      totalCtxTokens: 45000,
    },
    includeGit: false,
    customNote: "Remember DB_PASSWORD=my_super_secret_pw and //bob:pw123@redis.local/0",
  });

  const combined = `${handoff.prompt}\n${handoff.compactCommand}\n${handoff.focus?.objective || ""}`;
  for (const leaked of [
    "super_secret_bearer_token_999999999",
    "sk-proj-1234567890abcdef1234567890",
    "MyPass123!",
    "live_secret_value_abc",
    "secret_yaml_tok_99",
    "plain_env_secret_7777",
    "ghp_1234567890abcdef1234567890",
    "AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz",
    "assistant_secret_token_888",
    "my_super_secret_pw",
    "pw123",
  ]) {
    assert.equal(combined.includes(leaked), false, `Secret leaked into handoff output: ${leaked}`);
  }
  // Pure numeric token count should NOT be falsely redacted
  assert.ok(redactSecrets("Keep tokens: 45000").includes("45000"));
  assert.equal(buildCompactCommand({ substantiveUserPrompts: [compactLong] }).includes("sk-proj-"), false);
});

test("Security Hardening: 0600/0700 tightening, corrupted backups & unreadable refusal on state files (DT-02)", () => {
  const tmp = mkTmpDir("cd-sec-perm-");
  try {
    const dataDir = path.join(tmp, "data");
    const brainDir = path.join(tmp, "brain");
    fs.mkdirSync(dataDir, { recursive: true, mode: 0o755 });
    fs.mkdirSync(brainDir, { recursive: true });
    if (process.platform !== "win32") fs.chmodSync(dataDir, 0o755);

    const mgr = new ContextDockManager({ dataDir, brainDirs: [brainDir] });

    // 1. Corrupted settings.json -> backed up & rewritten cleanly with 0600/0700
    const brokenSettings = "{ \"displayMode\": BROKEN";
    fs.writeFileSync(mgr.getSettingsPath(), brokenSettings, { mode: 0o644 });
    mgr.saveSettings({ displayMode: "sidebar_only" });

    // 2. Corrupted active-session.json -> backed up & rewritten cleanly with 0600
    fs.writeFileSync(mgr.getActiveSessionPath(), "{ broken session", { mode: 0o644 });
    const tp = path.join(brainDir, "conv-p1", ".system_generated", "logs", "transcript.jsonl");
    writeJsonl(tp, [
      { step_index: 0, type: "USER_INPUT", content: "Hello" },
      { step_index: 1, type: "PLANNER_RESPONSE", input_tokens: 1000 },
    ]);
    mgr.recordSessionActivity({ conversationId: "conv-p1", transcriptPath: tp, workspace: tmp });

    // 3. Corrupted hook-state.json -> backed up & rewritten cleanly with 0600
    fs.writeFileSync(mgr.getHookStatePath(), "{ broken hook", { mode: 0o644 });
    mgr.saveSettings({ displayMode: "both", chatTrigger: "every_turn" });
    mgr.evaluateHealthHook({
      hookEventName: "PostInvocation",
      conversationId: "conv-p1",
      transcriptPath: tp,
      workspacePaths: [tmp],
    });

    const backupsDir = path.join(dataDir, "backups");
    const bakFiles = fs.readdirSync(backupsDir).filter((f) => f.endsWith(".bak"));
    assert.ok(bakFiles.length >= 3, "Expected backups for settings, session, and hook-state");

    if (process.platform !== "win32") {
      assert.equal(fs.statSync(dataDir).mode & 0o777, 0o700);
      assert.equal(fs.statSync(backupsDir).mode & 0o777, 0o700);
      assert.equal(fs.statSync(mgr.getSettingsPath()).mode & 0o777, 0o600);
      assert.equal(fs.statSync(mgr.getActiveSessionPath()).mode & 0o777, 0o600);
      assert.equal(fs.statSync(mgr.getHookStatePath()).mode & 0o777, 0o600);
      for (const bf of bakFiles) {
        assert.equal(fs.statSync(path.join(backupsDir, bf)).mode & 0o777, 0o600);
      }
      // Unreadable settings.json must refuse overwrite (skip if running as root)
      if (process.getuid && process.getuid() !== 0) {
        fs.chmodSync(mgr.getSettingsPath(), 0o000);
        try {
          assert.throws(() => mgr.saveSettings({ displayMode: "chat_only" }), /Cannot read settings/);
        } finally {
          fs.chmodSync(mgr.getSettingsPath(), 0o600);
        }
      }
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
