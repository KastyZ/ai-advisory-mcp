#!/usr/bin/env node
// Streamable HTTP entry point (stateless). Run: node build/http.js  (PORT, default 3000).
// Endpoint: POST /mcp. Health check: GET /health.
import { createServer as createHttpServer, type IncomingMessage, type ServerResponse } from "node:http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createServer, VERSION, type ServerOptions } from "./server.js";
import { SITE_URL } from "./info.js";

const MAX_BODY = 64 * 1024;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 60; // MCP POSTs per IP per minute

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "content-type, mcp-session-id, mcp-protocol-version, accept",
    "Access-Control-Allow-Methods": "POST, GET, DELETE, OPTIONS",
  });
  res.end(JSON.stringify(body));
}

function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error("body too large"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(new Error("invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

export function createHttpApp(opts: ServerOptions = {}) {
  const hits = new Map<string, { n: number; reset: number }>();
  return createHttpServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (req.method === "OPTIONS") return send(res, 204, {});
    if (url.pathname === "/health") return send(res, 200, { ok: true, version: VERSION });
    if (url.pathname === "/" && req.method === "GET") {
      return send(res, 200, {
        name: "AI Advisory Consulting Committee MCP server",
        version: VERSION,
        mcp_endpoint: "/mcp",
        transport: "streamable-http (stateless)",
        website: SITE_URL,
      });
    }
    if (url.pathname !== "/mcp") return send(res, 404, { error: "not found" });
    if (req.method !== "POST") {
      return send(res, 405, { jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed. Use POST." }, id: null });
    }
    const ip = String(req.headers["x-forwarded-for"] ?? req.socket.remoteAddress ?? "?").split(",")[0].trim();
    const now = Date.now();
    const h = hits.get(ip);
    if (!h || h.reset < now) hits.set(ip, { n: 1, reset: now + RATE_WINDOW_MS });
    else if (++h.n > RATE_MAX) return send(res, 429, { error: "rate limited" });
    try {
      const body = await readBody(req);
      const server = createServer(opts);
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true,
      });
      res.on("close", () => {
        void transport.close();
        void server.close();
      });
      await server.connect(transport);
      await transport.handleRequest(req, res, body);
    } catch (err) {
      if (!res.headersSent) {
        send(res, 400, { jsonrpc: "2.0", error: { code: -32700, message: (err as Error).message }, id: null });
      }
    }
  });
}

// Run directly (not when imported by tests).
if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT ?? 3000);
  createHttpApp({ allowTest: false }).listen(port, () => {
    console.error(`ai-advisory-committee MCP server (streamable HTTP) on :${port}/mcp`);
  });
}
