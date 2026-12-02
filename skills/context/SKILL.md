---
name: context
description: Show an interactive inline Context Dock card inside chat with the current conversation's health score, color-coded Turn Minimap, compaction boundaries, top token bloat culprits, and quick handoff action. Use when the user types /context or asks about conversation health, token usage, context rot, or whether to start a new chat. Not for opening the full side-panel manager and settings (use context-dock) or jumping straight into generating a Smart Handoff summary (use handoff).
---

# Inline Context Health Card (`/context`)

Immediately call the `open_context_inline` MCP tool (from `context-dock-server`) with `{ mode: "health" }`.

## Guidelines
- Do NOT dump raw transcript statistics as long markdown tables when the interactive inline card renders everything cleanly.
- After calling `open_context_inline`, respond with one short sentence summarizing the current health band (e.g., Healthy / Drifting / Fatigued / Context Rot) and telling the user they can click any turn block in the card or switch to Smart Handoff directly inside the card.
- Never claim to inspect or fabricate metrics beyond what `open_context_inline` returned.
