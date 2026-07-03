# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Vendor Management System (VMS) for a financial institution. Handles vendor onboarding (invitation → registration → multi-level approval), invoice submission and approval,and a full audit trail. Built on Next.js 16 (App Router) + React 19 + TypeScript + Prisma/PostgreSQL + NextAuth v5.

## Commands

```bash
npm run dev              # Next.js dev server on :3000
npm run build            # Production build
npm run lint             # ESLint (next lint)
npm run test             # Vitest watch mode
npm run test:run         # Vitest single run
npm run test:ui          # Vitest UI
npm run test:run -- lib/utils/__tests__/gst.test.ts   # Run a single test file

# Prisma (no script aliases — use npx)
npx prisma generate                       # Regenerate client after schema edits
npx prisma migrate dev --name <name>      # Create + apply migration
npx prisma migrate deploy                 # Apply pending migrations
npx prisma db seed                        # Run prisma/seed.ts
npx prisma studio                         # DB GUI

# User-creation scripts (see scripts/ for full list)
npm run create-admin
npm run create-branch-manager
npm run create-procurement-manager
npm run test:vendor-workflow              # End-to-end workflow smoke test

# Local Postgres (+ app) via Docker
docker compose up db                      # Just the DB on :5432 (creds default to vms/vms/vms)
docker compose up                         # DB + production app build on :3000
```

There is no separate typecheck script; `next build` performs type checking. For a quick check without building: `npx tsc --noEmit`.

### Package installation (Windows + Docker)

The repo runs on both Windows (local dev) and Linux (Docker), so `package-lock.json` must carry binaries for both platforms.

- **Sync `node_modules` locally on Windows** (e.g. after pulling): `npm install --no-package-lock` — installs/syncs `node_modules` without touching `package-lock.json`.
- **Add or upgrade a dependency**: do it **inside Docker** so both the Windows and Linux entries land in the lockfile:

  ```bash
  docker run --rm -v ${PWD}:/app -w /app node:20-alpine \
    sh -c "apk add --no-cache libc6-compat openssl >/dev/null && npm install <pkg>"
  ```

  Then commit the resulting `package.json` + `package-lock.json`.
- **After updating the lockfile inside Docker**: on Windows, run `npm install --no-package-lock` to repopulate `node_modules` with the right Windows binaries.

## Layout quirks (read before navigating)

- **No `src/` directory.** `app/`, `lib/`, `components/`, `hooks/`, `prisma/`, `scripts/`, `types/` all live at the repo root. The path alias `@/*` resolves to the repo root (see [tsconfig.json](tsconfig.json)), so `@/lib/db` is [lib/db.ts](lib/db.ts). Some docs under `.amazonq/rules/` describe a `src/` layout — ignore that.
- **Middleware lives in [proxy.ts](proxy.ts)**, not `middleware.ts`. It wraps `auth()` from next-auth and gates `/dashboard/*` (auth required) and `/admin/*` (auth + `settings:manage` permission).
- Per-route private components go in `app/<route>/_components/` (underscore prefix excludes them from routing). Per-route server actions live in `app/<route>/actions.ts`; shared read queries in [app/_actions/queries.ts](app/_actions/queries.ts).
- **[instrumentation.ts](instrumentation.ts)** is the Next.js startup hook — it starts the Razorpay reconciliation poller (Node runtime only). New background jobs hook in here.
- `ai/`, `plans/`, `IMPLEMENTATION_SUMMARY.md`, and `.amazonq/` contain planning/spec artifacts, not runtime code. **[docs/](docs/) IS real and worth reading** — notably [docs/error-handling.md](docs/error-handling.md) (the house error-handling contract, summarized below).

## Architecture

### Auth + RBAC pipeline
Two providers in [lib/auth/auth.ts](lib/auth/auth.ts): Credentials (bcrypt) and Azure AD. JWT sessions. The `jwt` callback hydrates `token.permissions` from the DB via `getUserPermissions(userId)` on sign-in; the `session` callback exposes `session.user.permissions` (and `id`, `role`, `roleId`, `provider`) to server components.

Permissions are `module:action` strings (e.g. `vendors:approve`) defined in [lib/auth/permissions.ts](lib/auth/permissions.ts) as the `PERMISSIONS` constant — **never hardcode the string**, always import the constant. Three checking patterns:

- `await requirePermission(PERMISSIONS.X)` at the top of a server component / server action — throws `Unauthorized`/`Forbidden` and writes an audit log entry. Hits the DB.
- `await hasPermission(userId, PERMISSIONS.X)` / `hasAnyPermission` / `hasAllPermissions` — returns boolean, hits the DB.
- `hasPermissionFromSession(session, PERMISSIONS.X)` — synchronous, reads from the JWT-hydrated session. Use this in render paths to avoid extra DB calls.

All four live in [lib/auth/rbac.ts](lib/auth/rbac.ts).

