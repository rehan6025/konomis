# Konomis Architecture & Q&A Guide

![Konomis Architecture Diagram](C:/Users/rehan/.gemini/antigravity/brain/cc4e1999-bc73-4cd6-9db2-2a72a8d2fc85/konomis_architecture_1795695784775.jpg)

---

## Clear Answers to Your Questions

### 1. Why is GitHub at the top? Are we actually connecting Konomis to GitHub?
**In the MVP: No—Konomis does NOT call GitHub's API at all.**

GitHub is drawn at the top only to show the **parallel track** you already use every day:
* **Track 1 (GitHub):** Moves your **code files** from Laptop $\to$ PC (`git push` / `git pull`).
* **Track 2 (Konomis):** Moves your **AI memory + symbol map** from Laptop $\to$ PC (`konomis CLI` $\to$ `Konomis Backend` $\to$ `konomis MCP`).

**How Konomis uses Git locally (without needing GitHub's servers):**
* It reads your local `git remote get-url origin` (e.g., `github.com/rehan/sellvia`) purely as a **unique project ID** so your Laptop and PC know they belong to the same project.
* It reads your current branch (`git branch --show-current`) and `git diff` locally.

*(Later in v2/v3, GitHub is only an optional upgrade for: **1)** `GitHub OAuth` login, and **2)** `GitHub Webhooks` so merging a PR on github.com updates Konomis automatically.)*

---

### 2. Does our CLI only run when `git commit` is called?
**No! There are two separate triggers because code and thoughts move at different speeds:**

| What Updates? | Trigger | Why? |
| :--- | :--- | :--- |
| **Code Map (AST Symbols)** | **On `git commit`** (or `konomis sync`) | Functions and call edges change when code is committed. Using Git commits lets Konomis run `git diff` and parse *only* the 2–3 changed files instead of scanning the whole repo. |
| **AI Working Memory (Checkpoint)** | **Anytime** (`konomis checkpoint`) | You might be halfway through debugging broken code and switching from Laptop $\to$ PC without wanting to `git commit` messy WIP code. You can save a checkpoint at any moment. |

---

### 3. How does the full Laptop $\to$ PC handoff happen step by step?

1. **On Laptop (Before leaving):**
   * You commit working code (optional `post-commit` hook sends changed AST diff to Konomis Backend) **and/or** run `konomis checkpoint` to save your current goal, what failed, and next step.
   * Konomis Backend pushes the work to **Redis / BullMQ** $\to$ **Worker** parses changed files with Tree-sitter + saves the **Handoff Card** in **Postgres + pgvector**.
2. **On Desktop PC (When you sit down):**
   * You run `git pull` (GitHub gives you the code) and open Cursor / Claude Code.
   * Because `konomis init` already added rules to `.cursorrules` / `CLAUDE.md`, your AI **must** call `konomis MCP` first.
   * In **1 call** (`GET /handoff` & `GET /symbol-graph`), the PC AI receives the exact Handoff Card + relevant function signatures/callers—**zero file scraping**.

---

## The 4 System-Design Questions for Your Excalidraw Corner

1. **Identity:** Both Laptop and PC run `git remote get-url origin` + `branch` so Postgres matches them to the exact same project & branch.
2. **Triggers:** Code index updates on `git commit`; AI state saves anytime via `konomis checkpoint` (automated later via IDE transcript adapters).
3. **Token Budget:** `get_symbol_graph` runs BFS starting from the target symbol and stops once it hits the token cap (e.g., `2,000` tokens).
4. **Preventing Scraping:** `konomis init` writes `.cursor/mcp.json` (so the AI sees the tool) + `.cursorrules` / `CLAUDE.md` (so the AI is forced to call it before `grep` or `read_file`).
