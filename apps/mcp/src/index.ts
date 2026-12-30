import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const server = new McpServer({
  name: "konomis",
  version: "0.1.0",
});

server.registerTool(
  "konomis_ping",
  {
    title: "Konomis Ping",
    description:
      "Health check tool to verify that konomis-mcp is connected. Example: konomis_ping({ message: \"hello\" }).",
    inputSchema: {
      message: z.string().optional().describe("Optional message to echo back."),
    },
    annotations: {
      readOnlyHint: true,
      idempotentHint: true,
    },
  },
  async ({ message }) => {
    const echo = message?.trim() ? ` | echo: "${message.trim()}"` : "";
    return {
      content: [
        {
          type: "text",
          text: `[Konomis] pong from konomis-mcp (cwd: ${process.cwd()})${echo}`,
        },
      ],
    };
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  process.stderr.write(`konomis-mcp fatal: ${message}\n`);
  process.exit(1);
});
