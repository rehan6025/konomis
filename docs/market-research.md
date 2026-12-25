# Konomis Market Intelligence & Product Strategy Report (Dec 2026)

Synthesized from 5 parallel research sweeps across GitHub, Hacker News, Reddit (`r/ClaudeAI`, `r/ClaudeCode`, `r/cursor`, `r/codex`, `r/google_antigravity`, `r/mcp`, `r/LocalLLaMA`), Product Hunt, mcp.so, Smithery, and vendor engineering blogs.

---

## 1. The Verdict: Is the Problem Real & Unsolved?

**Yes—and it is actually bigger than just Laptop $\leftrightarrow$ PC.** Across all four major ecosystems (**Google Antigravity**, **OpenAI Codex**, **Claude Code**, **Cursor**), developers hit **three compounding daily walls**:

1. **Machine-Locked Session History:**
   * **Antigravity:** `.gemini/antigravity/` `.db` + `.pb` bound to absolute paths and install IDs—devs literally hack `mklink /J` symlinks or use `antigravity-storage-manager` to sync two laptops.
   * **Cursor:** `state.vscdb` SQLite DBs live locally (often bloating to **14–160 GB** and breaking into infinite `"Loading Chat..."` loops). Cloud Agents sync cloud tasks, *not* local IDE chats.
   * **Claude Code:** `~/.claude/projects/<encoded-path>/*.jsonl` and `MEMORY.md` stay on one machine (open issues `#72130`, `#45358` for cross-machine sync without keeping the laptop awake for Remote Control).
   * **OpenAI Codex:** `~/.codex/sessions/*.jsonl` + `state_5.sqlite` sidebar DB stay local (`#65594`, `#5609`, `#33948`).
2. **Cross-Vendor / Rate-Limit Switching:**  
   Developers constantly hit Claude 5-hour caps or Cursor limits mid-task and jump to Codex CLI or Antigravity—having to manually reconstruct `git diff`, failed attempts, and next steps from scratch (spawning DIY tools like *Ripcord* and *Friday*).
3. **The `/compact` & Context-Rot Hate:**  
   Auto-compaction is widely called a **"memory-wiping menace"** because it erases the *why* and dead ends (plus `codex#34719` even dropped MCP tools after compaction!). Power users manually write `HANDOFF.md` + `/clear` at 40–60% context instead of letting `/compact` run.

---

## 2. Competitor Map: Why Nobody Owns Konomis's Wedge Yet

| Category | Key Tools (2025–2026) | What They Do | Their Exact Gap vs. Konomis |
| :--- | :--- | :--- | :--- |
| **Native IDE Sync** | Claude `--teleport`, Cursor Projects, Codex Cloud, Antigravity 2.0 | Same-vendor cloud VMs, `AGENTS.md` / `CLAUDE.md` static rules | **Vendor-locked.** Zero portability between Antigravity $\leftrightarrow$ Codex $\leftrightarrow$ Claude $\leftrightarrow$ Cursor; local IDE sessions don't sync; no AST call-graph MCP. |
| **Memory MCPs** | Mem0 (~70k★), Graphiti (~34k★), Claude-Mem (~124k★), Basic Memory (~5k★), Cipher/ByteRover (~4.9k★), Supermemory (~32k★), Beads (~28k★) | Store conversation facts, markdown notes, or task graphs | **Zero codebase AST/call-graph index.** Also criticized for heavy Docker/Neo4j setups (Graphiti/Mem0), massive background LLM token burn (`claude-mem`), or flat Markdown bloat (`memory-bank-mcp`). |
| **Code Index MCPs** | Repowise, Serena (~32k★), `codebase-memory-mcp`, GitNexus, CodeGraphContext, Repomix (~30k★), Context7 (~66k★) | Tree-sitter/LSP symbol lookup, call graphs, repo packing, docs | **Zero portable session working memory.** Devs currently have to wire *two separate MCPs* (e.g., `codebase-memory-mcp` + `handoff-mcp`). |
| **Handoff-Only MCP** | `kirill-sviridov/handoff-mcp` | Markdown vault + SQLite FTS5 + git-commit drift tracking + opt-in git sync | Closest cousin for session handoff, **but has zero AST / symbol-graph code intelligence.** |

