#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./server.js";

async function main() {
  const server = createServer({ allowTest: process.env.AI_ADVISORY_ALLOW_TEST === "1" });
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("ai-advisory-committee MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
