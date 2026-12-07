# Redeploy the Apps Script receiver (v2), about 5 minutes

Needed for: reference numbers stored in the Sheet, and `check_request_status` going live.
Until this is done the MCP server still works. It sends the reference inside Notes, so it shows in the Sheet and the email, and `check_request_status` says live lookup is not on yet.

1. Open the existing Apps Script project that receives the form (script.google.com, signed in as the account that owns it).
2. Open `Code.gs`. Copy its full text into a safe place first (or File, Make a copy) so v1 can be restored.
3. Select all in `Code.gs` and replace with the full text of `Code-v2.gs`. Save.
4. In the function dropdown pick `setup`, click Run. Approve the permission prompt if shown. This adds the "Reference" header in column H, fills references for old rows, and adds a Status dropdown. It does not delete or change request data.
5. Deploy, Manage deployments, click the pencil on the existing Web app deployment, Version: New version, Deploy. Keep Execute as: Me and Who has access: Anyone. The URL stays the same, so nothing else changes.
6. Test: open `<web app URL>?action=status&reference=AA-2026-0000&contact=x` in a browser. Expected: `{"ok":true,"found":false}`. The plain URL still shows `{"ok":true,"service":"AI Advisory request form"}`.

## Using it
Change the Status cell (column G) by hand as a request moves: New, Under review, Accepted, Paid, Answered, Declined. The MCP tool reports: received, under review, accepted (awaiting payment), paid, answered, declined.
Lookups return only the status, tier and received time, and only when reference and contact both match.
