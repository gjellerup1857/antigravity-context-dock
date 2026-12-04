# Security Policy

## Supported Versions

Security updates are provided for the latest minor release line of **Antigravity Context Dock** (`antigravity-context-dock`).

| Version | Supported          |
| ------- | ------------------ |
| 1.6.x   | :white_check_mark: |
| < 1.6.0 | :x:                |

## Security Architecture & Guarantees

- **100% Local Execution (Zero Network Calls)**: Context Dock (`dist/server.mjs`) and its hooks operate strictly on local Antigravity conversation transcripts and plugin state files. It makes **zero outbound network requests** and collects no telemetry.
- **Zero Credential Access**: Context Dock does not read API keys, tokens, or authentication credentials from environment variables or disk.
- **Least-Privilege Surface**: All 3 model-visible tools (`open_context_dock`, `open_context_inline`, `open_smart_handoff`) are strictly read-only. Settings persistence (`cd_update_settings`) is isolated behind `visibility: ["app"]`.
- **Explicit MCP Tool Annotations**: Every registered tool declares all four standard MCP annotations (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`) so MCP hosts can apply accurate safety warnings.
- **Zero Runtime Dependencies**: Shipped server and hook artifacts are pre-bundled with esbuild; production installs require no third-party runtime `node_modules`.

## Reporting a Vulnerability

If you discover a security vulnerability in **antigravity-context-dock**, please **do not** disclose it in a public GitHub issue.

1. Use GitHub's **Private Vulnerability Reporting** under the repository's **Security → Advisories** tab:
   `https://github.com/gjellerup1857/antigravity-context-dock/security/advisories/new`
2. Include a clear description of the issue, affected version, reproduction steps, and potential impact.

### Response Timeline

- **Acknowledgment**: Within 48 hours of submission.
- **Initial Assessment**: Within 7 days, including severity triage and remediation plan.
- **Fix & Disclosure**: Security fixes are released as a patch update as soon as verified, with coordinated disclosure credit if desired.
