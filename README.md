<p align="center">
  <img src="assets/logo.svg" alt="Context Dock Logo" width="84" height="84" />
</p>

<h1 align="center">Context Dock</h1>

<p align="center">
  <strong>Catch Antigravity Context Rot before your agent starts forgetting constraints — and migrate bloated 400k-token chats into a clean ~700-token session in one click (saving 99% context overhead).</strong>
</p>

<p align="center">
  <em>在 Antigravity 開始遺忘規格、重複犯錯前即時預警：以 0 模型 Token 成本監控五維對話健康度，並透過一鍵 Smart Handoff 將 400k Token 膨脹長對話濃縮為 ~700 Token 全新對話（立省 99% 上下文負擔）。</em>
</p>

<p align="center">
  <a href="https://m8ven.ai/mcp/gjellerup1857/antigravity-context-dock?s=readme"><img src="https://m8ven.ai/badge/mcp/gjellerup1857/antigravity-context-dock" alt="M8ven Verified" /></a>
  <a href="https://github.com/gjellerup1857/antigravity-context-dock/releases/latest"><img src="https://img.shields.io/badge/version-v1.6.2-4f46e5?style=flat-square" alt="Version v1.6.2" /></a>
  <img src="https://img.shields.io/badge/runtime_deps-0_(self--contained)-16a34a?style=flat-square" alt="Zero runtime dependencies" />
  <img src="https://img.shields.io/badge/chat_hook_cost-0_LLM_tokens-0284c7?style=flat-square" alt="Zero LLM tokens" />
  <img src="https://img.shields.io/badge/agy_plugin_validate-passing-16a34a?style=flat-square" alt="agy plugin validate passing" />
  <img src="https://img.shields.io/badge/license-MIT-64748b?style=flat-square" alt="MIT License" />
</p>

---

## What Problem It Solves & Value Delivered

- **Problem Solved**: Eliminates silent **Context Rot** in long AI sessions — where early constraints fade, fixed bugs reappear, auto-compaction drops token counts to create a false sense of freshness, token-spiking tool calls stay invisible, and manually summarizing 400k-token sessions to open a new chat wastes 5–10 minutes every cycle.
- **Value Delivered**: Turns real local `transcript.jsonl` & `.pbtxt` telemetry into a 5-dimension health score (`0–100`), color-coded Turn Minimap with blue compaction dividers, Top 5 Bloat Culprits attribution, **0-LLM-token** chat alert strips, and **1-click Smart Handoff** (compressing bloated chats into ~700 tokens with active-topic focus, nested Git discovery, and pre-truncation secret redaction — saving up to 99% context overhead). Hardened with path/symlink traversal blocking and `0600`/`0700` local state protection (23/23 tests passing).

---

## Before vs. After Context Dock

| Workflow | Before (Flying Blind in Long Chats) | After (With Context Dock) |
| :--- | :--- | :--- |
| **Spotting Context Rot** | Replies quietly degrade, early constraints get forgotten, and fixed bugs reappear without warning. | Real-time **5-dimension Health Score (0–100)** + customizable **Turn Minimap** + **0-token chat status alerts** notify you the moment context drifts or compacts. |
| **Post-Compaction Blind Spot** | Seeing token count drop after auto-compaction tricks you into thinking a heavily summarized chat is still fresh. | Tracks cumulative compaction distortion (`CHECKPOINT`), turn dilution, and error noise alongside waterline tokens, marking exact blue compaction boundaries on the timeline. |
| **Pinpointing Token Spikes** | No visibility into which `run_command` log dump or giant `read_file` bloated the conversation. | **Top Context Bloat Culprits** ranks the exact turns, tools, and file/command targets responsible for the biggest token jumps. |
| **Starting a Fresh Session** | Spending 5–10 minutes manually summarizing decisions, modified files, and git changes into a new chat. | Run `/handoff` (or click **Smart Handoff**) to auto-distill goals, directives, touched files, and read-only `git status/diff --stat` into ~700 tokens and launch a fresh chat via `target:new` in one click. |

---

## Compatibility & Supported Terminals

