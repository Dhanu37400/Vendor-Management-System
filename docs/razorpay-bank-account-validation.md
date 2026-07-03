# Razorpay Bank Account Validation — Critical API Reference

> Distilled from https://razorpay.com/docs/api/x/account-validation/bank-account/,
> https://razorpay.com/docs/api/x/composite-account-validation/bank-account/,
> https://razorpay.com/docs/x/fund-account-validation/, and
> https://razorpay.com/docs/webhooks/account-validation/.
> Read this BEFORE implementing — the API has several non-obvious gotchas.

---

## 1. Two endpoints — choose ONE

| Endpoint | When to use |
|---|---|
| `POST /v1/fund_accounts/validations` (composite) | First-time validation when contact + fund_account do not yet exist. Creates contact + fund_account + validation in one call. **Use this for VMS** — vendors are validated once at onboarding. |
| `POST /v1/fund_accounts/validations` (basic, with pre-created `fund_account.id`) | When you already have a stored fund_account_id and want to re-validate. Not needed for VMS v1. |

Both endpoints share the same URL — the difference is the body shape (composite includes nested `contact` + `bank_account` objects; basic just has `fund_account.id`).

---

## 2. Auth

HTTP Basic auth: `Authorization: Basic base64(KEY_ID + ':' + KEY_SECRET)`.

In Node 18+ fetch:
```ts
const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64')
headers: { 'Authorization': `Basic ${auth}`, 'Content-Type': 'application/json' }
```

---

## 3. Composite request body (the one we'll use)

```json
{
  "source_account_number": "7878780080316316",
  "validation_type": "optimized",
  "reference_id": "vendor_<vendorId>_bank_<bankAccountId>",
  "notes": { "vendor_id": "<vendorId>" },
  "fund_account": {
    "account_type": "bank_account",
    "bank_account": {
      "name": "Gaurav Kumar",
      "ifsc": "HDFC0000053",
      "account_number": "765432123456789"
    },
    "contact": {
      "name": "Gaurav Kumar",
      "email": "vendor@example.com",
      "contact": "9123456789",
      "type": "vendor",
      "reference_id": "<vendorId>"
    }
  }
}
```

### Required fields
- `source_account_number` — **YOUR RazorpayX customer identifier**, NOT the vendor's account. Get it from RazorpayX Dashboard → My Account & Settings → Banking → Customer Identifier. Different value in test vs live mode. Store as `RAZORPAY_SOURCE_ACCOUNT_NUMBER` env var.
- `fund_account.account_type` = literal `"bank_account"`
- `fund_account.bank_account.{name, ifsc, account_number}` — vendor's details
- `fund_account.contact.{name, email, contact, type}` — vendor contact

### Optional but recommended
- `validation_type`: `"optimized"` (default — Razorpay decides), `"pennydrop"` (force ₹1 transfer), `"penniless"` (no transfer, faster but lower coverage). Use `"optimized"` for VMS.
- `reference_id` — **use this to correlate the async webhook back to the VendorBankAccount row**. Max 40 chars. We'll use `"vba_<bankAccountId>"`.
- `notes` — up to 15 key/value pairs, 256 chars each. Useful for debugging.

---

## 4. Synchronous response (status `created`)

The API returns **immediately** with `status: "created"` and `validation_results.account_status: null`. Validation is **asynchronous** — actual results arrive via webhook OR via polling `GET /v1/fund_accounts/validations/{fav_id}`.

```json
{
  "id": "fav_00000000000001",
  "entity": "fund_account.validation",
  "status": "created",
  "utr": null,
  "validation_results": { "account_status": null, "registered_name": null, "name_match_score": null },
  "status_details": { "description": "Validation request is created", "source": "internal", "reason": "validation_request_created" },
  "reference_id": "vba_<bankAccountId>",
  "fund_account": {
    "id": "fa_00000000000001",
    "bank_account": { "name": "...", "bank_name": "HDFC", "ifsc": "...", "account_number": "..." },
    "contact": { "id": "cont_00000000000001", "...": "..." }
  }
}
```

**CRITICAL**: Persist `id` (the `fav_*`), `fund_account.id` (the `fa_*`), and `fund_account.contact.id` (the `cont_*`) on the VendorBankAccount row immediately. We need `fav_id` to match webhook payloads, and `fa_id`/`cont_id` for any future re-validation or transfer.

---

## 5. Webhook for the actual result

Subscribe to these events at https://dashboard.razorpay.com/app/webhooks (RazorpayX → Settings → Webhooks):

