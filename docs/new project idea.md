# Konomis — Portable AI Working Memory & Code Context Platform

> **The One-Liner:**  
> Git syncs your code across machines, but **Konomis syncs your AI's working memory and codebase map**—so when you switch devices (**Laptop $\leftrightarrow$ PC**), switch AI tools on **free-tier/rate limits** (**Antigravity $\leftrightarrow$ Codex $\leftrightarrow$ Claude Code $\leftrightarrow$ Cursor**), or run **`/clear`** to avoid `/compact` context rot, your next agent picks up right where you left off in one call without re-scraping files.

*(Name origin: **Oikonomia** — Greek for "stewardship / careful resource management" + **Index/System**. Konomis acts as a strict steward of your AI's context window.)*

---

## 1. The Problems We Are Solving

1. **Machine-Locked AI Memory:**  
   Local chat histories (`~/.gemini/antigravity`, `~/.codex/sessions`, `~/.claude/projects`, Cursor's `state.vscdb`) stay trapped on one machine and tied to local paths. Switching Laptop $\leftrightarrow$ PC wipes your AI's working memory.
2. **Free-Tier & Rate-Limit Switching Pain:**  
   Students and solo developers constantly hit usage limits mid-task in one editor and jump to another—losing 20 minutes re-explaining state and burning their remaining free quota re-reading files.
3. **`/compact` Amnesia & Brute-Force Scraping:**  
   Auto-compaction erases *why* approaches failed and drops dead-end history, while raw `grep` + full-file reads burn 30,000–80,000 tokens before making a single edit.

### How Konomis is Different (vs. Repowise & Existing MCPs)
* **Repowise / Serena / `codebase-memory-mcp`** focus on code intelligence / governance—**zero portable working-memory handoff**.
* **Mem0 / Basic Memory / `handoff-mcp`** store notes or facts—**zero AST symbol/call-graph intelligence** (and auto-capture tools like `claude-mem` burn extra tokens summarizing in the background).
* **Konomis unifies both** with **\$0 backend LLM cost in MVP**: the active IDE writes a tiny structured Handoff Card via MCP, paired with deterministic Tree-sitter code indexing and git-drift detection.

---

## 2. How It Works for a User (The Everyday Flow)

### Step 1: One-Time Setup (`konomis init`)
```bash
npx konomis init
```
1. Links the project via its normalized `git remote origin` URL (or `local:<folder>` fallback).
2. Auto-configures MCP inside **Antigravity** (`~/.gemini/antigravity/mcp_config.json`), **Codex** (`~/.codex/config.toml`), **Claude Code** (`.mcp.json`), and **Cursor** (`.cursor/mcp.json`).
3. Injects agent directives into **`AGENTS.md`** (Linux Foundation AAIF standard), `CLAUDE.md`, and `.cursorrules` so agents always call Konomis first instead of scraping.

### Step 2: Save Before Switching or `/clear` (On Laptop / Current AI)
When wrapping up, hitting a free-tier limit, or preparing to `/clear` context, you tell your active AI: *"Save checkpoint to Konomis."*  
It calls `save_checkpoint` and stores a ~150-token **Handoff Card** (for **\$0 backend AI cost**):
* `workingGoal` (what you're trying to finish)
* `failedAttempts` (dead ends so the next AI never repeats them)
* `nextSteps` (exact next step)
* `touchedSymbols` (functions/files involved)
* `commitSha` + `branch` (for git-drift detection)

### Step 3: Resume Anywhere (PC / Different AI Tool)
Run `git pull` on your PC (or simply open Codex/Cursor/Claude after Antigravity hits its quota) and say: *"Continue from Konomis."*  
In **one MCP call**:
1. `get_session_handoff` loads the Handoff Card + runs a local **git-drift check** (warning if commits changed files since `commitSha`).
2. `get_symbol_graph` *(Slice 3)* returns only the relevant function signatures, callers, and types within a strict token cap (e.g. `2,000` tokens).

---

## 3. System Architecture (HLD)

```text
┌──────────────────────────────────┐       ┌──────────────────────────────────┐
│   LAPTOP (Antigravity/Claude)    │       │     PC / OTHER AI (Codex/Cursor) │
│  • Local Git + IDE               │       │  • Local Git + IDE               │
│  • konomis CLI + local MCP       │       │  • local MCP (auto git-drift)    │
└────────────────┬─────────────────┘       └────────────────▲─────────────────┘
                 │ POST /checkpoints, /sync/diff            │ GET /handoff, /symbol-graph
                 ▼                                          │
┌─────────────────────────────────────────────────────────────────────────────┐
│                   KONOMIS BACKEND SERVER (NestJS v12)                       │
│                                                                             │
│  ┌─────────────────────────┐          ┌──────────────────────────────────┐  │
│  │   API Gateway + Auth    │          │      Async Workers (BullMQ)      │  │
│  │  • ApiKeyGuard          │─────────▶│  • Redis Queue                   │  │
│  │  • ZodValidationPipe    │          │  • Tree-sitter AST Diff Worker   │  │
│  │  • Fast Direct Reads    │          │  • Embedding Worker (v2 pgvector)│  │
│  └────────────┬────────────┘          └────────────────┬─────────────────┘  │
│               │                                        ▼                    │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │                 PostgreSQL + pgvector (Drizzle ORM)                   │  │
│  │  • repositories (owner_id, remote_url)   • code_symbols & call edges  │  │
│  │  • session_checkpoints (commit_sha)      • context_decisions (vectors)│  │
│  └───────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Guardrails Against Common MCP Failure Modes

Based on our late-2026 ecosystem research (`docs/market-research.md`):
1. **Keep MCP Ultra-Lean (4 Tools Max):** Avoid the 30k-token schema bloat of 40-tool servers.
2. **Example-Driven Descriptions & Actionable Errors:** Embed concrete call examples in every tool description and return clear error hints so agents never give up and fall back to `grep`.
3. **Git-Drift Awareness:** Always stamp checkpoints with `commitSha` so stale context is flagged automatically.
4. **Zero-Docker Try-It Path at Launch:** Students and solo devs bounce on Docker setup—keep `docker-compose.yaml` for self-hosters and deploy a hosted free tier for `npx konomis init`.

---

## 5. The 4 Compact MCP Tools

| Tool Name | What It Does | Slice |
| :--- | :--- | :--- |
| `save_checkpoint` | Saves Handoff Card (`workingGoal`, `failedAttempts`, `nextSteps`, `touchedSymbols`) + auto-detected `repoUrl`, `branch`, `commitSha`, `deviceName`. | Slice 2 |
| `get_session_handoff` | Fetches newest checkpoint for `(repoUrl, branch)` + checks local git-drift since `commitSha`. | Slice 2 |
| `get_symbol_graph` | Runs BFS over indexed callers/callees/types capped at `tokenBudget`. | Slice 3 |
| `record_decision` | Saves a permanent "why" architectural note linked to a file/symbol/branch (searchable via `pgvector` in Slice 4). | Slice 3/4 |

---

## 6. Database Schema (PostgreSQL + pgvector via Drizzle ORM)

* **Implemented in Slice 1 (`apps/server/src/db/schema.ts`):**
  * `repositories`: `id`, `owner_id`, `name`, `remote_url`, `default_branch`, `created_at`, composite `UNIQUE(owner_id, remote_url)`.
  * `session_checkpoints`: `id`, `repository_id` (FK cascade), `branch`, `commit_sha`, `device_name`, `agent_harness`, `working_goal`, `failed_attempts` (`jsonb`), `next_steps` (`jsonb`), `touched_symbols` (`text[]`), `summary`, `created_at`, indexed on `(repository_id, branch, created_at)`.
* **Planned for Slice 3 / 4:**
  * `revisions` (indexed commits per repo/branch)
  * `code_symbols` (`name`, `kind`, `file_path`, `start_line`, `end_line`, `signature`, `embedding vector(1536)`)
  * `symbol_dependencies` (`source_symbol_id`, `target_symbol_id`, `relation_type`: `'calls' | 'implements' | 'imports'`)
  * `context_decisions` (`repository_id`, `branch`, `file_path`, `title`, `content`, `source_commit_sha`, `embedding vector(1536)`)

---

## 7. Tech Stack

* **Monorepo:** `pnpm` workspaces (`apps/server`, `apps/mcp`, `apps/cli`, `packages/shared`) + TypeScript (ESM `NodeNext`)
* **Backend:** NestJS v12, Zod validation pipes, Drizzle ORM, PostgreSQL (`pgvector`), Redis + BullMQ
* **MCP & CLI:** `@modelcontextprotocol/sdk`, `zod`, `commander`
* **AST Engine *(Slice 3)*:** `tree-sitter` (TypeScript/JS first, Python/Go later)
* **Testing:** Vitest (`RepoUrlNormalizer`, `CheckpointsService`, `KonomisMcpServer`, `SymbolGraphPruner`)
* **Web Dashboard *(Later)*:** Next.js + Tailwind CSS

---

## 8. Build Roadmap (Current Progress)

### Slice 0: Skeleton & Plumbing — **Done**
- [x] `pnpm` monorepo (`apps/server`, `apps/mcp`, `apps/cli`, `packages/shared`)
- [x] `docker-compose.yaml` (`pgvector/pgvector:pg16` + `redis`)
- [x] `@Global() DbModule` (Drizzle + Redis) + `GET /health`

### Slice 1: Save & Resume Backend (`apps/server`) — **Done (Ready for Live Test + Commit)**
- [x] `repositories` (`ownerId`, composite `uq_repo_owner_url`) & `session_checkpoints` (`commitSha`) schema pushed to Postgres
- [x] `ApiKeyGuard` + `@OwnerId()` + `ZodValidationPipe`
- [x] `RepoUrlNormalizer` + `IRepoStore`/`DrizzleRepoStore` + `ICheckpointStore`/`DrizzleCheckpointStore` + `CheckpointsService`
- [x] Vitest unit tests (`RepoUrlNormalizer.spec.ts`, `CheckpointsService.spec.ts` — 11 tests passing)

### Slice 2: MCP Bridge & Multi-Harness Setup (`apps/mcp` + `apps/cli`) — **Next**
- [ ] **2A (`apps/mcp`):** `LocalGitContextProvider` (including `getDriftSince(savedSha)`), `HttpKonomisClient`, `KonomisMcpServer` (`save_checkpoint`, `get_session_handoff`), and Vitest suite (`KonomisMcpServer.spec.ts`).
- [ ] **2B (`apps/cli`):** `konomis init` with `IHarnessConfigurator` adapters for **Antigravity, Codex, Claude Code, and Cursor** (auto-register MCP + inject `AGENTS.md` / `CLAUDE.md` / `.cursorrules`).
- [ ] **Live Relay Test:** Save a checkpoint in Antigravity, switch to Codex (or a new chat / another device), and resume cleanly.

### Slice 3: The Code Map Engine (`Tree-sitter + BullMQ + BFS Pruner`)
- [ ] Add `revisions`, `code_symbols`, `symbol_dependencies`, and `context_decisions` tables.
- [ ] Build `ParserRegistry` + `TypeScriptParser` inside BullMQ `AstIndexWorker` (`POST /sync/diff` + `konomis sync` git hook).
- [ ] Build `SymbolGraphPruner` (pure BFS capped at token budget + Vitest suite) and expose `get_symbol_graph` + `record_decision` in `apps/mcp`.
- [ ] Measure token reduction % vs raw file exploration on real repositories.

### Slice 4: Public Launch for Students & Solo Devs
- [ ] Add GitHub OAuth / user API key management + deploy hosted free tier (`npx konomis init` works in 30s with zero Docker).
- [ ] Turn on `pgvector` HNSW hybrid search (`search_memory`) for past decisions & sessions.
- [ ] Record a 45-second **Antigravity $\to$ Codex free-tier relay** demo video and launch on Show HN, `r/google_antigravity`, `r/codex`, `r/ClaudeCode`, and `r/cursor`.
