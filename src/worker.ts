// Cloudflare Workers entry point (Web Standard fetch handler, stateless Streamable HTTP).
// Deploy with wrangler, see docs/hosting.md. Endpoint: POST /mcp.
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createServer, VERSION } from "./server.js";
import { SITE_URL } from "./info.js";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, mcp-session-id, mcp-protocol-version, accept",
  "Access-Control-Allow-Methods": "POST, GET, DELETE, OPTIONS",
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });
}

export async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (url.pathname === "/health") return json(200, { ok: true, version: VERSION });
  if (url.pathname === "/" && request.method === "GET") {
    return json(200, {
      name: "AI Advisory Consulting Committee MCP server",
      version: VERSION,
      mcp_endpoint: "/mcp",
      transport: "streamable-http (stateless)",
      website: SITE_URL,
    });
  }
  if (url.pathname !== "/mcp") return json(404, { error: "not found" });
  if (request.method !== "POST") {
    return json(405, { jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed. Use POST." }, id: null });
  }
  const server = createServer({ allowTest: false });
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  const res = await transport.handleRequest(request);
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  return new Response(res.body, { status: res.status, headers });
}

export default {
  fetch(request: Request): Promise<Response> {
    return handle(request);
  },
};
