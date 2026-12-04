#!/usr/bin/env node
/**
 * Context Dock MCP App Server (stdio)
 *
 * Surfaces:
 *  1. ui://context-dock/panel.html  -> Side Panel (`aux_pane`) + Left Sidebar (`global`) via `open_context_dock`
 *  2. ui://context-dock/inline.html -> Inline Chat Cards (no entrypoints!) via `open_context_inline` & `open_smart_handoff`
 *
 * Token-efficient design:
 *  - Only 3 lightweight model-visible tools (`open_context_dock`, `open_context_inline`, `open_smart_handoff`)
 *  - All live refreshes, conversation switching, settings persistence & handoff recomputation
 *    are strictly `visibility: ["app"]` (0 extra tokens in LLM context).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  RESOURCE_MIME_TYPE,
  registerAppResource,
  registerAppTool,
} from "@modelcontextprotocol/ext-apps/server";
import {
  COLOR_PRESETS,
  ContextDockManager,
  DEFAULT_SETTINGS,
  VALID_BAR_STYLES,
  VALID_CHAT_TRIGGERS,
  VALID_DISPLAY_MODES,
  VALID_LOCALES,
  VALID_ORIENTATIONS,
  analyzeTranscript,
  buildCompactCommand,
  buildHandoffDraft,
  formatTokensCompact,
} from "./core.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = path.resolve(__dirname, "..");
const PANEL_URI = "ui://context-dock/panel.html";
const INLINE_URI = "ui://context-dock/inline.html";

function parseCliArgs(argv) {
  let dataDir = process.env.PLUGIN_DATA || "";
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--data-dir=")) dataDir = a.slice("--data-dir=".length);
    else if (a === "--data-dir" && argv[i + 1]) dataDir = argv[++i];
  }
  return { dataDir };
}

function loadBundledHtml(filename, envVar) {
  const candidates = [
    process.env[envVar],
    path.join(__dirname, filename),
    path.join(PLUGIN_ROOT, "dist", filename),
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return fs.readFileSync(p, "utf8");
  }
  throw new Error(`Context Dock UI bundle "${filename}" not found. Run 'npm run build'.`);
}

function okResult(text, structuredContent) {
  return {
    content: [{ type: "text", text }],
    structuredContent,
  };
}

function errResult(err) {
  const msg = err instanceof Error ? err.message : String(err);
  return {
    isError: true,
    content: [{ type: "text", text: `Error: ${msg}` }],
    structuredContent: { ok: false, error: msg },
  };
}

async function main() {
  const { dataDir } = parseCliArgs(process.argv.slice(2));
  const manager = new ContextDockManager({ dataDir });

  const server = new McpServer(
    { name: "context-dock", version: "1.6.2" },
    { capabilities: { resources: {}, tools: {} } }
  );

  async function getMcpRoots() {
    try {
      const caps = server.server.getClientCapabilities();
      if (caps?.roots) {
        const res = await server.server.listRoots();
        if (Array.isArray(res?.roots)) return res.roots;
      }
    } catch {}
    return [];
  }

  function extractHostHints(extra) {
    const out = { conversationId: "", artifactsDir: "", projectId: "", workspace: "" };
    if (!extra || typeof extra !== "object") return out;
    const sources = [
      extra._meta,
      extra._meta?.["com.google.antigravity/context"],
      extra._meta?.["com.google.antigravity"],
      extra._meta?.antigravity,
      extra.requestInfo,
    ].filter((s) => s && typeof s === "object");
    for (const s of sources) {
      if (!out.conversationId) {
        const cid =
          s["antigravity.google/conversation_id"] ||
          s["com.google.antigravity/conversation_id"] ||
          s.conversationId ||
          s.conversation_id ||
          s.cascadeId ||
          s.cascade_id ||
          s["antigravity.google/root_conversation_id"] ||
          "";
        if (typeof cid === "string" && cid.trim()) out.conversationId = cid.trim();
      }
      if (!out.artifactsDir) {
        const ad =
          s["antigravity.google/artifacts_dir"] ||
          s["com.google.antigravity/artifacts_dir"] ||
          s.artifactsDir ||
          s.artifactDirectoryPath ||
          "";
        if (typeof ad === "string" && ad.trim()) out.artifactsDir = ad.trim();
      }
      if (!out.projectId) {
        const pid =
          s["antigravity.google/project_id"] ||
          s["com.google.antigravity/project_id"] ||
          s.projectId ||
          s.project_id ||
          "";
        if (typeof pid === "string" && pid.trim()) out.projectId = pid.trim();
      }
      if (!out.workspace) {
        const ws =
          s["antigravity.google/workspace"] ||
          s.workspace ||
          s.workspacePath ||
          s.workspace_path ||
          s.cwd ||
          "";
        if (typeof ws === "string" && ws.trim()) out.workspace = ws.trim();
      }
    }
    return out;
  }

  async function buildStatePayload({
    conversationId = "",
    hostConversationId = "",
    hostArtifactsDir = "",
    workspace = "",
    initialTab = "health",
    includeSessions = true,
  } = {}) {
    const settings = manager.getSettings();
    const mcpRoots = await getMcpRoots();
    const envMeta = manager.collectEnvironmentMetadata();
    const autoConv = manager.resolveCurrentConversation("", settings, mcpRoots, {
      envMeta,
      hostConversationId,
      hostArtifactsDir,
    });
    const resolvedConv =
      conversationId && conversationId !== autoConv.conversationId
        ? manager.resolveCurrentConversation(conversationId, settings, mcpRoots, {
            envMeta,
            hostConversationId,
            hostArtifactsDir,
          })
        : autoConv;

    const rawAnalysis = analyzeTranscript(
      resolvedConv.transcriptPath,
      resolvedConv.conversationId,
      settings
    );
    const analysis = manager.enrichAnalysis(rawAnalysis, resolvedConv, envMeta);
    const resolvedWorkspace = manager.resolveWorkspace(
      workspace || analysis.workspace || resolvedConv.workspace,
      mcpRoots,
      resolvedConv.conversationId
    );
    const sessions = includeSessions
      ? manager.listRecentConversations(50, settings, {
          envMeta,
          activeConversationId: autoConv.conversationId || "",
          includeBackground: false,
        })
      : [];
    const handoff = buildHandoffDraft({
      analysis,
      workspace: resolvedWorkspace,
    });
    const activeConversationId = autoConv.conversationId || "";
    const isManualSelection = Boolean(
      conversationId && activeConversationId && conversationId !== activeConversationId
    );
    const currentProject =
      resolvedConv.currentRootProject ||
      (analysis.projectName
        ? {
            id: analysis.projectId || "",
            name: analysis.projectName,
            folderPath: resolvedWorkspace,
          }
        : null);

    const registeredProjects = Array.from(envMeta.projectsIndex.byId.values())
      .filter((p) => p.name && p.id !== "outside-of-project")
      .map((p) => ({
        id: p.id,
        name: p.name,
        isSidecar: Boolean(p.isSidecar),
      }));

    return {
      ok: true,
      initialTab,
      workspace: resolvedWorkspace,
      currentProject,
      registeredProjects,
      activeConversationId,
      hostConversationId: hostConversationId || "",
      isManualSelection,
      settings,
      defaults: DEFAULT_SETTINGS,
      colorPresets: COLOR_PRESETS,
      analysis,
      handoff,
      compactCommand: buildCompactCommand(analysis),
      sessions,
      dataDir: manager.dataDir,
    };
  }

  // ── UI Resources ─────────────────────────────────────────────

  registerAppResource(
    server,
    "Context Dock Panel UI",
    PANEL_URI,
    {
      description:
        "Side panel and sidebar dashboard for conversation health monitoring, Turn Minimap, multi-session overview, onboarding guide, and settings.",
      mimeType: RESOURCE_MIME_TYPE,
    },
    async () => ({
      contents: [
        {
          uri: PANEL_URI,
          mimeType: RESOURCE_MIME_TYPE,
          text: loadBundledHtml("panel.html", "CONTEXT_DOCK_PANEL_HTML"),
          _meta: { ui: { prefersBorder: false } },
        },
      ],
    })
  );

  registerAppResource(
    server,
    "Context Dock Inline UI",
    INLINE_URI,
    {
      description:
        "Inline chat card UI for real-time conversation health diagnostics and one-click Smart Handoff directly inside the chat stream.",
      mimeType: RESOURCE_MIME_TYPE,
    },
    async () => ({
      contents: [
        {
          uri: INLINE_URI,
          mimeType: RESOURCE_MIME_TYPE,
          text: loadBundledHtml("inline.html", "CONTEXT_DOCK_INLINE_HTML"),
          _meta: { ui: { prefersBorder: false } },
        },
      ],
    })
  );

  // ── Model-Visible Tools (3 lightweight entrypoints) ──────────

  registerAppTool(
    server,
    "open_context_dock",
    {
      title: "Context Dock",
      description:
        "Open the Context Dock side panel or sidebar dashboard to inspect conversation context health, color-coded Turn Minimap, all recent sessions, onboarding guide, and display/alert settings.",
      inputSchema: {
        tab: z
          .enum(["health", "sessions", "settings"])
          .optional()
          .describe("Initial tab ('health', 'sessions', or 'settings')."),
        conversationId: z
          .string()
          .optional()
          .describe("Optional conversation ID to inspect."),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      _meta: {
        ui: { resourceUri: PANEL_URI },
        "com.google.antigravity/ui": {
          entrypoints: [
            { type: "aux_pane", title: "Context Dock" },
            { type: "global", title: "Context Dock" },
          ],
        },
      },
    },
    async (args = {}, extra = {}) => {
      try {
        const hostHints = extractHostHints(extra);
        const payload = await buildStatePayload({
          conversationId: args.conversationId || "",
          hostConversationId: hostHints.conversationId || "",
          hostArtifactsDir: hostHints.artifactsDir || "",
          workspace: hostHints.workspace || "",
          initialTab: args.tab || "health",
          includeSessions: true,
        });
        const a = payload.analysis;
        return okResult(
          `Context Dock opened — Health ${a.score}/100 (${a.band}), ${formatTokensCompact(
            a.totalCtxTokens
          )} tokens, ${a.userTurns} turns, ${a.compactions} compactions.`,
          payload
        );
      } catch (err) {
        return errResult(err);
      }
    }
  );

  registerAppTool(
    server,
    "open_context_inline",
    {
      title: "Inline Context Health",
      description:
        "Show an interactive inline Context Dock card inside chat with the current conversation's health score, color-coded Turn Minimap, top token bloat culprits, and Smart Handoff button.",
      inputSchema: {
        mode: z
          .enum(["health", "handoff"])
          .optional()
          .describe("Card view mode ('health' or 'handoff')."),
        conversationId: z
          .string()
          .optional()
          .describe("Optional conversation ID to inspect."),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      _meta: {
        ui: { resourceUri: INLINE_URI },
      },
    },
    async (args = {}, extra = {}) => {
      try {
        const hostHints = extractHostHints(extra);
        const payload = await buildStatePayload({
          conversationId: args.conversationId || "",
          hostConversationId: hostHints.conversationId || "",
          hostArtifactsDir: hostHints.artifactsDir || "",
          workspace: hostHints.workspace || "",
          initialTab: args.mode || "health",
          includeSessions: false,
        });
        const a = payload.analysis;
        return okResult(
          `Inline Context Health card opened — ${a.score}/100 (${a.band}), ${formatTokensCompact(
            a.totalCtxTokens
          )} tokens across ${a.userTurns} turns (${a.compactions} compactions).`,
          payload
        );
      } catch (err) {
        return errResult(err);
      }
    }
  );

  registerAppTool(
    server,
    "open_smart_handoff",
    {
      title: "Smart Handoff",
      description:
        "Open the inline Smart Handoff card inside chat to review a distilled summary of goals, modified files, and git status, and launch a clean fresh conversation in one click.",
      inputSchema: {
        conversationId: z
          .string()
          .optional()
          .describe("Optional conversation ID to distill."),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      _meta: {
        ui: { resourceUri: INLINE_URI },
      },
    },
    async (args = {}, extra = {}) => {
      try {
        const hostHints = extractHostHints(extra);
        const payload = await buildStatePayload({
          conversationId: args.conversationId || "",
          hostConversationId: hostHints.conversationId || "",
          hostArtifactsDir: hostHints.artifactsDir || "",
          workspace: hostHints.workspace || "",
          initialTab: "handoff",
          includeSessions: false,
        });
        const h = payload.handoff;
        return okResult(
          `Smart Handoff card ready (~${formatTokensCompact(
            h.estimatedPromptTokens
          )} tokens, saving ~${formatTokensCompact(h.estimatedSavedTokens)} tokens).`,
          payload
        );
      } catch (err) {
        return errResult(err);
      }
    }
  );

  // ── App-Only Tools (visibility: ["app"], 0 model context overhead) ──

  registerAppTool(
    server,
    "cd_get_state",
    {
      title: "Refresh Context Dock State",
      description: "Fetch fresh conversation health analysis, session list, and settings.",
      inputSchema: {
        conversationId: z.string().optional(),
        hostConversationId: z.string().optional(),
        includeSessions: z.boolean().optional(),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      _meta: {
        ui: { resourceUri: PANEL_URI, visibility: ["app"] },
      },
    },
    async (args = {}, extra = {}) => {
      try {
        const hostHints = extractHostHints(extra);
        const payload = await buildStatePayload({
          conversationId: args.conversationId || "",
          hostConversationId: hostHints.conversationId || args.hostConversationId || "",
          hostArtifactsDir: hostHints.artifactsDir || "",
          workspace: hostHints.workspace || "",
          includeSessions: args.includeSessions !== false,
        });
        return okResult("Refreshed", payload);
      } catch (err) {
        return errResult(err);
      }
    }
  );

  registerAppTool(
    server,
    "cd_update_settings",
    {
      title: "Update Context Dock Settings",
      description: "Persist display mode, chat alert trigger, thresholds, orientation, or onboarding state.",
      inputSchema: {
        displayMode: z.enum(VALID_DISPLAY_MODES).optional(),
        chatTrigger: z.enum(VALID_CHAT_TRIGGERS).optional(),
        minimapOrientation: z.enum(VALID_ORIENTATIONS).optional(),
        barStyle: z.enum(VALID_BAR_STYLES).optional(),
        colors: z
          .object({
            healthy: z.string().optional(),
            drifting: z.string().optional(),
            fatigued: z.string().optional(),
            rot: z.string().optional(),
            compaction: z.string().optional(),
          })
          .optional(),
        warnTokens: z.number().optional(),
        orangeTokens: z.number().optional(),
        redTokens: z.number().optional(),
        contextWindowTokens: z.number().optional(),
        onboardingCompleted: z.boolean().optional(),
        locale: z.enum(VALID_LOCALES).optional(),
        conversationId: z.string().optional(),
        hostConversationId: z.string().optional(),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      _meta: {
        ui: { resourceUri: PANEL_URI, visibility: ["app"] },
      },
    },
    async (args = {}, extra = {}) => {
      try {
        const { conversationId, hostConversationId, ...patch } = args;
        const hostHints = extractHostHints(extra);
        manager.saveSettings(patch);
        const payload = await buildStatePayload({
          conversationId: conversationId || "",
          hostConversationId: hostHints.conversationId || hostConversationId || "",
          hostArtifactsDir: hostHints.artifactsDir || "",
          workspace: hostHints.workspace || "",
          includeSessions: true,
        });
        return okResult("Settings updated", payload);
      } catch (err) {
        return errResult(err);
      }
    }
  );

  registerAppTool(
    server,
    "cd_build_handoff",
    {
      title: "Rebuild Smart Handoff Draft",
      description: "Regenerate the Smart Handoff markdown prompt with custom section toggles.",
      inputSchema: {
        conversationId: z.string().optional(),
        hostConversationId: z.string().optional(),
        includeGoal: z.boolean().optional(),
        includeFiles: z.boolean().optional(),
        includeGit: z.boolean().optional(),
        includeRecentRequests: z.boolean().optional(),
        includeTranscriptRef: z.boolean().optional(),
        customNote: z.string().optional(),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      _meta: {
        ui: { resourceUri: INLINE_URI, visibility: ["app"] },
      },
    },
    async (args = {}, extra = {}) => {
      try {
        const settings = manager.getSettings();
        const mcpRoots = await getMcpRoots();
        const envMeta = manager.collectEnvironmentMetadata();
        const hostHints = extractHostHints(extra);
        const resolvedConv = manager.resolveCurrentConversation(
          args.conversationId || "",
          settings,
          mcpRoots,
          {
            envMeta,
            hostConversationId: hostHints.conversationId || args.hostConversationId || "",
            hostArtifactsDir: hostHints.artifactsDir || "",
          }
        );
        const rawAnalysis = analyzeTranscript(
          resolvedConv.transcriptPath,
          resolvedConv.conversationId,
          settings
        );
        const analysis = manager.enrichAnalysis(rawAnalysis, resolvedConv, envMeta);
        const resolvedWorkspace = manager.resolveWorkspace(
          analysis.workspace || resolvedConv.workspace,
          mcpRoots,
          resolvedConv.conversationId
        );
        const handoff = buildHandoffDraft({
          analysis,
          workspace: resolvedWorkspace,
          includeGoal: args.includeGoal !== false,
          includeFiles: args.includeFiles !== false,
          includeGit: args.includeGit !== false,
          includeRecentRequests: args.includeRecentRequests !== false,
          includeTranscriptRef: args.includeTranscriptRef !== false,
          customNote: args.customNote || "",
        });
        return okResult("Handoff draft rebuilt", { ok: true, handoff });
      } catch (err) {
        return errResult(err);
      }
    }
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("[context-dock] Fatal error:", err);
  process.exit(1);
});
