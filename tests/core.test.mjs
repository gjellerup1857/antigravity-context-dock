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
  buildHandoffDraft,
  hexToChatSymbol,
  normalizeSettings,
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
