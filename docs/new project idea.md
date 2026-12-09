# Konomis — Portable AI Memory & Code Context Platform

> **The One-Liner:**  
> Git syncs your code across machines, but **Konomis syncs your AI's working memory and codebase map**—so when you switch from your laptop to your PC (or switch AI tools), your agent picks up right where you left off without re-scraping files or burning tokens.

*(Name origin: **Oikonomia** — Greek for "stewardship / careful resource management" + **Index/System**. Konomis acts as a strict steward of your AI's context window.)*

---

## 1. The Problem We Are Solving

When coding with AI across multiple machines (e.g. **Laptop** $\leftrightarrow$ **Desktop PC**) or across tools (**Cursor**, **Claude Code**, **Antigravity**, **Codex**):

1. **Broken Context on Device Switch:**  
   When you `git pull` on another machine, you get the code, **not the conversation**. Your chat history is stuck in the other machine's local cache. Your AI has total amnesia.
2. **Repeated Mistakes:**  
   The new session doesn't know what approaches you already tried and rejected 30 minutes ago, so it suggests the exact same broken ideas again.
3. **Token Waste (Brute-Force Scraping):**  
   To understand the repo, the AI runs `grep`, `find`, and reads huge raw files line by line—burning 30,000–80,000 tokens before making a single edit.

### How Konomis is Different (vs. Repowise & Similar Tools)
* **Repowise** focuses on **repo governance & code quality** (PR review bots, 1–10 health scores, dead code, test coverage, security).
* **Konomis** focuses on **portable working memory + token-efficient context**: syncing *your active session state, architectural decisions, and a lightweight symbol map* across devices and AI editors.

---

## 2. How It Works for a User (The Everyday Flow)

Konomis works like **Git + GitHub**, but for AI context:

### Step 1: One-Time Setup (`konomis init`)
In any project folder, you run:
```bash
konomis init
```
This automatically:
1. Links the repo to your Konomis server (local or cloud).
2. Registers the **Konomis MCP server** inside your installed tools (`.cursor/mcp.json`, Claude config, etc.).
3. Injects clear instructions into `.cursorrules` / `CLAUDE.md` telling the AI: *"Always check Konomis first before running `grep` or reading whole files."*

### Step 2: Working & Checkpointing (On Your Laptop)
As you code, Konomis captures two things:
* **Code Structure:** Only the files changed since the last commit are parsed for functions, classes, types, and who calls whom.
* **Session State:** Either automatically (by reading your IDE's session transcript) or manually via CLI:
  ```bash
  konomis checkpoint -m "Fixing BullMQ retry race condition; Redlock was too slow"
  ```
Instead of saving 150k tokens of raw chat messages, Konomis compresses it into a crisp **Handoff Card**:
* **Current Goal** (what you are trying to finish on this branch)
* **Touched Symbols** (exact functions/files involved)
* **What Failed** (dead ends so the AI never repeats them)
* **Decisions Made** (and why)
* **Next Step** (where you stopped)

### Step 3: Switching Devices (On Your Desktop PC)
You sit at your PC, pull your code, and sync context:
```bash
git pull
konomis resume
```
Then in Cursor / Claude Code / Antigravity, you simply say: *"Continue where I left off."*  
Your AI calls Konomis via MCP, loads the **Handoff Card + relevant symbol map (~800 tokens)** in **one call**, and continues mid-thought.

### Step 4: The Web Dashboard ("GitHub for AI Context")
In the browser, you see your projects organized like GitHub:
* **Branches $\to$ Session Timeline:** Every checkpoint made across Laptop/PC and which AI tool created it.
* **Decision Log:** All "Why we built it this way" notes linked to files and commits.
* **Symbol Explorer & Savings Meter:** Visual graph of indexed functions and a live counter showing **Tokens Saved vs. Raw File Reads**.

---

## 3. System Architecture (Simple View)

```
┌──────────────────────────────────┐       ┌──────────────────────────────────┐
│        LAPTOP (Cursor/CLI)       │       │      DESKTOP PC (Claude/IDE)     │
│  • Local Code + Git Branch       │       │  • Local Code + Git Branch       │
│  • konomis CLI (init/push/resume)│       │  • konomis MCP Client            │
└────────────────┬─────────────────┘       └────────────────▲─────────────────┘
                 │ Push diff + checkpoint                   │ Pull handoff + symbols
                 ▼                                          │
┌─────────────────────────────────────────────────────────────────────────────┐
│                         KONOMIS SERVER (Cloud or Self-Hosted)               │
│                                                                             │
│  ┌─────────────────────────┐          ┌──────────────────────────────────┐  │
│  │   API & MCP Gateway     │          │      Background Workers          │  │
│  │  • REST API (CLI/UI)    │─────────▶│  • BullMQ Queue (Redis)          │  │
│  │  • MCP Endpoint (Tools) │          │  • Tree-sitter AST Diff Worker   │  │
│  └────────────┬────────────┘          │  • Session Summarizer Worker     │  │
│               │                       └────────────────┬─────────────────┘  │
│               ▼                                        ▼                    │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │                    PostgreSQL + pgvector                              │  │
│  │  • Repos & Branches        • AST Symbols & Call Graph                 │  │
│  │  • Session Checkpoints     • Decisions & Embeddings                   │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 4. The Two Core Engines

### Engine A: Cross-Device Session Handoff (Your Unique Edge)
* **Universal Session Adapters:** Small adapters (inspired by the `HarnessAdapter` pattern) that read local session logs from Claude Code, Cursor, Codex, etc., and turn them into one shared format.
* **Smart Compression:** Summarizes noisy tool logs and long chats into a tiny, structured checkpoint so restoring context never blows up the new agent's token limit.
* **Branch-Aware Memory:** Context belongs to a Git branch (`feat/auth`), so switching branches automatically switches the AI's mental context too.

### Engine B: Smart Code Map (Zero-Scraping Index)
* **Incremental AST Parsing (Tree-sitter):** When you commit, Konomis checks `git diff-tree` and **only re-parses modified files** (fast, `< 200ms`), extracting function signatures, types, imports, and call edges.
* **Token-Budget Graph Pruner:** When an AI asks about a function, Konomis runs a **Breadth-First Search (BFS)** across callers/callees and stops once a strict token cap (e.g., `2,000` or `4,000` tokens) is reached.
  * *Priority order:* Function Signature > Direct Callers > Type/Interface Contracts > Implementation details.
* **Hybrid Search (pgvector):** Lets agents search past decisions and summaries semantically (*"Why did we stop using distributed locks?"*).

---

## 5. How We Guarantee AI Agents Actually Use Konomis

Building an MCP server isn't enough—by default, LLMs try to run `grep` and `read_file`. Konomis enforces usage with 3 layers:

1. **Auto-Injected Workspace Rules:** `konomis init` writes a high-priority instruction block into `.cursorrules`, `CLAUDE.md`, and `AGENTS.md` forcing the agent to call `konomis_get_session_handoff` and `konomis_get_symbol_graph` *before* touching raw files.
2. **Action-Oriented Tool Descriptions:** MCP tool descriptions explicitly instruct the model: *"AUTHORITATIVE LOOKUP: Use this INSTEAD of grep or reading whole files to inspect architecture and save tokens."*
3. **One-Line Resume Prompt:** `konomis resume` copies a ready-to-paste starter prompt (or prints it) so the agent immediately pulls the latest checkpoint on boot.

---

## 6. The 4 MCP Tools Exposed to AI Agents

| Tool Name | What It Does | Why It Saves Tokens |
| :--- | :--- | :--- |
| `get_session_handoff(branch)` | Returns the latest checkpoint (goal, touched symbols, failed attempts, next steps). | Instant continuity across Laptop $\to$ PC without re-explaining anything. |
| `get_symbol_graph(symbol, budget)` | Returns signatures, types, callers, and callees within a strict token limit. | Turns 5,000 lines of raw file reads into ~600 tokens of exact structure. |
| `record_decision(target, choice, why)` | Saves an architectural choice or dead end tied to a file/symbol/branch. | Future sessions (or teammates) hear the "why" in one line. |
| `search_memory(query)` | Searches past checkpoints, PR notes, and architectural decisions via pgvector. | Answers *"why is this built like this?"* in one lookup. |

---

## 7. Database Schema (PostgreSQL + pgvector)

```sql
-- 1. Projects / Repos
CREATE TABLE repositories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    remote_url TEXT,
    default_branch VARCHAR(64) DEFAULT 'main',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Git Commits / Revisions
CREATE TABLE revisions (
    id SERIAL PRIMARY KEY,
    repository_id INT REFERENCES repositories(id) ON DELETE CASCADE,
    branch VARCHAR(128) NOT NULL,
    commit_sha VARCHAR(40) NOT NULL UNIQUE,
    message TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Code Symbols (Functions, Classes, Types)
CREATE TABLE code_symbols (
    id SERIAL PRIMARY KEY,
    repository_id INT REFERENCES repositories(id) ON DELETE CASCADE,
    revision_id INT REFERENCES revisions(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    kind VARCHAR(64) NOT NULL,        -- 'function' | 'class' | 'interface' | 'type'
    file_path TEXT NOT NULL,
    start_line INT NOT NULL,
    end_line INT NOT NULL,
    signature TEXT,
    embedding vector(1536)
);

-- 4. Symbol Call / Import Edges (Graph)
CREATE TABLE symbol_dependencies (
    source_symbol_id INT REFERENCES code_symbols(id) ON DELETE CASCADE,
    target_symbol_id INT REFERENCES code_symbols(id) ON DELETE CASCADE,
    relation_type VARCHAR(32) NOT NULL, -- 'calls' | 'implements' | 'imports'
    PRIMARY KEY (source_symbol_id, target_symbol_id, relation_type)
);

-- 5. Cross-Device Session Checkpoints (The Laptop <-> PC Bridge)
CREATE TABLE session_checkpoints (
    id SERIAL PRIMARY KEY,
    repository_id INT REFERENCES repositories(id) ON DELETE CASCADE,
    branch VARCHAR(128) NOT NULL,
    device_name VARCHAR(128),         -- e.g. 'laptop-win', 'desktop-pc'
    agent_harness VARCHAR(64),        -- e.g. 'cursor', 'claude-code', 'antigravity'
    working_goal TEXT NOT NULL,
    failed_attempts JSONB DEFAULT '[]',
    next_steps JSONB DEFAULT '[]',
    touched_symbols TEXT[] DEFAULT '{}',
    raw_summary TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Architectural Decisions ("Why" Memory)
CREATE TABLE context_decisions (
    id SERIAL PRIMARY KEY,
    repository_id INT REFERENCES repositories(id) ON DELETE CASCADE,
    branch VARCHAR(128),
    file_path TEXT,
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    source_commit_sha VARCHAR(40),
    embedding vector(1536),
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 8. Recommended Tech Stack

Matches speed, reliability, and backend scalability:
* **Language:** TypeScript (Node.js) — shared types across CLI, API, Workers, and MCP server.
* **AST Parsing:** `tree-sitter` (`web-tree-sitter` or native bindings for TS/JS/Python first).
* **MCP SDK:** `@modelcontextprotocol/sdk` (supports both local `stdio` and remote `SSE / Streamable HTTP`).
* **Database & Search:** PostgreSQL + `pgvector`.
* **Async Queue:** Redis + BullMQ (for background indexing & transcript summarization).
* **Web Dashboard:** Next.js + Tailwind CSS (GitHub-style repo/branch/session explorer).

---

## 9. Product Roadmap: MVP First $\to$ Real Users $\to$ Scale

> **Core Philosophy:** Don't build in a cave for 3 months. Build the **smallest version you use every day**, put it in other developers' hands early, and let real usage tell you what to build next.

---

### Phase 0: Skeleton & Plumbing (1 Sitting / ~2–3 Hours)
**Goal:** Set up the empty house and prove `CLI -> Server -> Postgres` works before writing any AI logic.

```text
konomis/
├── package.json              # Workspace config (pnpm/npm workspaces)
├── docker-compose.yml        # Postgres (pgvector/pgvector:pg16) + Redis
├── packages/shared/          # Shared TS types (Checkpoint, Symbol, Decision)
└── apps/
    ├── server/               # Backend API + DB + BullMQ workers
    ├── cli/                  # `konomis` terminal tool
    └── mcp/                  # MCP server for Cursor / Claude / Antigravity
```

- [ ] Initialize the workspace (`apps/server`, `apps/cli`, `apps/mcp`, `packages/shared`).
- [ ] Spin up PostgreSQL (`pgvector`) + Redis via `docker-compose.yml`.
- [ ] Create the core tables in Drizzle ORM (or raw SQL migrations).
- [ ] **Sanity Check:** Hit `POST /checkpoints` from `apps/cli` and verify a row lands in Postgres.

---

### Phase 1: The Usable MVP ("Never Lose Context Again")
**Goal:** A tight, working tool that solves the Laptop $\leftrightarrow$ PC problem and saves tokens—good enough that **you use it on your own projects daily**.

#### What Goes Into the MVP
1. **Simple Auth & Remote Sync:**
   * Basic GitHub login or API key (`konomis login`) so your Laptop and PC sync through a central server (not just `localhost`).
2. **One-Command Setup (`konomis init`):**
   * Registers the Konomis MCP server inside Cursor / Claude Code / Antigravity configs.
   * Injects the enforcement rules into `.cursorrules` / `CLAUDE.md` so agents don't skip Konomis and start scraping.
3. **Lightweight Code Map (TypeScript / JS only):**
   * Tree-sitter extracts functions, classes, types, imports, and call edges.
   * Incremental updates via `git diff-tree` (only re-parses modified files).
   * BFS token-budget pruner (`get_symbol_graph`) that fits the architectural map inside e.g. `2,000` tokens.
4. **Manual Checkpoints & Resume:**
   * `konomis checkpoint -m "goal, what failed, next step"` (saves branch + dirty git status + touched symbols + your note).
   * `konomis resume` on your other machine (pulls latest checkpoint and gives you/your AI a instant handoff).
5. **Core MCP Server (`@modelcontextprotocol/sdk`):**
   * Expose 3 essential tools: `get_session_handoff`, `get_symbol_graph`, and `record_decision`.

#### MVP "Definition of Done"
* [ ] Use Konomis yourself across your Laptop and Desktop PC for **5 real coding days** on another project (like SellVia or GitDrop).
* [ ] Fix every annoyance you personally hit (slow CLI commands, confusing prompts, AI ignoring MCP, missing fields in handoff).

---

### Phase 2: Frictionless UX & First Real Users (Launch!)
**Goal:** Remove every reason a stranger would bounce in the first 60 seconds, then launch publicly to get real users.

> **Why dev tools fail to get users:** If people have to install Docker, set up Postgres, and manually type summaries after every session, **they won't use it**. Phase 2 removes that friction.

1. **Zero-Config Onboarding (Hosted Free Tier + `npx`):**
   * Deploy `apps/server` on a cheap VPS / Railway / Render (`api.konomis.dev`) with managed Postgres + Redis.
   * Users just run `npx konomis init` $\to$ browser GitHub login $\to$ **working in 30 seconds** (keep `docker-compose.yml` for self-hosters).
2. **Automatic Checkpoints (No Manual Typing Required):**
   * Build the first **Session Transcript Adapters** (Claude Code `.jsonl`, Cursor local logs, Codex) + a Git `post-commit` / `pre-push` hook.
   * Run a lightweight LLM summarizer job (via BullMQ) that automatically extracts **Goal + Failed Attempts + Decisions + Next Steps** from the session—so users don't have to remember to run `konomis checkpoint`.
3. **Proof & Telemetry:**
   * Track `tokens_served` vs `estimated_raw_tokens_saved` on every MCP call and print a small summary (`"Konomis saved ~14,200 tokens this session"`).
   * Run a clear benchmark on 2–3 public repos comparing *Raw AI Exploration* vs *Konomis MCP*.
4. **Public Launch & Feedback Loop:**
   * Record a **60-second demo video**: *Start debugging in Claude Code on Laptop $\to$ `git push` $\to$ Sit at PC, open Cursor, say "continue" $\to$ AI picks up mid-thought.*
   * Publish `@konomis/cli` to npm and share on **Show HN, r/ClaudeAI, r/cursor, X/Twitter, and Discord AI dev communities**.
   * Add a dead-simple feedback link / GitHub Issues template and talk directly to the first 10–20 active users.

---

### Phase 3: Deep Intelligence & "GitHub for Context" Web UI
**Goal:** Turn Konomis from a handy CLI/MCP tool into a full platform teams and power users rely on daily (shaped by Phase 2 user feedback).

1. **The Web Dashboard (Next.js + Tailwind):**
   * **Repos $\to$ Branches $\to$ Session Timeline:** Visual feed of every checkpoint across devices and editors (e.g., *Laptop/Cursor 2h ago $\to$ PC/Claude Code just now*).
   * **Decision Log:** Searchable timeline of "Why we built it this way" pinned to files and commits.
   * **Symbol Graph & Savings Meter:** Visual map of indexed symbols and real-time token savings charts.
2. **Hybrid Memory Search (`search_memory`):**
   * Add `pgvector` embeddings + keyword search over past checkpoints, commit messages, and architectural decisions.
3. **GitHub App / Webhooks (Always-Fresh Index):**
   * Connect GitHub Webhooks to BullMQ workers so pushing code from *anywhere* (even GitHub web editor or CI) automatically updates the symbol index in the background.
4. **More Languages & IDEs:**
   * Expand Tree-sitter support from TS/JS to **Python, Go, and Rust**.
   * Add adapters for **Windsurf, Cline, Zed, and Gemini CLI**.

---

### Phase 4: Team Memory & Sustainable Growth
**Goal:** Expand from a solo-developer tool (Laptop $\leftrightarrow$ PC) into **Team Institutional Memory**.

1. **Multiplayer Context ("Teammate A $\to$ Teammate B"):**
   * When your teammate investigates a bug or rejects a library on `feat/checkout`, your AI automatically inherits that knowledge when working on the same branch or files.
2. **IDE Status Extension / Tray App:**
   * Subtle status bar indicator (*"Konomis: Synced · 48k tokens saved"*) + one-click *"Switch Device / Copy Handoff"* button without opening a terminal.
3. **Open-Core Business Model (If Turning Into a Real SaaS):**
   * **Open Source / Free Self-Host:** Full CLI, MCP server, local/Docker mode.
   * **Hosted Pro / Teams:** Zero-setup cloud sync, hosted transcript compression, team-shared decision history, GitHub Org repo sync.

---

## 10. Rules to Make Sure People Actually Use It

* **Rule 1 — Ship the MVP to yourself first:** If *you* stop using Konomis between your laptop and PC after 3 days, fix whatever felt annoying before adding new features.
* **Rule 2 — 30-second time-to-value:** Never force a new user to configure Postgres/Redis manually just to test the cloud sync—give them `npx konomis init` + 1-click GitHub login.
* **Rule 3 — Automate the capture:** Developers are lazy when switching machines; automatic transcript + git hook capture (Phase 2) is what turns Konomis from a "cool demo" into a daily habit.
* **Rule 4 — Keep scope sharp:** Skip complex code-health scores, dead-code scanners, and PR review bots (that's Repowise's lane). Own **Cross-Device Memory + Token-Efficient Context** completely.
