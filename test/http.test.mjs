// Streamable HTTP (Node) and Worker handler, both exercised with dry runs only.
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createHttpApp } from "../build/http.js";
import { handle } from "../build/worker.js";

async function exercise(url) {
  const client = new Client({ name: "t", version: "0" });
  await client.connect(new StreamableHTTPClientTransport(new URL(url)));
  const names = (await client.listTools()).tools.map((t) => t.name).sort();
  assert.deepEqual(names, ["check_request_status", "get_service_info", "submit_advisory_request"]);
  const r = await client.callTool({ name: "submit_advisory_request", arguments: { tier: "standard", summary: "dry", contact: "a@b.c", dry_run: true } });
  assert.equal(JSON.parse(r.content[0].text).dry_run, true);
  const t = await client.callTool({ name: "submit_advisory_request", arguments: { tier: "test", summary: "dry", contact: "a@b.c", dry_run: true } });
  assert.ok(t.isError, "test tier is not available on hosted servers");
  await client.close();
}

const app = createHttpApp();
await new Promise((r) => app.listen(0, r));
const port = app.address().port;
await exercise(`http://127.0.0.1:${port}/mcp`);
assert.equal((await fetch(`http://127.0.0.1:${port}/health`)).status, 200);
assert.equal((await fetch(`http://127.0.0.1:${port}/mcp`)).status, 405);
console.log("ok node http transport");
app.close();

// Worker fetch handler through a local Node server that forwards to it
import { createServer } from "node:http";
const w = createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const request = new Request(`http://localhost${req.url}`, { method: req.method, headers: req.headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks) });
  const out = await handle(request);
  res.writeHead(out.status, Object.fromEntries(out.headers));
  res.end(Buffer.from(await out.arrayBuffer()));
});
await new Promise((r) => w.listen(0, r));
await exercise(`http://127.0.0.1:${w.address().port}/mcp`);
console.log("ok worker handler");
w.close();
console.log("ALL HTTP TESTS PASSED");
