<p align="center">
  <img src="assets/logo.svg" alt="Context Dock Logo" width="84" height="84" />
</p>

<h1 align="center">Context Dock</h1>

<p align="center">
  <strong>Real-time Conversation Health Monitor, Color-Coded Turn Minimap, 0-Token Chat Alerts &amp; One-Click Smart Handoff for Google Antigravity</strong>
</p>

<p align="center">
  <em>專為 Google Antigravity 打造的即時對話健康儀表板：彩色輪次熱力條、0 Token 對話流提醒、膨脹元凶診斷、局部變暗新手導覽與一鍵 Smart Handoff 開新對話</em>
</p>

<p align="center">
  <a href="https://github.com/gjellerup1857/context-dock/releases/latest"><img src="https://img.shields.io/badge/version-v1.2.2-4f46e5?style=flat-square" alt="Version v1.2.2" /></a>
  <img src="https://img.shields.io/badge/runtime_deps-0_(self--contained)-16a34a?style=flat-square" alt="Zero runtime dependencies" />
  <img src="https://img.shields.io/badge/chat_hook_cost-0_LLM_tokens-0284c7?style=flat-square" alt="Zero LLM tokens" />
  <img src="https://img.shields.io/badge/agy_plugin_validate-passing-16a34a?style=flat-square" alt="agy plugin validate passing" />
  <img src="https://img.shields.io/badge/license-MIT-64748b?style=flat-square" alt="MIT License" />
</p>

---

## Why Context Dock?

Long coding conversations in AI IDEs quietly suffer from **Context Rot**: as token count rises, tool outputs pile up, and auto-compaction triggers repeatedly, the model loses early decisions, repeats fixed bugs, and slows down — yet users rarely notice *when* to compact or open a fresh chat.

**Context Dock** turns your live local `transcript.jsonl` telemetry into an intuitive **green → yellow → orange → red** health monitor across **both the chat stream and the right side panel** out of the box:

- **Color-Coded Turn Minimap (Horizontal & Vertical):** Every conversation turn is painted by real attention health (`🟢 Healthy` → `🟡 Drifting` → `🟠 Fatigued` → `🔴 Context Rot`) with glowing blue vertical dividers (`┃`) marking exact auto-compaction boundaries. Click any block to inspect that turn's token spike and tool calls.
- **0-Token Chat Health Bars (Official Hook Protocol):** Uses Antigravity's official `PostInvocation` hook with `systemMessage: ""` and `metadata.user_markdown` to display compact inline color strips to you without spending a single LLM token — protected by strict anti-spam state tracking.
- **Dual-Surface by Default + 3-Step Spotlight Onboarding:** Installs with **Both** (0-token chat health bar + right side panel) enabled. On first open, a dimmed spotlight coachmark walks you through the health gauge, Smart Handoff, and `⚙ Settings` (accessible from the panel or left sidebar **Plugins → Context Dock**), where you can switch between **Both / Chat Only / Sidebar Only** and tune alert triggers anytime.
- **Top Context Bloat Culprits:** Pinpoints the exact `run_command`, `read_file`, or tool calls that caused the largest single-step token jumps.
- **One-Click Smart Handoff (`/handoff`):** Distills your primary goal, recent directives, touched files, and a live read-only `git status` / `git diff --stat` snapshot into a clean ~700-token handoff prompt — and launches a fresh `🟢` conversation in one click via native `target: "new"` dispatch (with automatic clipboard fallback in full-page sidebar view).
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
Designed as a bounded, cleanly proportioned micro card (`max-width: 348px` on a borderless transparent canvas — never stretching awkwardly across wide chat panes): 12-segment rounded-rect Turn Minimap with blue compaction markers, score, metrics, and instant Smart Handoff / `/compact` / Top-3 spike drawer.

<p align="center">
  <img src="assets/screenshots/05-inline-health-compact.png" alt="Context Dock Micro Inline Status Card" width="380" />
</p>

<p align="center">
  <img src="assets/screenshots/03-inline-handoff-dark.png" alt="Context Dock Compact Inline Smart Handoff Dark Mode" width="510" />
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
| **`/context-dock`** | Right Side Panel (`aux_pane`) | Opens the full 3-tab dashboard (**Health**, **All Chats**, **⚙ Settings**) with spotlight onboarding. |
| **Left Sidebar → `Plugins → Context Dock`** | Full-Page View (`global`) | Browse health across all local conversations and adjust global display surfaces, alert triggers, and thresholds. |
| **Automatic 0-Token Chat Bar** | `PostInvocation` Hook | Quietly appends a compact color-coded bar (`🟢🟢🟡🟠┃🔴`) via `metadata.user_markdown` (`systemMessage: ""`) only when your chosen trigger fires. |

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

### Option 1: One-Line Install from Release (Recommended)

**macOS / Linux:**
```bash
curl -fsSL https://github.com/gjellerup1857/context-dock/releases/latest/download/context-dock-v1.2.2.zip -o /tmp/context-dock.zip \
  && unzip -q -o /tmp/context-dock.zip -d /tmp/context-dock-pkg \
  && bash /tmp/context-dock-pkg/install.sh \
  && rm -rf /tmp/context-dock.zip /tmp/context-dock-pkg
```

**Windows (PowerShell):**
```powershell
Invoke-WebRequest https://github.com/gjellerup1857/context-dock/releases/latest/download/context-dock-v1.2.2.zip -OutFile "$env:TEMP\context-dock.zip"
Expand-Archive "$env:TEMP\context-dock.zip" "$env:TEMP\context-dock-pkg" -Force
& "$env:TEMP\context-dock-pkg\install.ps1"
```

### Option 2: Install from Source
```bash
git clone https://github.com/gjellerup1857/context-dock.git
cd context-dock
npm install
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

## Antigravity Dock Family

Context Dock is part of the open-source **Antigravity Dock** suite — four zero-dependency, 100% local native MCP App plugins that work seamlessly together:

| Plugin | Focus | Slash Commands | Repository |
| :--- | :--- | :--- | :--- |
| **Skill Dock** | Local skill library browser, on-demand loader & two-way diff sync | `/skill-dock` | [gjellerup1857/skill-dock](https://github.com/gjellerup1857/skill-dock) |
| **Agent Dock** | Inline custom agent builder, `@rules:agent-` bridge & subagent radar | `/new-agent`, `/save-agent`, `/agent-dock` | [gjellerup1857/agent-dock](https://github.com/gjellerup1857/agent-dock) |
| **MCP Dock** | Stdio / Streamable HTTP MCP creator, JSON importer & live tester | `/new-mcp`, `/mcp-dock` | [gjellerup1857/mcp-dock](https://github.com/gjellerup1857/mcp-dock) |
| **Context Dock** | Conversation health score, color-coded Turn Minimap, 0-token alerts & Smart Handoff | `/context`, `/handoff`, `/context-dock` | [gjellerup1857/context-dock](https://github.com/gjellerup1857/context-dock) |

---

## License

MIT © [gjellerup1857](https://www.linkedin.com/in/gjellerup1857)
