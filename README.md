# Vendor Management System (VMS)

A Vendor Management System for a financial institution. It handles the full vendor lifecycle — onboarding (invitation → registration → multi-level approval), invoice submission and approval — backed by a complete audit trail.

Built on **Next.js 16** (App Router) · **React 19** · **TypeScript** · **Prisma / PostgreSQL** · **NextAuth v5** · **Tailwind v4 + shadcn/ui**.

## Getting Started

### Prerequisites

- Node.js 20+
- PostgreSQL 16 (or use the bundled Docker Compose setup)

### 1. Install dependencies

```bash
npm install
```

> **Windows + Docker note:** the repo runs on both Windows (local dev) and Linux (Docker), so `package-lock.json` must carry binaries for both platforms. See [Package installation](#package-installation) for the rules on syncing `node_modules` and adding/upgrading dependencies.

### 2. Configure environment

Create a `.env.local` file at the repo root. Required:

```bash
DATABASE_URL=postgresql://vms:vms@localhost:5432/vms
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=<generate with: openssl rand -base64 32>

# Azure AD provider
AZURE_AD_CLIENT_ID=...
AZURE_AD_CLIENT_SECRET=...
AZURE_AD_TENANT_ID=...
```

Feature-gated integrations (Azure Storage / Form Recognizer, GST, Kotak Masterall, MSME/Udyam, Razorpay) are optional — each has a mock fallback that auto-engages in development, so the app runs end-to-end without upstream credentials. See [Environment](#environment) below for the full list.

### 3. Start the database

Using Docker (provisions a Postgres 16 container, default creds `vms`/`vms`/`vms`):

```bash
docker compose up db          # just the DB on :5432
# or
docker compose up             # DB + production app build on :3000
```

### 4. Set up the schema and seed data

```bash
npx prisma migrate deploy     # apply migrations
npx prisma db seed            # seed initial data
npm run create-admin          # create an admin user
```

### 5. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Commands

```bash
# Development
npm run dev              # Next.js dev server on :3000
npm run build            # Production build (also runs type checking)
npm run lint             # ESLint
npx tsc --noEmit         # Quick type check without building

# Tests (Vitest)
npm run test             # Watch mode
npm run test:run         # Single run
npm run test:ui          # Vitest UI
npm run test:run -- lib/utils/__tests__/gst.test.ts   # Single test file

# Prisma
npx prisma generate                       # Regenerate client after schema edits
npx prisma migrate dev --name <name>      # Create + apply a migration
npx prisma migrate deploy                 # Apply pending migrations
npx prisma db seed                        # Run prisma/seed.ts
npx prisma studio                         # DB GUI

# User-creation scripts (see scripts/ for the full list)
npm run create-admin
npm run create-branch-manager
npm run create-procurement-manager
npm run test:vendor-workflow              # End-to-end workflow smoke test
```

## Package installation

The repo runs on both Windows (local dev) and Linux (Docker), so `package-lock.json` must carry binaries for both platforms.

- **Sync `node_modules` locally on Windows** (e.g. after pulling): `npm install --no-package-lock` — installs/syncs `node_modules` without touching `package-lock.json`.
- **Add or upgrade a dependency**: do it **inside Docker** so both the Windows and Linux entries land in the lockfile:

  ```bash
  docker run --rm -v ${PWD}:/app -w /app node:20-alpine \
    sh -c "apk add --no-cache libc6-compat openssl >/dev/null && npm install <pkg>"
  ```

  Then commit the resulting `package.json` + `package-lock.json`.
- **After updating the lockfile inside Docker**: on Windows, run `npm install --no-package-lock` to repopulate `node_modules` with the right Windows binaries.

## Architecture

### Project layout

There is **no `src/` directory** — `app/`, `lib/`, `components/`, `hooks/`, `prisma/`, `scripts/`, and `types/` all live at the repo root. The `@/*` path alias resolves to the repo root (so `@/lib/db` is `lib/db.ts`).

- **Middleware lives in [proxy.ts](proxy.ts)** (not `middleware.ts`). It gates `/dashboard/*` (auth required) and `/admin/*` (auth + `settings:manage`).
- Per-route private components live in `app/<route>/_components/`; per-route server actions in `app/<route>/actions.ts`; shared read queries in `app/_actions/queries.ts`.
- [instrumentation.ts](instrumentation.ts) is the Next.js startup hook — it starts background jobs (e.g. the Razorpay reconciliation poller).
- [docs/](docs/) contains real, worth-reading documentation — notably [docs/error-handling.md](docs/error-handling.md).

### Auth + RBAC

Two NextAuth providers ([lib/auth/auth.ts](lib/auth/auth.ts)): Credentials (bcrypt) and Azure AD, using JWT sessions. Permissions are `module:action` strings defined in [lib/auth/permissions.ts](lib/auth/permissions.ts) and checked via helpers in [lib/auth/rbac.ts](lib/auth/rbac.ts) (`requirePermission`, `hasPermission`, `hasPermissionFromSession`).

### Workflow engine

Approvals for vendor registration flow through a single engine ([lib/workflow/workflow-engine.ts](lib/workflow/workflow-engine.ts)), backed by `WorkflowDefinition`, `ApprovalWorkflow`, and `ApprovalStep` models. Steps are role-assigned and progress sequentially: `PENDING → IN_PROGRESS → COMPLETED | REJECTED`.

### Layered architecture

Newer domain code follows strict layering — **Route handler / Server action → Service → Repository → Prisma**:

- **Repositories** ([lib/repositories/](lib/repositories/)) — thin, typed wrappers around Prisma calls. No business logic.
- **Services** ([lib/services/](lib/services/)) — business logic + audit logging; compose repositories, enforce rules, throw domain errors from [lib/services/errors.ts](lib/services/errors.ts).
- **DTOs / types** — request/result shapes in [lib/dto/](lib/dto/) and `types/*.types.ts`.

### Error handling

See [docs/error-handling.md](docs/error-handling.md). Server actions return a typed `ActionResult` (`{ success: true, … } | { success: false, error, fieldErrors? }`); only domain errors are caught and surfaced, everything else is re-thrown for Next.js `error.tsx`. Validate at the boundary with Zod `safeParse`.

### External integrations

Each integration has a `*-mock.ts` sibling that auto-engages in development or when `USE_MOCK_<NAME>_API=true`.

- **Azure Blob Storage** + **Azure Form Recognizer** — document uploads and invoice OCR.
- **Kotak Masterall gateway** — internal master-data APIs (employee, broker, hierarchy), AES-128-CBC encrypted.
- **MSME (Udyam) verification** — Cygnet API.
- **GST verification** and **Razorpay penny-drop bank-account verification** (reconciled asynchronously by a `node-cron` poller).

## Environment

Required in `.env.local`: `DATABASE_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, and `AZURE_AD_CLIENT_ID` / `AZURE_AD_CLIENT_SECRET` / `AZURE_AD_TENANT_ID`.

Feature-gated (only needed when talking to a real upstream — otherwise the mock kicks in):

- Azure Storage / Form Recognizer keys, GST API key.
- `MASTERALL_API_ENDPOINT` / `MASTERALL_API_SUBSCRIPTION_KEY` / `MASTERALL_API_AES_KEY` / `MASTERALL_API_AES_IV`.
- `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_SOURCE_ACCOUNT_NUMBER`; `RAZORPAY_POLL_ENABLED=true` (+ optional `RAZORPAY_POLL_CRON`) to run the reconciliation poller.
- Force a mock off in dev with the per-API `USE_MOCK_<NAME>_API=false`.

## Tech Stack

| Layer       | Technology                          |
| ----------- | ----------------------------------- |
| Framework   | Next.js 16 (App Router), React 19   |
| Language    | TypeScript                          |
| Database    | PostgreSQL + Prisma ORM             |
| Auth        | NextAuth v5 (Credentials + Azure AD)|
| Styling     | Tailwind v4 + shadcn/ui (new-york)  |
| Testing     | Vitest                              |
| Validation  | Zod                                 |
# vms
#   V e n d o r - M a n a g e m e n t - S y s t e m  
 