| Host / Platform | Support | Available Capabilities |
| :--- | :---: | :--- |
| **Antigravity Desktop App (2.0+)** | ✅ Full | Bounded `404px` Micro Inline Cards (`/context`, `/handoff`), Side Panel (`aux_pane`), Left Sidebar (`global` multi-session dashboard), Spotlight Onboarding, 0-token `PostInvocation` chat bars & 1-click `target:new` Smart Handoff |
| **Antigravity IDE** | ✅ Full | Inline Chat Cards (`/context`, `/handoff`), Side Panel (`aux_pane`), 0-token `PostInvocation` alerts & Smart Handoff |
| **Antigravity CLI (`agy`)** | ✅ Supported | Reads `~/.gemini/antigravity-cli/brain/` transcripts, runs `SessionStart` & `PostInvocation` 0-token health hooks, `/context` & `/handoff` skills, and passes `agy plugin validate` (interactive UI panels require Desktop/IDE) |
| **Operating Systems** | ✅ Cross-Platform | **macOS**, **Windows**, and **Linux** (requires **Node.js ≥ 18.0.0**, zero external runtime dependencies) |

---

## Key Capabilities

**Context Dock** turns your live local `transcript.jsonl` telemetry into an editorial `14px+`, zero-emoji health monitor across **both the chat stream and the right side panel** out of the box:

- **Color-Coded Turn Minimap (Horizontal & Vertical):** Every conversation turn is painted by real attention health (Healthy → Drifting → Fatigued → Context Rot) with blue dividers marking exact auto-compaction boundaries. Click any block to inspect that turn's token spike and tool calls.
- **0-Token Chat Health Bars (Official Hook Protocol):** Uses Antigravity's official `PostInvocation` hook with `systemMessage: ""` and `metadata.user_markdown` to display compact geometric strips (`[▱▰|▰]`) without spending a single LLM token — protected by strict anti-spam state tracking.
- **Dual-Surface by Default + 3-Step Spotlight Onboarding:** Installs with **Both** (0-token chat health bar + right side panel) enabled. On first open, a dimmed spotlight coachmark walks you through the health gauge, Smart Handoff, and **Settings** (accessible from the panel or left sidebar **Plugins → Context Dock**), where you can switch between **Both / Chat Only / Sidebar Only** and tune alert triggers anytime.
- **Top Context Bloat Culprits:** Pinpoints the exact `run_command`, `read_file`, or tool calls that caused the largest single-step token jumps.
- **One-Click Smart Handoff (`/handoff`):** Distills your primary goal, recent directives, touched files, and a live read-only `git status` / `git diff --stat` snapshot into a clean ~700-token handoff prompt — and launches a fresh conversation in one click via native `target: "new"` dispatch (with automatic clipboard fallback in full-page sidebar view).
- **Customizable Progress Bar Shape & Any `#RRGGBB` Colors:** Rounded rectangles + **Soft Pastel** palette by default (switchable between **Rounded Rect**, **Capsule Pill**, **Sharp Square**, and **Circle Dot**), 4 curated palettes (Soft Pastel, Classic, Ocean Coral, Colorblind Safe), and 5 independent color pickers + hex inputs with instant live preview synced across the dashboard, inline cards, and 0-token chat alerts.
- **100% Local & Zero Runtime Dependencies:** Self-contained esbuild bundles (`dist/server.mjs`, `dist/panel.html`, `dist/inline.html`, `scripts/*.mjs`). No external servers, no telemetry, no `node_modules` required after install.

---

## Visual Showcase

### 1. Live Health Dashboard, Color-Coded Turn Minimap & Top Bloat Culprits
Inspect your 5-dimension Context Health Score (`0–100`), switch Turn Minimap between **Horizontal** and **Vertical** modes, click any turn block to inspect its delta, identify the top 5 token consumers, and trigger **Smart Handoff** or copy a tailored `/compact` command.

<p align="center">
  <img src="assets/screenshots/01-health-dashboard.png" alt="Context Dock Health Dashboard" width="660" />
</p>

### 2. 3-Step Dimmed Spotlight Onboarding Tour
On first open, a local dimmed spotlight highlights (1) the Health Gauge & Turn Minimap, (2) One-Click Smart Handoff, and (3) `⚙ Settings` (plus left sidebar **Plugins → Context Dock**). Replay anytime from `? Guide` or Settings.

<p align="center">
  <img src="assets/screenshots/02-spotlight-onboarding.png" alt="Context Dock Spotlight Onboarding" width="660" />
</p>

### 3. Purpose-Built Micro Inline Chat Cards (`/context` & `/handoff`)
Crafted with editorial `14px+` typography, crisp 1.5px vector icons (zero emoji), a 3-column Swiss metric trio, and a bounded `404px` width on a transparent borderless canvas:

