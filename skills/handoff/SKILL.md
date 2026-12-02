---
name: handoff
description: Open the interactive inline Smart Handoff card inside chat to distill the current conversation's goal, modified files, git diff summary, and next steps into a clean handoff prompt and launch a fresh conversation in one click. Use when the user types /handoff or wants to migrate an overloaded or compacted chat into a fresh session without losing progress. Not for inspecting the turn-by-turn health minimap (use context) or changing alert and display settings (use context-dock).
---

# Inline Smart Handoff (`/handoff`)

Immediately call the `open_smart_handoff` MCP tool (from `context-dock-server`).

## Guidelines
- Let the interactive card present the editable handoff summary and one-click "Start Fresh Conversation" action (`target: "new"`).
- After calling `open_smart_handoff`, add only a brief one-sentence note telling the user they can review or trim the handoff sections in the card and launch a clean conversation directly.
- Never silently execute git write commands or modify repository files when generating a handoff summary.
