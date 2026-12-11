# Codebase Memory MCP

Official repository: https://github.com/DeusData/codebase-memory-mcp
Installation / release: https://github.com/DeusData/codebase-memory-mcp/releases
Configuration: https://github.com/DeusData/codebase-memory-mcp/blob/main/docs/CONFIGURATION.md
Checked 2026-12-08. Tool/CLI schemas may change; inspect official README and installed `--help`. This kit does not install MCP or include its binary or a fake graph.

## Windows / Codex
1. Open official README and download the Windows binary/release or use the official PowerShell installer after inspecting it. Verify publisher/checksums if supplied; do not run downloaded scripts blindly. No admin privileges unless genuinely required. Use the project's documented install command (current official docs describe `codebase-memory-mcp install` after binary installation; consult actual help). Configure Codex using the installer if supported, or use Codex MCP settings with actual binary path and transport/args from the official docs. Do not overwrite other MCP entries or commit machine-specific paths/credentials.
2. Restart Codex/IDE, open extracted root and confirm MCP tools are visible (in Codex CLI use `codex mcp list` if supported; check `codex mcp --help`). Initialize git if desired and permitted; don't commit user work automatically. Index repository using discovered `index_repository` schema with absolute repo root. Official npm docs also show `codebase-memory-mcp cli index_repository '{"repo_path":"/path/to/repo"}'` for CLI; Windows quoting differs, prefer tool invocation or documented shell syntax.
3. Inspect graph/index status and navigate symbols/dependencies before large edits; actual tool names and parameters must be discovered at runtime. Use graph for architecture and impact analysis, then read exact files. Reindex after milestones and before handoff; plain directories may need manual refresh. Verify status rather than assuming watcher enabled.
4. If MCP unavailable, report it in HANDOFF, use rg/file inspection, and continue. Installation requires network/permissions and user environment; do not block MVP on this. Do not claim an index is present without evidence. Do not publish private source or graph externally.

## New model handoff
Read AGENTS.md, HANDOFF.md, docs/ relevant to next task, inspect git diff and actual files. Connect MCP and ensure root/index current. Resume first incomplete milestone, run relevant tests, update HANDOFF and graph. Treat docs as intent, code/tests as actual state; reconcile discrepancies. Preserve all ongoing work.