<p align="center">
  <img src="assets/screenshots/05-inline-health-compact.png" alt="Context Dock Micro Inline Status Card" width="430" />
</p>

<p align="center">
  <img src="assets/screenshots/03-inline-handoff-dark.png" alt="Context Dock Compact Inline Smart Handoff Dark Mode" width="560" />
</p>

### 4. Display Surfaces, Bar Shape & Custom Color Settings (Synced Live with Hooks)
Choose **Both (Default)**, **Chat Only**, or **Sidebar Only**, pick your **Progress Bar & Block Shape** (default: **Rounded Rect**), select a preset palette or enter any custom `#RRGGBB` hex colors with live preview, tune 0-token alert triggers, and customize token thresholds.

<p align="center">
  <img src="assets/screenshots/04-settings-dual-mode.png" alt="Context Dock Display and Alert Settings" width="660" />
</p>

---

## Commands & Entrypoints

| Trigger | Surface | What It Does |
| :--- | :--- | :--- |
| **`/context`** | Inline Chat Card | Renders an interactive health gauge, Turn Minimap, and top 3 token culprits directly inside the conversation stream. |
| **`/handoff`** | Inline Chat Card | Opens the Smart Handoff composer with live `git status` snapshot, token-savings estimate, and 1-click fresh chat launcher. |
| **`/context-dock`** | Right Side Panel (`aux_pane`) | Opens the full 3-tab dashboard (**Health**, **Sessions**, **Settings**) with spotlight onboarding. |
| **Left Sidebar → `Plugins → Context Dock`** | Full-Page View (`global`) | Browse health across all local conversations and adjust global display surfaces, alert triggers, palette, and thresholds. |
| **Automatic 0-Token Chat Bar** | `PostInvocation` Hook | Quietly appends a compact zero-emoji geometric strip (`[▱▰|▰]`) via `metadata.user_markdown` (`systemMessage: ""`) only when your chosen trigger fires. |

---

## How the 5-Dimension Health Score Works

Context Dock reads real metrics from Antigravity's local `transcript.jsonl` (`input_tokens + cache_read_tokens`, `CHECKPOINT` compactions, `USER_INPUT` turns, `PLANNER_RESPONSE` steps, and `ERROR_MESSAGE` / error statuses):

1. **Context Waterline Pressure (up to -48 pts):** Smooth piecewise penalty against your customizable yellow (`120k`), orange (`250k`), and red (`400k`) token thresholds.
2. **Compaction Distortion (up to -24 pts):** `-8 pts` per automatic `CHECKPOINT` / `<CONTEXT_SUMMARY>`, because compaction irreversibly abstracts early constraints — preventing false "100% healthy" readings right after compaction.
3. **Turn & Reasoning Dilution (up to -16 pts):** Gradual penalty past 10 user turns and 50 planner steps to reflect multi-topic attention drift.
4. **Error & Retry Noise (up to -12 pts):** `-2 pts` per tool/API error to reflect debugging dead-end pollution.
5. **Prompt Cache Hit Rate (diagnostic metric):** Displays real `cache_read_tokens / total_ctx_tokens` efficiency alongside peak token usage.

| Health Band | Score / Waterline | Recommendation |
| :--- | :--- | :--- |
| 🟢 **Healthy** | `75–100` & `< 120k` | Crisp and focused — keep going. |
| 🟡 **Drifting** | `50–74` or `120k–249k` | Inspect Turn Minimap / culprits if replies feel slower. |
| 🟠 **Fatigued** | `28–49` or `250k–399k` | Consider `/compact` or preparing `/handoff` soon. |
| 🔴 **Context Rot** | `< 28` or `>= 400k` | Run `/handoff` to launch a clean 🟢 conversation in 1 click. |

---

## Installation

### Option 1: Install via Antigravity CLI (Recommended)

This repository includes pre-built zero-dependency bundles (`dist/` and `scripts/`), so no `npm install` is required:

```bash
agy plugin install https://github.com/gjellerup1857/antigravity-context-dock
```

### Option 2: Install from Source
```bash
git clone https://github.com/gjellerup1857/antigravity-context-dock.git
cd antigravity-context-dock
npm ci
npm run build
npm test
./install.sh          # or .\install.ps1 on Windows
```

### Verify Installation
```bash
agy plugin validate ~/.gemini/config/plugins/context-dock
```

---

## Architecture & Privacy

