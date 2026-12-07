// Runs apps-script/Code-v2.gs against an in-memory fake of the Apps Script services.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const src = fs.readFileSync(new URL("../apps-script/Code-v2.gs", import.meta.url), "utf8");
const rows = [["Received (PT)", "Tier", "Currency", "Summary", "Contact", "Notes", "Status", "Reference"]];
const mails = [];
const props = { SHEET_ID: "x" };
const cacheStore = {};
const sheet = {
  getLastRow: () => rows.length,
  getMaxRows: () => 1000,
  appendRow: (r) => rows.push(r),
  getRange: (r, c, nr = 1, nc = 1) => ({
    getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => (rows[r - 1 + i] || [])[c - 1 + j] ?? "")),
    getValue: () => (rows[r - 1] || [])[c - 1] ?? "",
    setValue: (v) => { rows[r - 1][c - 1] = v; },
    setDataValidation: () => {},
  }),
  setFrozenRows() {}, setName() {},
};
const ctx = {
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k], setProperty: (k, v) => (props[k] = v) }) },
  SpreadsheetApp: { openById: () => ({ getSheetByName: () => sheet }), newDataValidation: () => ({ requireValueInList() { return this; }, setAllowInvalid() { return this; }, build() { return {}; } }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  CacheService: { getScriptCache: () => ({ get: (k) => cacheStore[k], put: (k, v) => (cacheStore[k] = v) }) },
  Utilities: { formatDate: (d, tz, f) => (f === "yyyy" ? String(d.getFullYear()) : "2026-12-07 10:00:00") },
  MailApp: { sendEmail: (m) => mails.push(m) },
  ContentService: { createTextOutput: (s) => ({ s, setMimeType() { return this; } }), MimeType: { JSON: "json" } },
  Date, Math, String, Number, JSON, RegExp,
};
vm.createContext(ctx);
vm.runInContext(src, ctx);
const run = (code) => JSON.parse(vm.runInContext(code, ctx).s);
const post = (p) => { ctx.__p = p; return run("doPost({parameter: __p})"); };
const get = (p) => { ctx.__p = p; return run("doGet({parameter: __p})"); };
let n = 0; const ok = (m) => console.log(`ok ${++n} apps script: ${m}`);

// MCP-server style post
let r = post({ tier: "standard", currency: "usd", summary: "s", contact: "A@B.c ", notes: "Reference: AA-2026-K7QM\nhi", reference: "AA-2026-K7QM" });
assert.deepEqual(r, { ok: true, reference: "AA-2026-K7QM" });
assert.equal(rows[1][7], "AA-2026-K7QM");
assert.equal(rows[1][6], "New");
assert.match(mails[0].subject, /^New AI Advisory request \(standard\) AA-2026-K7QM$/);
ok("stores reference in column H and puts it in the email subject");

// collision gets a new reference
r = post({ tier: "standard", summary: "s2", contact: "c@d.e", reference: "AA-2026-K7QM" });
assert.notEqual(r.reference, "AA-2026-K7QM");
assert.match(r.reference, /^AA-\d{4}-[2-9A-HJ-NP-Z]{4}$/);
ok("duplicate reference is replaced");

// website form: no reference, script makes one
r = post({ tier: "priority", summary: "web", contact: "web@x.y" });
assert.match(r.reference, /^AA-/);
ok("form post without reference gets one");

// spam + empty
assert.deepEqual(post({ _gotcha: "x", summary: "s" }), { ok: true });
assert.equal(post({ tier: "standard" }).ok, false);
ok("spam trap and empty still handled");

// lookup
assert.deepEqual(get({}), { ok: true, service: "AI Advisory request form" });
r = get({ action: "status", reference: "aa-2026-k7qm", contact: "a@b.c" });
assert.equal(r.found, true); assert.equal(r.status, "New"); assert.equal(r.tier, "standard");
assert.ok(!("summary" in r) && !("contact" in r) && !("notes" in r));
ok("lookup matches reference + contact (case/space-insensitive), returns only status/tier/received");

assert.equal(get({ action: "status", reference: "AA-2026-K7QM", contact: "other@x.y" }).found, false);
assert.equal(get({ action: "status", reference: "AA-2026-9999", contact: "a@b.c" }).found, false);
assert.equal(get({ action: "status", reference: "AA-2026-K7QM" }).found, false);
ok("wrong contact, unknown reference, missing contact all give found:false");

rows[1][6] = "Accepted";
assert.equal(get({ action: "status", reference: "AA-2026-K7QM", contact: "a@b.c" }).status, "Accepted");
ok("reflects Status column edits");

// v1-written row: no column H, reference in notes; setup() backfills
rows.push(["2026-12-06", "express", "usd", "old", "old@x.y", "Reference: AA-2026-ZQ22\nnote", "Paid"]);
assert.equal(get({ action: "status", reference: "AA-2026-ZQ22", contact: "old@x.y" }).status, "Paid");
vm.runInContext("setup()", ctx);
assert.equal(rows[rows.length - 1][7], "AA-2026-ZQ22");
ok("v1-era rows are found via Notes and backfilled by setup()");

// rate limit
cacheStore.lookups = "60";
assert.deepEqual(get({ action: "status", reference: "AA-2026-K7QM", contact: "a@b.c" }), { ok: false, error: "rate_limited" });
ok("lookup rate limit");
console.log("ALL APPS SCRIPT TESTS PASSED");
