# Konomis

**Portable AI Working Memory & Token-Budgeted Code Map for Coding Agents.**

Git syncs your code files across devices, but **Konomis syncs your AI's working memory and codebase structure**—so whether you switch from your **Laptop to Desktop PC**, hit a **free-tier quota limit** (Antigravity $\leftrightarrow$ Codex $\leftrightarrow$ Claude Code $\leftrightarrow$ Cursor), or run **`/clear`** to avoid `/compact` context rot, your next agent picks up mid-thought in **one MCP call** without re-scraping the repo.

---

## Why Konomis Exists

1. **Cross-Device Amnesia:** Local chat histories (`~/.gemini/antigravity`, `~/.codex/sessions`, `~/.claude/projects`, Cursor `state.vscdb`) stay trapped on one machine.
2. **Free-Tier & Rate-Limit Switching:** Students and solo devs juggling limits across Antigravity, Codex, Claude Code, and Cursor lose 15–30 minutes re-explaining state and burn quota re-reading files every time they switch tools.
3. **`/compact` Memory Loss & Repo Scraping:** Auto-compaction erases *why* approaches failed, while brute-force `grep` + full-file reads burn tens of thousands of tokens.

**How Konomis solves it:**
* **Structured Handoff Cards (Way #3 — \$0 backend LLM cost):** Your active AI saves a ~150-token Handoff Card (`workingGoal`, `failedAttempts`, `nextSteps`, `touchedSymbols`, `commitSha`) via MCP before you switch.
* **Git-Drift Detection:** Comparing the checkpoint's `commitSha` against current `HEAD` warns the next AI if files changed since the checkpoint.
* **Token-Budgeted AST Code Map *(Slice 3)*:** Tree-sitter parses only `git diff` changed files into a Postgres symbol/call graph and serves pruned caller/signature slices capped to your token budget.

---

## Architecture & Monorepo Layout

```text
konomis/
├── apps/
│   ├── server/          # NestJS v12 API + Drizzle ORM + PostgreSQL (pgvector) + Redis/BullMQ
│   ├── mcp/             # Local stdio MCP bridge (Antigravity, Codex, Claude, Cursor)
│   └── cli/             # `konomis` CLI (`init`, `sync`)
├── packages/
│   └── shared/          # Shared TypeScript DTOs & types (`@konomis/shared`)
├── docs/
│   ├── new project idea.md   # Product vision, schema, and 4-slice roadmap
│   ├── lld.md                # Class diagram, OOP patterns, and edge cases
│   ├── decisions.md          # Plain-English engineering decisions log
│   └── market-research.md    # Late-2026 competitor & developer-pain synthesis
└── docker-compose.yaml       # Local PostgreSQL (pgvector/pg16) + Redis
```

---

## Quickstart (Local Development)

### Prerequisites
* Node.js (v20+), `pnpm`, Docker Desktop

### 1. Start PostgreSQL (`pgvector`) & Redis
```bash
docker compose up -d
docker exec -it pgvector-db psql -U postgres -d konomis -c "CREATE EXTENSION IF NOT EXISTS vector;"
```

### 2. Install, Build & Push Database Schema
```bash
pnpm install
pnpm -r build
pnpm db:push
```

### 3. Run Server & Tests
```bash
# Run unit tests (Vitest)
pnpm --filter @konomis/server test

# Start NestJS dev server (port 3000)
pnpm dev:server
```

Verify health: `GET http://localhost:3000/health` $\to$ `{"status":"ok","postgres":"up","redis":"up"}`.

---

## Build Status & Roadmap

* [x] **Slice 1 — Save & Resume Backend (`apps/server`):** `DbModule`, `/health`, `ApiKeyGuard`, `RepoUrlNormalizer`, Drizzle stores, `POST /checkpoints`, `GET /checkpoints/latest` with `commitSha` & `ownerId` isolation + Vitest unit tests.
* [ ] **Slice 2 — MCP Bridge & Multi-Harness Setup (`apps/mcp` + `apps/cli`):** `save_checkpoint`, `get_session_handoff` (with git-drift check), and `konomis init` configurators for Antigravity, Codex, Claude Code, and Cursor.
* [ ] **Slice 3 — Code Map Engine:** BullMQ + Tree-sitter `AstIndexWorker`, `konomis sync`, and BFS `SymbolGraphPruner` (`get_symbol_graph`) + `record_decision`.
* [ ] **Slice 4 — Zero-Docker Hosted Launch:** GitHub OAuth / API keys, hosted free tier (`npx konomis init`), `pgvector` hybrid `search_memory`, and token-reduction benchmarks.
