# Konomis

**Portable AI Working Memory & Token-Budgeted Code Map for Coding Agents.**

Git syncs your code files across devices, but **Konomis syncs your AI's working memory and codebase structure**—so whether you switch from your **Laptop to Desktop PC**, hit a **free-tier quota limit** (Antigravity $\leftrightarrow$ Codex $\leftrightarrow$ Claude Code $\leftrightarrow$ Cursor), or run **`/clear`** to avoid `/compact` context rot, your next agent picks up mid-thought in **one MCP call** without re-scraping the repo.

---

## Why Konomis Exists

1. **Cross-Device Amnesia:** Local chat histories (`~/.gemini/antigravity`, `~/.codex/sessions`, `~/.claude/projects`, Cursor `state.vscdb`) stay trapped on one machine.
2. **Free-Tier & Rate-Limit Switching:** Students and solo devs juggling limits across Antigravity, Codex, Claude Code, and Cursor lose 15–30 minutes re-explaining state and burn quota re-reading files every time they switch tools.
3. **`/compact` Memory Loss & Repo Scraping:** Auto-compaction erases *why* approaches failed, while brute-force `grep` + full-file reads burn tens of thousands of tokens.

**How Konomis solves it:**
* **Structured Handoff Cards (Way #3 — \$0 backend LLM cost):** Your active AI saves a ~150-token Handoff Card (`shortId`, `workingGoal`, `failedAttempts`, `nextSteps`, `touchedSymbols`, `commitSha`, `dirtyFiles`, `worktreeKey`) via MCP before you switch, mirrored locally to `.konomis/HANDOFF.md`.
* **Git-Drift Detection:** Comparing the checkpoint's `commitSha` against current `HEAD` (plus `dirtyFiles`) warns the next AI if code changed since the checkpoint.
* **Local AST Code Map *(Slice 3)*:** Tree-sitter runs **100% locally** into `.konomis/graph.db` (SQLite WAL) so source code never leaves your machine, serving compact call-graph slices ranked by Hub-Damped Personalized PageRank.

---

## Architecture & Monorepo Layout

```text
konomis/
├── apps/
│   ├── server/          # Thin NestJS v12 sync API + Drizzle ORM + PostgreSQL (pgvector) for Handoff Cards & decisions
│   ├── mcp/             # Local stdio MCP bridge + `.konomis/HANDOFF.md` fallback (Antigravity, Codex, Claude, Cursor)
│   └── cli/             # `konomis` CLI (`init`, hooks, `rescue`, local AST indexer)
├── packages/
│   └── shared/          # Shared TypeScript DTOs & types (`@konomis/shared`)
├── docs/
│   ├── new project idea.md   # Product vision, schema, and 4-slice roadmap
│   ├── lld.md                # Class diagram, OOP patterns, and edge cases
│   ├── decisions.md          # Plain-English engineering decisions log
│   └── market-research.md    # Late-2026 competitor & developer-pain synthesis
└── docker-compose.yaml       # Local PostgreSQL (pgvector/pg16) for sync server dev/self-hosting
```

---

## Quickstart (Developing / Self-Hosting the Sync Server)

> **Note for end users:** Docker is **only** needed to develop or self-host the sync server (`apps/server`). End users will connect via the hosted free tier (`npx konomis init`) or local `.konomis/HANDOFF.md` / `.konomis/graph.db` with zero Docker required.

### Prerequisites
* Node.js (v20+), `pnpm`, Docker Desktop (for local PostgreSQL)

### 1. Start PostgreSQL (`pgvector`)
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

Verify health: `GET http://localhost:3000/health` $\to$ `{"status":"ok","postgres":"up"}`.

---

## Build Status & Roadmap

* [x] **Slice 1 — Save & Resume Backend (`apps/server`):** `DbModule`, `/health`, `ApiKeyGuard`, `RepoUrlNormalizer`, Drizzle stores, `POST /checkpoints`, `GET /checkpoints/latest` with `shortId`, `worktreeKey`, `dirtyFiles`, `commitSha`, `supersededBy`, & `ownerId` isolation + 12 Vitest unit tests.
* [ ] **Slice 2A — MCP Bridge (`apps/mcp`):** `save_checkpoint` & `get_session_handoff` returning compact Markdown + `[Konomis]` status header, local git-drift + `dirtyFiles`, silent `stderr`, and `.konomis/HANDOFF.md` offline fallback.
* [ ] **Slice 2B — CLI Setup & Hooks (`apps/cli`):** `konomis init` configurators & lifecycle hooks for Antigravity, Codex, Claude Code, and Cursor + live Antigravity $\to$ Codex relay test.
* [ ] **Slice 2C — Rate-Limit Rescue (`konomis rescue`):** Reactive transcript-tail extraction into a Handoff Card for the top 2 IDEs first.
* [ ] **Slice 3 — Local Code Map Engine:** Local Tree-sitter into `.konomis/graph.db` (SQLite WAL) + Hub-Damped Personalized PageRank (`get_symbol_graph`) + `record_decision`.
* [ ] **Slice 4 — Zero-Docker Hosted Launch:** GitHub OAuth / API keys, hosted free tier (`npx konomis init`), `pgvector` hybrid `search_memory`, and honest token-reduction benchmarks.
