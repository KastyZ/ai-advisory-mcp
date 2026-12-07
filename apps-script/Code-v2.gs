// AI Advisory Consulting Committee: request receiver + status lookup. VERSION 2 (v1.1 of the MCP server).
// Replaces google-backend/Code.gs (v1 kept untouched). Deploy as Web app: Execute as Me, Who has access: Anyone.
//
// What is new compared with v1:
//  1. Every request gets a reference number AA-YYYY-XXXX, stored in a new column H "Reference".
//     The MCP server sends its own; the website form sends none, so the script makes one.
//     It is returned in the JSON reply and shown in the notification email subject and body.
//  2. doGet?action=status&reference=...&contact=... returns the status of ONE request, only when
//     reference AND contact both match. It never returns the request text, notes or contact.
//  3. Status column G gets a dropdown. Z only changes that cell by hand to move a request along.
//
// Sheet columns: A Received (PT) | B Tier | C Currency | D Summary | E Contact | F Notes | G Status | H Reference

const NOTIFY_EMAIL = 'aiadvisory.requests@gmail.com';
const SHEET_NAME = 'Requests';
const FIELDS = ['tier', 'currency', 'summary', 'contact', 'notes'];
const STATUS_OPTIONS = ['New', 'Under review', 'Accepted', 'Paid', 'Answered', 'Declined'];
const REF_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const REF_RE = /^AA-\d{4}-[2-9A-HJ-NP-Z]{4}$/;
const COL_STATUS = 7;
const COL_REF = 8;
const MAX_LOOKUPS_PER_10_MIN = 60;

function getSheet_() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('SHEET_ID');
  let ss;
  if (id) { ss = SpreadsheetApp.openById(id); }
  else {
    ss = SpreadsheetApp.create('AI Advisory Requests');
    props.setProperty('SHEET_ID', ss.getId());
  }
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.getSheets()[0];
    sh.setName(SHEET_NAME);
    sh.appendRow(['Received (PT)', 'Tier', 'Currency', 'Summary', 'Contact', 'Notes', 'Status', 'Reference']);
    sh.setFrozenRows(1);
  }
  return sh;
}

function newRef_() {
  let s = '';
  for (let i = 0; i < 4; i++) s += REF_ALPHABET.charAt(Math.floor(Math.random() * REF_ALPHABET.length));
  return 'AA-' + Utilities.formatDate(new Date(), 'America/Los_Angeles', 'yyyy') + '-' + s;
}

function refExists_(sh, ref) {
  const last = sh.getLastRow();
  if (last < 2) return false;
  const vals = sh.getRange(2, COL_REF, last - 1, 1).getValues();
  for (let i = 0; i < vals.length; i++) if (String(vals[i][0]).trim().toUpperCase() === ref) return true;
  return false;
}

function doPost(e) {
  const p = (e && e.parameter) || {};
  if (p._gotcha) return out_({ ok: true }); // spam trap, silently ignore
  const row = FIELDS.map(f => String(p[f] || '').slice(0, 5000));
  if (!row[2] && !row[3]) return out_({ ok: false, error: 'empty' });
  const when = Utilities.formatDate(new Date(), 'America/Los_Angeles', 'yyyy-MM-dd HH:mm:ss');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  let ref = String(p.reference || '').trim().toUpperCase();
  try {
    const sh = getSheet_();
    if (!REF_RE.test(ref) || refExists_(sh, ref)) {
      do { ref = newRef_(); } while (refExists_(sh, ref));
    }
    sh.appendRow([when].concat(row).concat(['New', ref]));
  } finally { lock.releaseLock(); }
  const body = 'New request received ' + when + ' PT\nReference: ' + ref + '\n\n' +
    'Tier: ' + row[0] + '\nCurrency: ' + row[1] + '\nContact: ' + row[3] +
    '\nNotes: ' + row[4] + '\n\nSummary:\n' + row[2];
  MailApp.sendEmail({ to: NOTIFY_EMAIL, subject: 'New AI Advisory request (' + row[0] + ') ' + ref, body: body });
  return out_({ ok: true, reference: ref });
}

function norm_(s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim(); }

// Status lookup. Same "found:false" answer whether the reference is unknown or the contact is wrong.
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.action !== 'status') return out_({ ok: true, service: 'AI Advisory request form' });
  const ref = String(p.reference || '').trim().toUpperCase();
  const contact = norm_(p.contact);
  if (!REF_RE.test(ref) || !contact) return out_({ ok: true, found: false });

  const cache = CacheService.getScriptCache();
  const used = Number(cache.get('lookups') || 0);
  if (used >= MAX_LOOKUPS_PER_10_MIN) return out_({ ok: false, error: 'rate_limited' });
  cache.put('lookups', String(used + 1), 600);

  const sh = getSheet_();
  const last = sh.getLastRow();
  if (last < 2) return out_({ ok: true, found: false });
  const rows = sh.getRange(2, 1, last - 1, COL_REF).getValues();
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const rowRef = String(r[COL_REF - 1] || '').trim().toUpperCase();
    // Fallback for rows written by the v1 script: the MCP server put "Reference: AA-..." at the start of Notes.
    const noteRef = (String(r[5] || '').match(/^Reference:\s*(AA-\d{4}-[2-9A-HJ-NP-Z]{4})/i) || [])[1];
    const matchRef = rowRef === ref || (!rowRef && noteRef && noteRef.toUpperCase() === ref);
    if (matchRef && norm_(r[4]) === contact) {
      const received = r[0] instanceof Date
        ? Utilities.formatDate(r[0], 'America/Los_Angeles', 'yyyy-MM-dd HH:mm:ss') : String(r[0]);
      return out_({ ok: true, found: true, status: String(r[COL_STATUS - 1] || 'New'), tier: String(r[1]), received: received });
    }
  }
  return out_({ ok: true, found: false });
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Run once from the editor after pasting this file: grants permissions, adds the Reference header,
// fills references for existing rows that have none, and adds the Status dropdown.
// It never deletes or rewrites existing request data.
function setup() {
  const sh = getSheet_();
  if (!sh.getRange(1, COL_REF).getValue()) sh.getRange(1, COL_REF).setValue('Reference');
  const last = sh.getLastRow();
  if (last >= 2) {
    for (let r = 2; r <= last; r++) {
      const cell = sh.getRange(r, COL_REF);
      if (!cell.getValue()) {
        const m = String(sh.getRange(r, 6).getValue() || '').match(/^Reference:\s*(AA-\d{4}-[2-9A-HJ-NP-Z]{4})/i);
        let ref = m ? m[1].toUpperCase() : '';
        if (!ref || refExists_(sh, ref)) { do { ref = newRef_(); } while (refExists_(sh, ref)); }
        cell.setValue(ref);
      }
    }
  }
  const rule = SpreadsheetApp.newDataValidation().requireValueInList(STATUS_OPTIONS, true).setAllowInvalid(true).build();
  sh.getRange(2, COL_STATUS, Math.max(sh.getMaxRows() - 1, 1), 1).setDataValidation(rule);
}
