# Konomis — Low-Level Design (LLD)

> **What this document is:**  
> A simple, class-by-class blueprint of how code inside `apps/cli`, `apps/mcp`, and `apps/server` is structured, why each class exists, and which OOP patterns keep the codebase clean and easy to test.

---

## 1. Visual Class Diagram

```mermaid
classDiagram
    %% ===== SERVER: CHECKPOINTS & AUTH =====
    class ApiKeyGuard {
        +canActivate(ctx) boolean
    }
    class CheckpointsController {
        -CheckpointsService service
        +create(body, ownerId) CheckpointResponse
        +getLatest(query, ownerId) CheckpointResponse
    }
    class CheckpointsService {
        -IRepoStore repoStore
        -ICheckpointStore checkpointStore
        +create(input, ownerId) CheckpointResponse
        +getLatest(repoUrl, branch, ownerId, worktreeKey) CheckpointResponse
    }
    class RepoUrlNormalizer {
        +normalize(rawUrl) NormalizedRepo
    }
    class IRepoStore {
        <<interface>>
        +upsert(ownerId, name, url) Repository
        +findByUrl(ownerId, url) Repository
    }
    class ICheckpointStore {
        <<interface>>
        +insert(data) SessionCheckpoint
        +findLatest(repoId, branch, worktreeKey) SessionCheckpoint
    }
    class DrizzleRepoStore {
        +upsert(ownerId, name, url) Repository
        +findByUrl(ownerId, url) Repository
    }
    class DrizzleCheckpointStore {
        +insert(data) SessionCheckpoint
        +findLatest(repoId, branch, worktreeKey) SessionCheckpoint
    }

    ApiKeyGuard --> CheckpointsController : attaches ownerId
    CheckpointsController --> CheckpointsService : delegates
    CheckpointsService --> RepoUrlNormalizer : uses
    CheckpointsService --> IRepoStore : depends on interface
    CheckpointsService --> ICheckpointStore : depends on interface
    DrizzleRepoStore ..|> IRepoStore : implements
    DrizzleCheckpointStore ..|> ICheckpointStore : implements

    %% ===== LOCAL: AST CODE MAP ENGINE (SLICE 3) =====
    class LocalAstIndexer {
        -ParserRegistry registry
        -ISymbolStore symbolStore
        +indexChangedFiles(files) void
    }
    class ParserRegistry {
        -Map~string, ILanguageParser~ parsers
        +register(parser) void
        +getParser(ext) ILanguageParser
    }
    class ILanguageParser {
        <<interface>>
        +supports(ext) boolean
        +parse(filePath, code) ParsedFile
    }
    class TypeScriptParser {
        +supports(ext) boolean
        +parse(filePath, code) ParsedFile
    }
    class PythonParser {
        +supports(ext) boolean
        +parse(filePath, code) ParsedFile
    }
    class SymbolGraphPruner {
        +rankAndPack(seeds, edges, tokenBudget) PrunedGraph
    }

    LocalAstIndexer --> ParserRegistry : picks parser
    ParserRegistry o-- ILanguageParser : holds
    TypeScriptParser ..|> ILanguageParser : implements
    PythonParser ..|> ILanguageParser : implements

    %% ===== MCP BRIDGE (LOCAL IN IDE) =====
    class KonomisMcpServer {
        -IGitContextProvider git
        -IKonomisApiClient api
        -AgentHarness defaultHarness
        +registerTools() void
    }
    class IGitContextProvider {
        <<interface>>
        +getRepoUrl() string
        +getBranch() string
        +getWorktreeKey() string
        +getCommitSha() string
        +getDirtyFiles() List~string~
        +getDriftSince(savedSha) GitDrift
        +getDeviceName() string
    }
    class LocalGitContextProvider {
        +getRepoUrl() string
        +getBranch() string
        +getWorktreeKey() string
        +getCommitSha() string
        +getDirtyFiles() List~string~
        +getDriftSince(savedSha) GitDrift
        +getDeviceName() string
    }
    class IKonomisApiClient {
        <<interface>>
        +saveCheckpoint(dto) CheckpointResponse
        +getLatestHandoff(repo, branch) CheckpointResponse
        +getSymbolGraph(repo, symbol, budget) PrunedGraph
    }
    class HttpKonomisClient {
        +saveCheckpoint(dto) CheckpointResponse
        +getLatestHandoff(repo, branch) CheckpointResponse
        +getSymbolGraph(repo, symbol, budget) PrunedGraph
    }

    KonomisMcpServer --> IGitContextProvider : depends on interface
    KonomisMcpServer --> IKonomisApiClient : depends on interface
    LocalGitContextProvider ..|> IGitContextProvider : implements
    HttpKonomisClient ..|> IKonomisApiClient : implements

    %% ===== CLI SETUP (HARNESS ADAPTERS) =====
    class InitCommand {
        -List~IHarnessConfigurator~ configurators
        +run() void
    }
    class IHarnessConfigurator {
        <<interface>>
        +name string
        +detect() boolean
        +registerMcp(cmd) void
        +injectRules(rules) void
    }
    class AntigravityConfigurator {
        +detect() boolean
        +registerMcp(cmd) void
        +injectRules(rules) void
    }
    class CodexConfigurator {
        +detect() boolean
        +registerMcp(cmd) void
        +injectRules(rules) void
    }
    class ClaudeConfigurator {
        +detect() boolean
        +registerMcp(cmd) void
        +injectRules(rules) void
    }
    class CursorConfigurator {
        +detect() boolean
        +registerMcp(cmd) void
        +injectRules(rules) void
    }

    InitCommand o-- IHarnessConfigurator : loops through
    AntigravityConfigurator ..|> IHarnessConfigurator : implements
    CodexConfigurator ..|> IHarnessConfigurator : implements
    ClaudeConfigurator ..|> IHarnessConfigurator : implements
    CursorConfigurator ..|> IHarnessConfigurator : implements
```

