#!/usr/bin/env node
/**
 * Context Dock PreInvocation / PostInvocation Health Hook
 * - Updates active-session tracking on every invocation.
 * - On PostInvocation, evaluates real transcript health and emits a 0-token user-only
 *   color-coded health strip via official `metadata.user_markdown` (`systemMessage: ""`),
 *   respecting `displayMode`, `chatTrigger`, and per-conversation anti-spam state.
 * Never blocks or fails — always exits 0 with valid JSON.
 */

import { ContextDockManager } from "./core.mjs";

async function readStdin() {
  let buf = "";
  for await (const chunk of process.stdin) {
    buf += chunk.toString("utf8");
  }
  return buf;
}

async function main() {
  try {
    const raw = await readStdin();
    if (!raw || !raw.trim()) {
      process.stdout.write("{}\n");
      return;
    }
    const payload = JSON.parse(raw);
    const manager = new ContextDockManager();
    const result = manager.evaluateHealthHook(payload);
    process.stdout.write(JSON.stringify(result || {}) + "\n");
  } catch {
    process.stdout.write("{}\n");
  }
}

main().catch(() => {
  process.stdout.write("{}\n");
});