### Workflow engine
Approvals for vendor registration flow through one engine in [lib/workflow/workflow-engine.ts](lib/workflow/workflow-engine.ts), backed by three Prisma models: `WorkflowDefinition` (steps stored as JSON), `ApprovalWorkflow` (instance), and `ApprovalStep` (per-step state). To start an approval: `initiateWorkflow({ entityType, entityId, createdBy })` — it looks up the active definition for that `entityType` and creates the workflow + steps in one go. Steps are role-assigned and progress sequentially via `approveStep` / `rejectStep`. Status transitions: `PENDING → IN_PROGRESS → COMPLETED|REJECTED`.

### PAN entity model
`Vendor` has both `panNumber`/`panHolderName` (legacy, kept for back-compat) **and** a required FK `panEntityId → PanEntity`. Multiple vendors can share one `PanEntity` (related-party grouping). When creating a vendor, always go through [lib/vendor/pan-entity.ts](lib/vendor/pan-entity.ts) `findOrCreatePanEntity()` — do not create vendors with a raw PAN. Entity type is derived from the 4th character of the PAN (P=Individual, C=Company, H=HUF, F=Firm, etc.).

### Prisma client
Single instance via [lib/db.ts](lib/db.ts) with the standard `globalThis` guard for dev hot-reload. Always `import { prisma } from '@/lib/db'` — never instantiate `PrismaClient` directly. Scripts in `scripts/` should `await prisma.$disconnect()` in a `finally` block.

### Layered architecture (newer code)
Vendor/user flows have been refactored into a strict layering — follow it for new domain logic rather than putting DB calls in actions:

**Route handler / Server action → Service → Repository → Prisma.**

- **Repositories** ([lib/repositories/](lib/repositories/)) — thin, typed wrappers around `prisma.<model>` calls. Each exports a plain object (e.g. `userRepository`) with `findById` / `findMany…` / `create` / `update`. Write methods accept an optional `tx?: Prisma.TransactionClient` so a service can run several repos in one `prisma.$transaction`. No business logic here.
- **Services** ([lib/services/](lib/services/)) — business logic + audit logging, marked `import 'server-only'`. They compose repositories, enforce rules, call `logAudit()`, and throw **domain errors** from [lib/services/errors.ts](lib/services/errors.ts) (`NotFoundError` / `ConflictError` / `ValidationError`). Services never touch `FormData`, sessions, or HTTP.
- **DTOs / types** — request/result shapes in [lib/dto/](lib/dto/) and `types/*.types.ts`. Actions pass an `ActorContext` (`{ userId }`) into services rather than the whole session.

Older code still calls `prisma` directly from actions/pages; that's fine to read, but new work should go through services/repositories.

### Error handling contract
Full spec in [docs/error-handling.md](docs/error-handling.md). Essentials:

- **Server actions** return a typed `ActionResult` — `{ success: true, … } | { success: false, error, fieldErrors? }`. Don't redirect on failure; don't `throw` for expected failures.
- Catch only the domain errors (`NotFoundError` / `ConflictError` / `ValidationError`) and turn them into `{ success: false, error: err.message }`. **Re-throw everything else** (after `console.error('[fnName]', err)`) so Next.js `error.tsx` handles it — never forward an unknown `err.message` to the client.
- **Route handlers** map domain errors to status codes (404 / 409 / 400) with `{ error, fieldErrors? }`, wrapped in a top-level try/catch returning 500.
- Validate at the boundary with Zod `safeParse`; use `z.flattenError(error).fieldErrors` (Zod 4), not the deprecated `.flatten()`.
- Clients surface `result.error` in a top-of-page `role="alert"` banner with `scrollIntoView`.

