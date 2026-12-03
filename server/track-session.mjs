#!/usr/bin/env node
/**
 * Context Dock SessionStart Hook
 * Records active conversationId, transcriptPath, and workspace into `${PLUGIN_DATA}/active-session.json`.
 * Never blocks or fails — always exits 0 with `{}`.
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
    if (raw && raw.trim()) {
      const payload = JSON.parse(raw);
      const conversationId = payload.conversationId || payload.conversation_id || "";
      const transcriptPath = payload.transcriptPath || payload.transcript_path || "";
      const wsList = Array.isArray(payload.workspacePaths) ? payload.workspacePaths : [];
      const workspace = wsList[0] || payload.cwd || "";
      const projectId =
        payload.projectId || payload.project_id || process.env.ANTIGRAVITY_PROJECT_ID || "";
      const manager = new ContextDockManager();
      manager.recordSessionActivity({ conversationId, transcriptPath, workspace, projectId });
    }
  } catch {
    // Never interrupt Antigravity session startup
  }
  process.stdout.write("{}\n");
}

main().catch(() => {
  process.stdout.write("{}\n");
});