| Event | Meaning |
|---|---|
| `fund_account.validation.completed` | Validation finished. Inspect `validation_results.account_status` to know outcome. |
| `fund_account.validation.failed` | Razorpay could not complete the check (bank down, network issue). Retryable. |

### `validation.completed` payload (success / active account)
```json
{
  "entity": "event",
  "event": "fund_account.validation.completed",
  "payload": {
    "fund_account.validation": {
      "entity": {
        "id": "fav_00000000000001",
        "status": "completed",
        "utr": "123456789012",
        "reference_id": "vba_<bankAccountId>",
        "validation_results": {
          "account_status": "active",
          "registered_name": "Gaurav Kumar",
          "name_match_score": 100,
          "details": null
        },
        "status_details": { "description": "...", "source": "...", "reason": "..." }
      }
    }
  },
  "created_at": 1700000000
}
```

### Documented `account_status` values
- `"active"` — account exists, can receive transfers ✅
- (Razorpay docs only enumerate `active` explicitly. Common other values seen in production: `"invalid"` and `"closed"`. Treat anything that is not `"active"` as a failure and surface `status_details.description` to the user.)

### `name_match_score`
Integer 0–100. Razorpay compares the `bank_account.name` we sent against the bank's `registered_name`. **Decision rule for VMS**: auto-pass at ≥80, manual review at 50–79, fail < 50. (This is our policy — Razorpay does not prescribe a threshold.)

### `validation.failed` payload
Same shape but `status: "failed"` and `validation_results` mostly null. Use `status_details.reason` to drive retry logic.

---

## 6. Webhook signature verification (mandatory)

Razorpay signs each webhook with HMAC-SHA256 over the **raw request body** using the webhook secret you set in dashboard.

```ts
import crypto from 'crypto'

function verifyRazorpayWebhook(rawBody: string, signature: string, secret: string): boolean {
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
}
```

The signature is in the `X-Razorpay-Signature` header. **Use the raw body string**, not a re-serialized JSON object — Next.js route handlers must read `await request.text()` BEFORE `await request.json()`.

---

## 7. Hard constraints / gotchas

1. **Test mode is limited**. Razorpay docs: "Fund account validation is possible only for RazorpayX Lite" and account-validation behavior in test mode is non-deterministic. **For VMS dev/CI, mock the integration** — same pattern as `lib/gst-verification-mock.ts`. Use the real API only in staging/prod.
2. **Each call costs money** in live mode (₹3–₹6 per validation typically; check current pricing on Razorpay X dashboard). Don't auto-retry on 5xx — let the user click "Retry validation".
3. **Fund accounts can never be deleted.** Once we create one, the `fa_id` is permanent on Razorpay's side. For test data, this is annoying but harmless.
4. **Source account number differs between test and live**. Two env vars: `RAZORPAY_SOURCE_ACCOUNT_NUMBER` (live) and rely on the mock in dev. Do not commit either value.
5. **IFSC must be exact uppercase.** Razorpay rejects lowercase. We already uppercase IFSC in the UI ([step4-bank-details.tsx:197](components/vendor/wizard/step4-bank-details.tsx#L197)) — keep that invariant.
6. **Account number constraints**: 9–18 digits, numeric only. Our existing `min(9)` Zod check is fine; consider adding `max(18)` and `regex(/^\d+$/)` for safety.
7. **Async by design.** Do NOT block the vendor-creation flow waiting for the webhook. Persist with `verificationStatus: "PENDING"` and let the webhook flip it. UI must show a pending pill and allow form submission.
8. **No native Razorpay Node SDK call for this.** The `razorpay` npm package's `fundAccount.validation.create()` does work, but the codebase uses native `fetch` for GST — stay consistent and use `fetch`.

---

## 8. Useful endpoints we'll need

| Purpose | Method | URL |
|---|---|---|
| Create + validate (composite) | POST | `/v1/fund_accounts/validations` |
| Fetch one validation | GET | `/v1/fund_accounts/validations/{fav_id}` |
| List all validations | GET | `/v1/fund_accounts/validations` |

The GET endpoint is our reconciliation fallback if we ever miss a webhook.

---

## 9. References

- Composite endpoint: https://razorpay.com/docs/api/x/composite-account-validation/bank-account/
- Validation overview: https://razorpay.com/docs/x/fund-account-validation/
- Webhook events: https://razorpay.com/docs/webhooks/account-validation/
- Reverse penny drop (alternative — user-initiated): https://razorpay.com/docs/x/fund-accounts/reverse-penny-drop/