---

## 2. How Each Part Works (Plain English)

### Part A: `apps/cli` — Setting Up Any AI Editor (`konomis init`)
Every AI tool stores its MCP config and rules in a different format and location:
* **Antigravity:** `~/.gemini/antigravity/mcp_config.json` + workspace rules
* **Codex:** `~/.codex/config.toml` (TOML) + `AGENTS.md`
* **Claude Code:** `.mcp.json` + `CLAUDE.md`
* **Cursor:** `.cursor/mcp.json` + `.cursorrules`

* **Design:** Instead of big `if/else` blocks inside `InitCommand`, we use the **Adapter Pattern**. Every editor gets a small class implementing **`IHarnessConfigurator`** (`detect`, `registerMcp`, `injectRules`).
* **Why:** `InitCommand` just loops through the list. Adding Windsurf or Zed later means creating 1 new file without modifying existing code (**Open/Closed Principle**).

---

### Part B: `apps/mcp` — Talking to Konomis From Inside the IDE
When an AI tool boots, it starts `konomis-mcp` (`KonomisMcpServer`) in the project directory.

* **`KonomisMcpServer`:** Registers **4 compact MCP tools max** (`save_checkpoint`, `get_session_handoff`, `get_symbol_graph`, `record_decision`) returning **compact Markdown** + a 1-line `[Konomis]` status header, with concrete example calls, `readOnlyHint`/`idempotentHint`, actionable `isError: true` hints, and silent `stderr` (Windows safety). Mirrors the latest checkpoint locally to **`.konomis/HANDOFF.md`** for human inspection and offline fallback. Takes `--harness <name>` so it knows which editor invoked it.
* **`IGitContextProvider` (`LocalGitContextProvider`):** Reads local `git config --get remote.origin.url`, `git branch --show-current`, `worktreeKey`, `git rev-parse HEAD`, `git status --porcelain` (`dirtyFiles`), computes git-drift (`git rev-list --count` + `git diff --name-only` since a saved `commitSha`), and reads `os.hostname()`.
* **`IKonomisApiClient` (`HttpKonomisClient`):** Handles all HTTPS calls to the thin NestJS sync backend and maps `404` on latest handoff cleanly to `null` (falling back to `.konomis/HANDOFF.md` when offline).
* **Why interfaces?** Unit tests can pass fake in-memory mocks for Git and HTTP and test every MCP tool in milliseconds (**Dependency Inversion Principle**).

---

### Part C: `apps/server` (Checkpoints & Auth) — Saving and Resuming Work
Every request to `/checkpoints` passes cleanly through 4 layers:

1. **`ApiKeyGuard`:** Reads `x-api-key` and attaches `ownerId` to the request (`"local"` in dev, real user ID in production). Keeps User A's repos isolated from User B's.
2. **`CheckpointsController` + `ZodValidationPipe`:** Validates request body/query params with Zod and returns `400 Bad Request` on bad data. No DB or business logic here.
3. **`CheckpointsService`:**
   * Calls **`RepoUrlNormalizer.normalize(rawUrl)`** (pure helper — turns both `git@github.com:u/r.git` and `https://github.com/u/r` into `github.com/u/r`).
   * Generates a readable **`shortId`** (e.g., `kn-4f2a`).
   * Calls **`IRepoStore.upsert(...)`** to find or create the repository scoped by `(ownerId, remoteUrl)`.
   * Calls **`ICheckpointStore.insert(...)`** to append a new checkpoint row with `worktreeKey`, `commitSha`, `dirtyFiles`, and `supersededBy: null` (or `findLatest(...)` on `GET`, filtering `isNull(supersededBy)` and throwing `404` if none exists).
