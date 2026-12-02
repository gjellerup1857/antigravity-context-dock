---
name: context-dock
description: Open the full Context Dock side panel or sidebar dashboard to monitor live conversation health, inspect the horizontal or vertical color-coded Turn Minimap, browse all recent conversations across projects, replay the interactive spotlight onboarding tour, and configure display mode (chat + sidebar, chat only, or sidebar only) and alert triggers. Use when the user types /context-dock or wants to configure Context Dock settings or browse all chats. Not for a quick inline chat health card (use context) or immediate handoff generation (use handoff).
---

# Context Dock Full Dashboard & Settings (`/context-dock`)

Immediately call the `open_context_dock` MCP tool (from `context-dock-server`).

## Guidelines
- Pass `tab: "settings"` if the user explicitly asks to configure display locations, alert frequency, token thresholds, or replay the onboarding guide.
- Pass `tab: "sessions"` if the user asks to compare or inspect all recent conversations.
- Otherwise omit `tab` to open the live health dashboard (`health`).
- After calling the tool, confirm in one concise sentence that Context Dock is open in the side pane (or sidebar).