- **Token-Efficient MCP Server:** Exposes only 3 lightweight model-visible tools (`open_context_dock`, `open_context_inline`, `open_smart_handoff`). All live refreshes, conversation switching, settings persistence, and handoff recomputation run over `visibility: ["app"]` tools that consume **0 LLM context tokens**.
- **Shared Persistent Settings:** Both the MCP App and Hooks read/write `${PLUGIN_DATA}/settings.json` atomically, so changing Display Surfaces or Alert Timing takes effect on the very next turn without restarting Antigravity.
- **Fail-Safe Hooks:** `track-session.mjs` and `health-hook.mjs` always exit `0` with valid JSON and never block or interrupt your chat.
- **Read-Only Local Processing:** Reads only your local `~/.gemini/antigravity/brain/` transcripts and optional read-only `git status` / `git diff --stat` (via `execFileSync` with no shell). Zero network calls, zero cloud uploads.

---

## 繁體中文快速說明

**Context Dock** 解決 AI 長對話中「注意力稀釋（Context Rot）」與「不知道何時該開新對話」的痛點：

- **開箱雙開預設**：安裝後預設同時啟用 **對話流 0-Token 彩色健康條** 與 **右側邊欄完整儀表板**。
- **3 步局部變暗聚光燈新手教學**：首次打開面板時，以局部變暗高亮引導帶你認識健康分、彩色輪次條、Smart Handoff 與設定位置；隨時可在面板右上角 `⚙ 設定` 或左側欄 **`Plugins → Context Dock`** 自由切換「雙開 / 僅對話 / 僅側邊欄」與提醒時機，也支援一鍵切換繁體中文 / 英文介面。
- **可變色輪次熱力條（橫向 / 直向雙模式）**：每輪對話依真實健康度自動變色（🟢 綠 → 🟡 黃 → 🟠 橘 → 🔴 紅），藍色線標示自動壓縮斷層；點擊任一格即可檢視該輪增幅與呼叫的工具。
- **自訂進度條形狀與任意指定色碼**：預設採用俐落**圓角矩形**（可切換圓角矩形 / 圓弧膠囊 / 俐落方塊 / 圓點），內建 4 組精選色盤與 5 顆獨立調色盤／`#Hex` 色碼輸入，修改即刻預覽並同步至儀表板、Turn Minimap、內聯卡片與對話流 0-Token 提醒條。
- **一鍵 Smart Handoff（`/handoff`）**：自動提煉對話目標、近期指示、修改檔案與專案 `git status` 快照，按一下直接在同專案開啟全新 🟢 滿血對話，省下數十萬 Token！

---

## Antigravity Plugin Ecosystem

Context Dock is part of the open-source **Antigravity Plugin Ecosystem** — five zero-runtime-dependency, 100% local native MCP App plugins that cover the full AI engineering lifecycle:

| Plugin | Focus | Slash Commands | Repository |
| :--- | :--- | :--- | :--- |
| **Ora** | Dual k-hop code/feature graphs, CaptureOnce secret firewall, bilingual BM25 traces & evidence-gated DAG autopilot | `/ora` | [gjellerup1857/antigravity-ora](https://github.com/gjellerup1857/antigravity-ora) |
| **Context Dock** | Conversation health score, color-coded Turn Minimap, 0-token alerts & Smart Handoff | `/context`, `/handoff`, `/context-dock` | [gjellerup1857/antigravity-context-dock](https://github.com/gjellerup1857/antigravity-context-dock) |
| **Skill Dock** | Local skill/MCP/plugin library browser, on-demand loader, Skill Mixer dedup & two-way diff sync | `/skill-dock` | [gjellerup1857/antigravity-skill-dock](https://github.com/gjellerup1857/antigravity-skill-dock) |
| **Agent Dock** | Inline custom agent builder, `@rules:agent-` bridge & live subagent radar | `/new-agent`, `/save-agent`, `/agent-dock` | [gjellerup1857/antigravity-agent-dock](https://github.com/gjellerup1857/antigravity-agent-dock) |
| **MCP Dock** | Stdio / Streamable HTTP MCP creator, JSON importer, live SSRF-safe probe & 3-scope manager | `/new-mcp`, `/mcp-dock` | [gjellerup1857/antigravity-mcp-dock](https://github.com/gjellerup1857/antigravity-mcp-dock) |

---

## License

MIT © [gjellerup1857](https://www.linkedin.com/in/gjellerup1857)
