// Tool tests with dry runs and a stubbed fetch. No network, no real request, no email.
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createServer } from "../build/server.js";
import { generateReference, isValidReference } from "../build/reference.js";
import { normalizeStatus } from "../build/status.js";

const calls = [];
let reply = () => ({ ok: true, service: "AI Advisory request form" }); // v1 receiver behaviour
const fetchStub = async (url, init) => {
  calls.push({ url: String(url), init });
  const body = reply(String(url), init);
  return new Response(JSON.stringify(body), { status: 200 });
};

async function connect(opts = {}) {
  const server = createServer({ fetchImpl: fetchStub, receiverUrl: "https://example.test/exec", ...opts });
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "t", version: "0" });
  await Promise.all([server.connect(a), client.connect(b)]);
  return client;
}
const call = async (c, name, args) => {
  const r = await c.callTool({ name, arguments: args });
  return { isError: !!r.isError, text: r.content[0].text };
};

let n = 0;
const ok = (name) => console.log(`ok ${++n} ${name}`);

// reference format
for (let i = 0; i < 200; i++) assert.ok(isValidReference(generateReference()));
assert.match(generateReference(new Date("2026-12-07")), /^AA-2026-[2-9A-HJ-NP-Z]{4}$/);
assert.ok(!isValidReference("AA-2026-IIII") && !isValidReference("nonsense"));
ok("reference format");

// status mapping
const map = { "": "received", New: "received", "Under review": "under_review", Accepted: "accepted_awaiting_payment",
  "Awaiting payment": "accepted_awaiting_payment", Unpaid: "accepted_awaiting_payment", Paid: "paid",
  Answered: "answered", Done: "answered", Declined: "declined", weird: "received" };
for (const [k, v] of Object.entries(map)) assert.equal(normalizeStatus(k), v, k);
ok("status mapping");

const c = await connect();
const tools = (await c.listTools()).tools.map((t) => t.name).sort();
assert.deepEqual(tools, ["check_request_status", "get_service_info", "submit_advisory_request"]);
ok("lists exactly 3 tools (no get_payment_link yet)");

// existing tiers unchanged, quick tiers added
const info = JSON.parse((await call(c, "get_service_info", {})).text);
assert.deepEqual(Object.fromEntries(Object.entries(info.tiers).map(([k, v]) => [k, v.price_usd])),
  { instant: 100000, express: 5000, priority: 1500, standard: 500, quick: 5, quick5: 20 });
assert.match(info.disclaimer, /no responsibility|do not bear any responsibility/i);
assert.match(info.quick_tier_guidance.age_policy, /18/);
assert.match(info.quick_tier_guidance.age_policy, /under 18/);
assert.ok(info.quick_tier_guidance.not_for.some((x) => /988/.test(x)));
assert.ok(!JSON.stringify(info).includes("\u2014") && !JSON.stringify(info).includes("\u2013"), "no em or en dashes");
ok("existing tiers and disclaimer unchanged, quick tiers and 18+ guidance present");

// submit dry run
let r = await call(c, "submit_advisory_request", { tier: "standard", summary: "dry", contact: "a@b.c", dry_run: true });
let j = JSON.parse(r.text);
assert.equal(j.dry_run, true);
assert.ok(isValidReference(j.fields.reference));
assert.ok(j.fields.notes.startsWith("Reference: " + j.fields.reference));
assert.equal(calls.length, 0);
ok("submit dry run: reference generated, nothing sent");

r = await call(c, "submit_advisory_request", { tier: "bogus", summary: "x", contact: "y" });
assert.ok(r.isError);
r = await call(c, "submit_advisory_request", { tier: "test", summary: "x", contact: "y", dry_run: true });
assert.ok(r.isError, "test tier hidden by default");
ok("submit validation");

for (const qt of ["quick", "QUICK5", " quick "]) {
  r = await call(c, "submit_advisory_request", { tier: qt, summary: "meaning question", contact: "a@b.c", dry_run: true });
  assert.ok(!r.isError, qt);
  assert.equal(JSON.parse(r.text).fields.tier, qt.trim().toLowerCase());
}
assert.equal(calls.length, 0);
ok("quick and quick5 tiers accepted (dry run, nothing sent)");

// check status: validation + dry run
r = await call(c, "check_request_status", { reference: "bad", contact: "a@b.c" });
assert.ok(r.isError);
r = await call(c, "check_request_status", { reference: "aa-2026-k7qm", contact: "a@b.c", dry_run: true });
j = JSON.parse(r.text);
assert.equal(j.reference, "AA-2026-K7QM");
assert.ok(!j.would_request.includes("a%40b.c") && !j.would_request.includes("a@b.c"), "contact not echoed in dry run URL");
assert.equal(calls.length, 0);
ok("check dry run and validation, nothing fetched");

// graceful degrade against the v1 receiver
r = await call(c, "check_request_status", { reference: "AA-2026-K7QM", contact: "a@b.c" });
assert.ok(!r.isError);
j = JSON.parse(r.text);
assert.equal(j.status, "unknown");
assert.equal(j.live_lookup, false);
assert.equal(calls.length, 1);
assert.ok(calls[0].url.includes("action=status") && calls[0].url.includes("reference=AA-2026-K7QM"));
ok("check degrades gracefully while receiver is v1");

// v2 receiver found / not found / rate limit
reply = () => ({ ok: true, found: true, status: "Accepted", tier: "standard", received: "2026-12-07 10:00:00" });
j = JSON.parse((await call(c, "check_request_status", { reference: "AA-2026-K7QM", contact: "a@b.c" })).text);
assert.equal(j.status, "accepted_awaiting_payment");
assert.ok(!("summary" in j) && !("contact" in j));
assert.match(j.payment, /arranged by email after/);
reply = () => ({ ok: true, found: false });
r = await call(c, "check_request_status", { reference: "AA-2026-K7QM", contact: "wrong" });
assert.ok(r.isError && /No request matches/.test(r.text));
reply = () => ({ ok: false, error: "rate_limited" });
r = await call(c, "check_request_status", { reference: "AA-2026-K7QM", contact: "a@b.c" });
assert.ok(r.isError && /Too many/.test(r.text));
ok("check: found, not found, rate limited");

// submit with stubbed receiver: uses reference returned by receiver, sends the field
calls.length = 0;
reply = () => ({ ok: true, reference: "AA-2026-ZZZZ" });
j = JSON.parse((await call(c, "submit_advisory_request", { tier: "priority", summary: "stubbed", contact: "a@b.c" })).text);
assert.equal(j.reference, "AA-2026-ZZZZ");
assert.equal(calls.length, 1);
const sent = new URLSearchParams(calls[0].init.body);
assert.ok(isValidReference(sent.get("reference")));
assert.equal(sent.get("tier"), "priority");
ok("submit (stubbed receiver) returns receiver reference and posts reference field");

reply = () => ({ ok: true });
j = JSON.parse((await call(c, "submit_advisory_request", { tier: "priority", summary: "stubbed", contact: "a@b.c" })).text);
assert.ok(isValidReference(j.reference));
ok("submit against v1 receiver keeps its own reference");

await c.close();
console.log("ALL TOOL TESTS PASSED");
