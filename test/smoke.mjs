import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
const live = process.argv.includes("--live");
const transport = new StdioClientTransport({
  command: "node", args: ["build/index.js"],
  env: { ...process.env, AI_ADVISORY_ALLOW_TEST: "1" },
});
const client = new Client({ name: "smoke", version: "0.0.1" });
await client.connect(transport);
const tools = await client.listTools();
console.log("TOOLS:", tools.tools.map(t => t.name));
if (tools.tools.length !== 3) throw new Error("expected 3 tools");
const info = await client.callTool({ name: "get_service_info", arguments: {} });
console.log("INFO:", info.content[0].text.slice(0, 400), "...");
const bad = await client.callTool({ name: "submit_advisory_request", arguments: { tier: "bogus", summary: "x", contact: "y" } });
console.log("BAD TIER isError:", bad.isError, bad.content[0].text);
const dry = await client.callTool({ name: "submit_advisory_request", arguments: { tier: "standard", summary: "dry", contact: "a@b.c", dry_run: true } });
console.log("DRY:", dry.content[0].text);
const st = await client.callTool({ name: "check_request_status", arguments: { reference: "AA-2026-K7QM", contact: "a@b.c", dry_run: true } });
console.log("STATUS DRY:", st.content[0].text.slice(0, 200));
if (live) {
  const r = await client.callTool({ name: "submit_advisory_request", arguments: {
    tier: "test", currency: "usd", summary: "AUTOMATED MCP TEST, ignore", contact: "aiadvisory.requests@gmail.com", notes: "Automated test of the MCP server. No action needed." } });
  console.log("LIVE isError:", r.isError, r.content[0].text.slice(0, 500));
}
await client.close();
