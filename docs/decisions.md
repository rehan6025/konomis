# Engineering Decisions Log

Plain-English notes on problems we hit and why we solved them a certain way.

---

### 1. Different Folder Paths & Git URLs Across Devices
* **Problem:** Laptop (`D:\code\app`) and PC (`/Users/rehan/app`) have different folder paths. Plus, one machine might clone with HTTPS (`https://github.com/u/r.git`) and the other with SSH (`git@github.com:u/r.git`).
* **Decision:** Identify every project by its **normalized `git remote origin` URL + active branch** (e.g. `github.com/u/r` + `feat/auth`), never by local folder path.

### 2. How We Capture Session Context (No Heavy Backend LLM in MVP)
* **Problem:** Auto-summarizing raw IDE chat logs on every message wastes tokens and costs money; manual git-style CLI messages get ignored or lack detail.
* **Decision:** The user asks their active IDE AI (Antigravity, Codex, Claude, Cursor) to save a checkpoint via MCP before wrapping up. The IDE AI writes a structured Handoff Card for \$0 backend LLM cost.

### 3. Tree-sitter Runs on the Server Worker (Not CLI) *(Superseded by #13)*
* **Problem:** Running native C++ Tree-sitter bindings inside the user's CLI often breaks on Windows (`node-gyp` errors) and duplicates work when GitHub Webhooks are added later.
* **Decision (Old):** `konomis CLI` sends only changed files on commit; the Server's BullMQ worker runs Tree-sitter. *(Now superseded by **#13**: run Tree-sitter 100% locally into `.konomis/graph.db` SQLite WAL so raw source code never leaves the user's machine.)*

### 4. Fast Write + Async Enrich for Checkpoints & Decisions
* **Problem:** If `POST /checkpoints` only went into a queue, switching from Laptop to PC 5 seconds later might show stale context; but calling an embedding API synchronously slows down writes.
* **Decision:** Write the raw text row straight to Postgres immediately (`~5ms`), then queue vector embedding in Redis/BullMQ in the background.

### 5. Separate `PG_POOL` and `DRIZZLE` Tokens in NestJS
* **Problem:** Drizzle (`drizzle(pool)`) is a plain object, not a class, and doesn't expose `pool.end()` for graceful shutdown.
* **Decision:** Use unique `Symbol` DI tokens (`PG_POOL`, `DRIZZLE`, `REDIS`) inside `@Global() DbModule`, export only `DRIZZLE` and `REDIS`, and keep `PG_POOL` private to close connections cleanly on `OnModuleDestroy`.

### 6. Append-Only Checkpoints (Never Overwrite)
* **Problem:** When saving a new checkpoint on the same branch, we could either update one row or insert a new row each time.
* **Decision:** Always **insert a new row** into `session_checkpoints`, and let `GET /checkpoints/latest` fetch the newest one (`ORDER BY created_at DESC LIMIT 1`). That preserves a full session timeline and lets us search older sessions later.

### 7. Scope Repositories by `(owner_id, remote_url)`
* **Problem:** If `remote_url` is globally unique, two users working on the same repo (or guessing a private URL) would collide or read each other's checkpoints.
* **Decision:** Add `owner_id` to `repositories` with a composite unique key `(owner_id, remote_url)`. In local dev `ApiKeyGuard` defaults `owner_id` to `"local"`, and in production it comes from the user's API key.

### 8. Repository Interfaces Behind Services (`IRepoStore`, `ICheckpointStore`)
* **Problem:** Calling Drizzle directly inside services couples business logic to Postgres, making fast unit tests impossible without a live DB.
* **Decision:** Put Drizzle queries inside `DrizzleRepoStore` / `DrizzleCheckpointStore` behind interfaces so services can be unit-tested in milliseconds with fake in-memory stores.

### 9. Stamp Checkpoints with `commitSha` (Git-Drift Detection)
* **Problem:** Flat memory files go stale when code changes after a checkpoint, causing the next AI to blindly trust outdated advice ("memory poisoning").
* **Decision:** Store the current `HEAD` `commitSha` on every checkpoint. When resuming, `apps/mcp` compares `commitSha` vs local `HEAD` and warns the AI how many commits and which files changed since.

### 10. Keep MCP Ultra-Lean (4 Tools Max + Example Calls + Corrective Errors)
* **Problem:** Bloated MCP servers with 30+ tools burn 30k+ tokens upfront, and vague errors cause agents to ignore MCP and fall back to `grep`.
* **Decision:** Limit Konomis to 4 compact tools (`save_checkpoint`, `get_session_handoff`, `get_symbol_graph`, `record_decision`), embed concrete call examples in every tool description, and return actionable error hints.

### 11. Support Antigravity, Codex, Claude, and Cursor Equally (Free-Tier Relay)
* **Problem:** Developers (especially students on free tiers) hit usage limits mid-task and switch across editors, losing all context.
* **Decision:** Treat **Antigravity, OpenAI Codex, Claude Code, and Cursor** as first-class targets via `AGENTS.md` + per-harness MCP configurators so users can relay sessions cleanly across any tool.

### 12. Zero-Docker Onboarding for End Users at Launch
* **Problem:** Strangers and students bounce immediately if forced to run Docker, Postgres, and Redis just to test a CLI.
* **Decision:** Keep `docker-compose.yaml` for local dev and self-hosters, and ship a hosted free tier behind `npx konomis init` at launch so anyone can start in 30 seconds.

### 13. Architecture Pivot After Deep-Dive (Local AST + Thin Sync + Rescue)
* **Problem:** Uploading source diffs to cloud BullMQ/Postgres creates privacy pushback, high server costs, and slow recursive-CTE graph queries; also manual-only checkpointing breaks when users hit sudden rate limits.
* **Decision:**
  * Move Tree-sitter AST parsing and graph traversal 100% local in Slice 3 (`.konomis/graph.db` SQLite WAL + Hub-Damped Personalized PageRank), keeping the NestJS server thin for Handoff Cards and decisions only.
  * Add `shortId` (`kn-xxxx`), `worktreeKey`, `dirtyFiles`, and `supersededBy` to checkpoints so parallel git worktrees and uncommitted rate-limit switches never collide.
  * Return compact Markdown + `[Konomis]` status line from `apps/mcp` in Slice 2A, plus a `.konomis/HANDOFF.md` local mirror for offline fallback and human inspection.
  * Wire lifecycle hooks in Slice 2B (`konomis init`), then add `konomis rescue` (transcript tail extraction) in Slice 2C.

### 14. Remove Redis & BullMQ Until Actually Needed (YAGNI)
* **Problem:** After moving Tree-sitter AST parsing 100% local (#13), Redis/BullMQ were only used for `redis.ping()` in `/health`—adding dead infra and confusing anyone opening the repo.
* **Decision:** Remove Redis, `ioredis`, `bullmq`, and `@nestjs/bullmq` from `docker-compose.yaml`, `DbModule`, `/health`, and `README.md`. Keep Docker Compose only for `pgvector/pgvector:pg16` (sync server dev/self-hosting). If async embedding jobs are needed later, add a queue back then.