### External integrations
- **Azure Blob Storage** ([lib/integrations/azure/azure-storage.ts](lib/integrations/azure/azure-storage.ts)) for document uploads (under `gst/` and `pan/` prefixes); **Azure Form Recognizer** ([lib/integrations/azure/azure-ocr.ts](lib/integrations/azure/azure-ocr.ts)) for invoice OCR.
- **Kotak Masterall gateway** ([lib/integrations/masterall/kotak-masterall.ts](lib/integrations/masterall/kotak-masterall.ts)) — the single upstream for the internal master-data APIs: employee ([lib/integrations/masterall/employee-api.ts](lib/integrations/masterall/employee-api.ts)), broker ([lib/integrations/masterall/broker-api.ts](lib/integrations/masterall/broker-api.ts)), hierarchy ([lib/integrations/masterall/hierarchy-api.ts](lib/integrations/masterall/hierarchy-api.ts)). `callMasterAll()` AES-128-CBC-encrypts the request body and decrypts the response via [lib/crypto/aes.ts](lib/crypto/aes.ts) (URL-safe base64).
- **MSME (Udyam) verification** ([lib/integrations/msme/msme-api.ts](lib/integrations/msme/msme-api.ts)) — a standalone integration against the **Cygnet** API (token + verify endpoints), not routed through the Masterall gateway. Lives under its own `lib/integrations/msme/` folder.
- **GST verification** ([lib/integrations/gst/gst-verification.ts](lib/integrations/gst/gst-verification.ts)) and **Razorpay bank-account (penny-drop) verification** ([lib/integrations/razorpay/razorpay-verification.ts](lib/integrations/razorpay/razorpay-verification.ts), `NAME_MATCH_THRESHOLD = 80`). Razorpay validations are created, then reconciled asynchronously by a `node-cron` poller ([lib/integrations/razorpay/razorpay-poller.ts](lib/integrations/razorpay/razorpay-poller.ts) → `reconcilePendingValidations` in [lib/integrations/razorpay/razorpay-reconcile.ts](lib/integrations/razorpay/razorpay-reconcile.ts)), gated by `RAZORPAY_POLL_ENABLED=true` and started from `instrumentation.ts`. A webhook path also exists ([lib/integrations/razorpay/razorpay-webhook.ts](lib/integrations/razorpay/razorpay-webhook.ts)).
- **Email (SMTP via nodemailer)** ([lib/integrations/email/email-service.ts](lib/integrations/email/email-service.ts)) for transactional mail. **Workflow approval notifications** ride a dedicated **transactional outbox** (`NotificationOutbox` table): approvers are notified when their step becomes current (step 1 → the assigned user; role-based steps → the role's `groupAliasEmail`, falling back to every active member when unset) and the initiator is notified on completion/rejection. Rows are enqueued by [lib/integrations/email/notification-service.ts](lib/integrations/email/notification-service.ts) **inside the same transaction** as the workflow state change in [lib/workflow/workflow-engine.ts](lib/workflow/workflow-engine.ts), then delivered with exponential backoff + dead-lettering by a `node-cron` poller ([lib/integrations/email/notification-poller.ts](lib/integrations/email/notification-poller.ts) → `dispatchPendingNotifications`), gated by `NOTIFICATION_POLL_ENABLED=true` (optional `NOTIFICATION_POLL_CRON`, `NOTIFICATION_POLL_BATCH_SIZE`) and started from `instrumentation.ts`. Mirrors the vendor outbox pattern but is fully separate from it.
- **Mock fallbacks**: every integration above has a `*-mock.ts` sibling. They auto-engage when `NODE_ENV === 'development'` or the per-API `USE_MOCK_<NAME>_API=true` is set — so the app runs end-to-end with no upstream credentials in dev.

### Risk categorization
Vendor risk tiering is driven by [lib/risk/risk-categorization.ts](lib/risk/risk-categorization.ts) against the question/weight config in [lib/data/risk-categorization.json](lib/data/risk-categorization.json).

### Audit logging
Every privileged action goes through `logAudit()` in [lib/audit.ts](lib/audit.ts) → `AuditLog` table. `requirePermission` already logs check results; for business actions (workflow transitions, vendor mutations, etc.) call `logAudit` explicitly.

## Conventions

- **Server Components by default.** Add `"use client"` only when you need state, effects, browser APIs, or event handlers. Route-level `page.tsx` should usually stay async/server.
- **`React.use(params)` / `await params`**: dynamic-route params are a Promise in Next.js 16 — type as `params: Promise<{ vendorId: string }>` and `await` before use.
- **Validation**: Zod schemas live in [lib/validations/](lib/validations/) and `lib/validations/index.ts`. Validate at the server-action boundary, not just client-side.
- **Styling**: Tailwind v4 + shadcn/ui (style "new-york", neutral base — see [components.json](components.json)). Use `cn()` from [lib/utils/index.ts](lib/utils/index.ts) to merge classes; use `class-variance-authority` for variant components. Icons from `lucide-react`.
- **No README in `docs/`** — it's empty. The repo root `README.md` is the unmodified Next.js template; ignore it.

## Environment

Required in `.env.local`: `DATABASE_URL` (Postgres), `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `AZURE_AD_CLIENT_ID` / `AZURE_AD_CLIENT_SECRET` / `AZURE_AD_TENANT_ID` (for the Azure AD provider).

Feature-gated (only needed when that feature talks to a real upstream — otherwise the mock fallback kicks in):
- Azure Storage / Form Recognizer keys, GST API key.
- `MASTERALL_API_ENDPOINT` / `MASTERALL_API_SUBSCRIPTION_KEY` / `MASTERALL_API_AES_KEY` / `MASTERALL_API_AES_IV` (employee/broker/hierarchy/MSME gateway).
- `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_SOURCE_ACCOUNT_NUMBER`; `RAZORPAY_POLL_ENABLED=true` + optional `RAZORPAY_POLL_CRON` to run the reconciliation poller.
- `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASSWORD` / `SMTP_SECURE` / `SMTP_FROM` for outbound email (mock auto-engages in dev or when `SMTP_HOST` is unset); `NOTIFICATION_POLL_ENABLED=true` + optional `NOTIFICATION_POLL_CRON` / `NOTIFICATION_POLL_BATCH_SIZE` to run the workflow-notification delivery poller.
- Force a mock off in dev with the per-API `USE_MOCK_<NAME>_API=false`.

`docker-compose.yml` provisions a Postgres 16 container (default creds `vms`/`vms`/`vms`) so you don't need a local Postgres install.