### Selected Competitor Reference Links
* Mem0: https://github.com/mem0ai/mem0 | Graphiti: https://github.com/getzep/graphiti | ByteRover: https://github.com/campfirein/byterover-cli
* Claude-Mem: https://github.com/thedotmack/claude-mem | Basic Memory: https://github.com/basicmachines-co/basic-memory | Beads: https://github.com/gastownhall/beads
* Serena: https://github.com/oraios/serena | Repowise: https://github.com/repowise-dev/repowise | Repomix: https://github.com/yamadashy/repomix
* `codebase-memory-mcp`: https://github.com/DeusData/codebase-memory-mcp | GitNexus: https://github.com/abhigyanpatwari/GitNexus | `handoff-mcp`: https://github.com/kirill-sviridov/handoff-mcp
* Dev Pain Evidence: [Claude Code #72130](https://github.com/anthropics/claude-code/issues/72130) | [Codex #65594](https://github.com/openai/codex/issues/65594) | [Cursor `state.vscdb` sync](https://dev.to/callum_5c4104e61f9bc/i-built-a-cli-to-sync-cursor-chat-history-between-machines-2cnf) | [Why agents ignore MCP & grep](https://dev.to/emahmoudnabil/my-ai-agent-ignored-my-mcp-server-and-grepped-anyway-three-things-that-actually-fixed-it-193j)

---

## 3. Five Reasons Similar MCP Tools Fail Day-1 Retention (And How Konomis Beats All 5)

1. **Docker Setup Friction on Day 1:**  
   Developers bounce if forced to run `docker-compose.yml` + Postgres/Qdrant/Neo4j just to test a CLI.  
   *Fix:* Ship **hosted free tier (`npx konomis init` $\to$ login $\to$ remote/thin MCP)** so strangers try it in 30 seconds without Docker (keep Docker Compose for self-hosters!). Also consider a zero-Docker local SQLite mode for solo single-machine `/clear` handoffs.
2. **The "MCP Token Tax" (30k–55k Schema Bloat):**  
   Servers with 30–70 granular tools burn tens of thousands of tokens on every turn.  
   *Fix:* Keep Konomis to **3–4 ultra-tight tools** (`save_checkpoint`, `get_session_handoff`, `get_symbol_graph`, `record_decision`) with `< 800` total schema tokens.
3. **Background Summarization Token Burn (`claude-mem` trap):**  
   `claude-mem` got heavy backlash when background loops burned more tokens than coding.  
   *Fix:* Our **Way #3** design (the active IDE writes the structured Handoff Card via MCP for **\$0 backend LLM cost**, plus deterministic Tree-sitter AST for **\$0**) eliminates this completely!
4. **Agents Ignoring MCP & Falling Back to `grep`:**  
   Research proved agents ignore MCP when error messages are vague or schemas lack concrete call examples.  
   *Fix:* Put an explicit **example call** inside every MCP tool description, return **actionable error hints** (telling the agent exact parameter formats), and inject rules into **`AGENTS.md`** (now Linux Foundation AAIF standard read by Codex, Cursor, and Antigravity!), `CLAUDE.md`, and `.cursor/rules/`.
5. **Stale Context ("Memory Poisoning"):**  
   A Day-1 checkpoint becomes dangerous if 5 commits modified those files on Day 2.  
   *Fix:* Store the **`commitSha`** on every checkpoint (`session_checkpoints`). On `get_session_handoff`, check current `HEAD` vs checkpoint `commitSha` and include **git-drift awareness** (*"Warning: 3 commits changed `CheckoutService.ts` since this checkpoint"*).

---

## 4. What Makes People Actually Use & Pay for Konomis

### The Unclaimed Positioning
> **"One portable brain across Antigravity, Codex, Claude Code, and Cursor: sync your active session handoffs (even on `/clear` or rate-limit switches) + token-budgeted symbol graphs—zero Docker required for users, \$0 background token burn."**

Notice **3 huge hooks** you can market immediately:
1. **Switch Devices (`Laptop <-> PC`)** without `mklink` hacks or giant `state.vscdb` syncs.
2. **Switch Agents Mid-Task (`Antigravity <-> Codex <-> Claude <-> Cursor`)** when you hit rate limits.
3. **Replace `/compact` + `HANDOFF.md`:** Save a 200-token structured Handoff Card, hit `/clear` at 50% context, and resume cleanly with git-drift detection + AST symbol graph!

### Distribution & Monetization Playbook (Proven in 2025–2026)
* **Onboarding:** `npx konomis init` + **Cursor/VS Code one-click deeplinks** + **Remote Streamable HTTP MCP** option (55–72% of MCP servers in late 2026 run remote HTTP).
* **Viral Launch Hook:** A **45–60 second split-screen video**:
  * Left side: hitting a Claude/Cursor rate limit or stopping on Laptop (`"Save checkpoint to Konomis"`).
  * Right side: opening Codex or Antigravity on PC (`"Resume from Konomis"`), showing **instant handoff + 1-call symbol graph + exact tokens saved**.
  * Post to **Show HN, `r/ClaudeCode`, `r/cursor`, `r/codex`, `r/google_antigravity`, `r/mcp`**.
* **Open-Core Monetization:**
  * **Free / OSS:** Self-hostable (`docker-compose.yml` + local mode) + Free hosted solo tier (generous checkpoint/repo cap—costs almost nothing to host since there's no LLM inference markup!).
  * **Pro (`~$12–$15/mo`):** Unlimited cross-device sync, remote HTTP MCP endpoint, web dashboard timeline, GitHub webhook auto-indexing.
  * **Team (`~$49–$149/mo`):** Shared branch memory & decision ledger across teammates + private repo org controls.