4. **`DrizzleRepoStore` & `DrizzleCheckpointStore`:** The only classes that write Drizzle/Postgres queries (**Repository Pattern**).

---

### Part D: Local Code Map Engine (Slice 3) — Tree-sitter, SQLite WAL & Hub-Damped PageRank
Raw source code **never leaves the user's machine**. Parsing and graph storage run 100% locally inside `.konomis/graph.db` (**SQLite WAL**, so readers and writers don't lock each other out):

1. **`ParserRegistry` + `ILanguageParser` (Registry + Strategy Pattern):**
   * `LocalAstIndexer` checks the file extension (`.ts`, `.py`) and asks `ParserRegistry.getParser(ext)`.
   * `TypeScriptParser` and (later) `PythonParser` both implement `ILanguageParser.parse(filePath, code)` and return the exact same `ParsedFile` shape (`symbols` + `callEdges`).
   * Adding a new language never requires editing `LocalAstIndexer` (**Open/Closed Principle**).
2. **`ISymbolStore` (`SqliteSymbolStore`):** Deletes stale symbols for just the changed/deleted files and inserts the updated symbols and call edges into `.konomis/graph.db`.
3. **`SymbolGraphPruner`:** Pure algorithm class (`rankAndPack(seeds, edges, tokenBudget)`). Runs **Hub-Damped Personalized PageRank** starting from active `touchedSymbols` / query hits—penalizing super-popular utilities like `logger.info` so they don't eat the token budget—and packs signature-only skeletons up to `tokenBudget`.

---

## 3. Edge Cases & Failure Handling

| Edge Case | Expected Behavior |
| :--- | :--- |
| Folder has no `.git` or no `origin` remote | `LocalGitContextProvider` falls back to `local:<folder-name>` instead of crashing. |
| Laptop uses SSH remote, PC uses HTTPS remote | `RepoUrlNormalizer` strips protocols/colons/suffixes so both map to `github.com/user/repo`. |
| Bad JSON or missing fields sent to API | `ZodValidationPipe` rejects immediately with `400 Bad Request` + field errors. |
| No checkpoint exists yet on a new branch | `CheckpointsService.getLatest()` throws `404 Not Found`. |
| Unknown file extension sent to AST worker (e.g. `.md`, `.png`) | `ParserRegistry.getParser(ext)` returns `null`; worker skips cleanly without failing the job. |

---

## 4. OOP Principles Summary

| Principle / Pattern | Where Used | Practical Benefit |
| :--- | :--- | :--- |
| **Single Responsibility (SRP)** | `RepoUrlNormalizer`, `SymbolGraphPruner`, `LocalGitContextProvider` | Small, readable units that do one thing well. |
| **Open/Closed (OCP)** | `ILanguageParser`, `IHarnessConfigurator` | Add new languages or IDEs by adding 1 class—no core rewrites. |
| **Dependency Inversion (DIP)** | `CheckpointsService` $\to$ `IRepoStore`, `KonomisMcpServer` $\to$ `IKonomisApiClient` | Fast Vitest unit tests with fake in-memory mocks. |
| **Repository Pattern** | `DrizzleRepoStore`, `DrizzleCheckpointStore`, `DrizzleSymbolStore` | Keeps SQL/Drizzle isolated from business logic. |
| **Strategy + Registry** | `ParserRegistry` + `ILanguageParser` | Clean multi-language Tree-sitter support. |
| **Adapter Pattern** | `IHarnessConfigurator` (Antigravity, Codex, Claude, Cursor) | Unifies 4 different IDE config formats behind 1 interface. |

---

## 5. Testing Plan (Step 5 — Vitest)

* **`RepoUrlNormalizer.spec.ts`:** *(Implemented)* SSH, HTTPS, trailing slashes, uppercase, `local:` fallback.
* **`CheckpointsService.spec.ts`:** *(Implemented)* Unit tests using fake in-memory `IRepoStore` / `ICheckpointStore` (`create`, `getLatest`, `shortId`, `commitSha`, `dirtyFiles`, parallel `worktreeKey` isolation, multi-owner isolation, `404` missing branch).
* **`KonomisMcpServer.spec.ts`:** *(Slice 2A)* Unit tests using fake `IGitContextProvider` + `IKonomisApiClient` verifying `save_checkpoint`, `get_session_handoff`, compact Markdown header, git-drift warnings, and `.konomis/HANDOFF.md` offline fallback.
* **`SymbolGraphPruner.spec.ts`:** *(Slice 3)* Pure graph ranking tests verifying hub damping (e.g. `logger` penalized), Personalized PageRank seeding, and strict token-budget cutoff.
* **`TypeScriptParser.spec.ts`:** *(Slice 3)* Sample TS file $\to$ asserts extracted functions, signatures, and `calls` edges.
