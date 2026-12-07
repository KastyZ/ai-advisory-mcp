# Plan: get_payment_link (NOT implemented)

Stripe is not set up and pricing is undecided, so there is no such tool. Payment is arranged by email after acceptance.

Intended design once Stripe exists:
- `get_payment_link(reference, contact)`, read-only, same reference+contact match as `check_request_status`.
- Returns a link only when the Sheet status is Accepted (accepted_awaiting_payment). Otherwise returns the current status and no link.
- Apps Script adds a `Payment link` column I. Z (or the assistant, with Z's OK) pastes the Stripe Payment Link there when accepting. `doGet?action=payment` returns it for a matching row.
- The link is a hosted Stripe page, so the Committee never handles card data. The bank and crypto details stay in email only, after acceptance.
- Add `paid` detection later via a Stripe webhook into the Sheet, or by Z marking the Status cell.
- Disclaimer and commitments stay in the response.
