import type { AgentHarness, CheckpointResponse } from "@konomis/shared";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { IGitContextProvider } from "./git-context.provider.js";
import {
    formatHandoffBody,
    formatHandoffMarkdown,
    formatSaveConfirmation,
} from "./handoff.formatter.js";
import type { IKonomisApiClient } from "./konomis-api.client.js";
import type { ILocalHandoffStore } from "./local-handoff.store.js";

export interface SaveCheckpointArgs {
    workingGoal: string;
    failedAttempts?: string[];
    nextSteps?: string[];
    touchedSymbols?: string[];
    summary?: string;
}

export interface KonomisMcpDeps {
    git: IGitContextProvider;
    api: IKonomisApiClient;
    localStore: ILocalHandoffStore;
    defaultHarness: AgentHarness;
}

export class KonomisMcpServer {
    readonly server: McpServer;

    constructor(private readonly deps: KonomisMcpDeps) {
        this.server = new McpServer({ name: "konomis", version: "0.1.0" });
        this.registerTools();
    }
    async handleSaveCheckpoint(args: SaveCheckpointArgs): Promise<{
        content: Array<{ type: "text"; text: string }>;
        isError?: boolean;
    }> {
        const { git, api, localStore, defaultHarness } = this.deps;
        const [repoUrl, branch, worktreeKey, commitSha, dirtyFiles] = await Promise.all([
            git.getRepoUrl(),
            git.getBranch(),
            git.getWorktreeKey(),
            git.getCommitSha(),
            git.getDirtyFiles(),
        ]);

        const dto = {
            repoUrl,
            branch,
            worktreeKey,
            commitSha,
            dirtyFiles,
            deviceName: git.getDeviceName(),
            agentHarness: defaultHarness,
            workingGoal: args.workingGoal.trim(),
            failedAttempts: args.failedAttempts ?? [],
            nextSteps: args.nextSteps ?? [],
            touchedSymbols: args.touchedSymbols ?? [],
            summary: args.summary?.trim() || undefined,
        };

        try {
            const saved = await api.saveCheckpoint(dto);
            await localStore.write(formatHandoffBody(saved));
            return {
                content: [{ type: "text", text: formatSaveConfirmation(saved, ".konomis/HANDOFF.md", true) }],
            };
        } catch {
            const offlineCard: CheckpointResponse = {
                ...dto,
                id: 0,
                shortId: "kn-local",
                createdAt: new Date().toISOString(),
            };
            await localStore.write(formatHandoffBody(offlineCard));
            return {
                content: [{ type: "text", text: formatSaveConfirmation(offlineCard, ".konomis/HANDOFF.md", false) }],
            };
        }
    }
    async handleGetSessionHandoff(branchOverride?: string): Promise<{
        content: Array<{ type: "text"; text: string }>;
        isError?: boolean;
    }> {
        const { git, api, localStore, defaultHarness } = this.deps;
        const [repoUrl, detectedBranch, worktreeKey] = await Promise.all([
            git.getRepoUrl(),
            git.getBranch(),
            git.getWorktreeKey(),
        ]);
        const branch = branchOverride?.trim() || detectedBranch;

        try {
            const latest = await api.getLatestHandoff(repoUrl, branch, worktreeKey);
            if (!latest) {
                const local = await localStore.read();
                if (local) {
                    return {
                        content: [{ type: "text", text: `[Konomis] Resumed from local mirror (not yet synced) · branch: ${branch}\n\n${local}` }],
                    };
                }
                return {
                    content: [{
                        type: "text",
                        text: `[Konomis] No checkpoint found for "${branch}" yet. Save one first with save_checkpoint({ workingGoal: "..." }).`,
                    }],
                };
            }

            const drift = await git.getDriftSince(latest.commitSha);
            await localStore.write(formatHandoffBody(latest, drift));
            return {
                content: [{ type: "text", text: formatHandoffMarkdown(latest, drift, defaultHarness) }],
            };
        } catch (err: unknown) {
            const local = await localStore.read();
            if (local) {
                return {
                    content: [{ type: "text", text: `[Konomis] Resumed from local mirror (OFFLINE) · branch: ${branch}\n\n${local}` }],
                };
            }
            const msg = err instanceof Error ? err.message : String(err);
            return {
                isError: true,
                content: [{
                    type: "text",
                    text: `[Konomis] Server unreachable (${msg}) and no local .konomis/HANDOFF.md found. Start apps/server or call save_checkpoint({ workingGoal: "..." }) to save locally.`,
                }],
            };
        }
    }
    private registerTools(): void {
        this.server.registerTool(
            "konomis_ping",
            {
                title: "Konomis Ping",
                description:
                    "Health check tool to verify konomis-mcp is connected. Example: konomis_ping({ message: \"hello\" }).",
                inputSchema: { message: z.string().optional() },
                annotations: { readOnlyHint: true, idempotentHint: true },
            },
            async ({ message }) => ({
                content: [{ type: "text", text: `[Konomis] pong (cwd: ${process.cwd()})${message?.trim() ? ` | echo: "${message.trim()}"` : ""}` }],
            }),
        );

        this.server.registerTool(
            "save_checkpoint",
            {
                title: "Save Session Checkpoint",
                description:
                    "Save current working memory (goal, failed attempts, next steps, touched symbols) so another device or AI agent can resume cleanly. Do NOT use for casual Q&A—use when wrapping up, hitting limits, or before /clear. Example: save_checkpoint({ workingGoal: \"Fix auth race condition\", failedAttempts: [\"Redlock added latency\"], nextSteps: [\"Use SELECT FOR UPDATE\"], touchedSymbols: [\"CheckoutService.placeOrder\"] }).",
                inputSchema: {
                    workingGoal: z.string().min(1),
                    failedAttempts: z.array(z.string()).optional(),
                    nextSteps: z.array(z.string()).optional(),
                    touchedSymbols: z.array(z.string()).optional(),
                    summary: z.string().optional(),
                },
                annotations: { readOnlyHint: false, idempotentHint: false },
            },
            async (args) => this.handleSaveCheckpoint(args),
        );

        this.server.registerTool(
            "get_session_handoff",
            {
                title: "Get Session Handoff",
                description:
                    "MANDATORY FIRST STEP when resuming work on a branch, after /clear, or after switching devices/AI tools. Returns the latest Handoff Card plus git-drift warnings. Example: get_session_handoff({}).",
                inputSchema: {
                    branch: z.string().optional().describe("Optional branch override; defaults to current git branch."),
                },
                annotations: { readOnlyHint: true, idempotentHint: true },
            },
            async ({ branch }) => this.handleGetSessionHandoff(branch),
        );
    }
}