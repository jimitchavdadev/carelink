# CareLink — Home Healthcare Coordination & Offline Visit Notes

![Express](https://img.shields.io/badge/Express-TypeScript-000000?style=flat-square&logo=express)
![Expo](https://img.shields.io/badge/Expo-React%20Native%200.88-000020?style=flat-square&logo=expo)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Expo SQLite](https://img.shields.io/badge/Expo%20SQLite-Offline%20Queue-003B57?style=flat-square&logo=sqlite)

**CareLink** coordinates home nursing, post-discharge patient follow-up, caregiver visit check-ins, medication adherence tracking, read-only family portal updates, automatic clinical vitals escalation rules, and offline-resilient **Expo SQLite** visit note synchronization.

---

## Table of Contents

- [Real-World Problem & Value Proposition](#real-world-problem--value-proposition)
- [Key Capabilities](#key-capabilities)
- [Mobile UI Verification Notice](#mobile-ui-verification-notice)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Major Workflows](#major-workflows)
- [Core Modules & Directory Structure](#core-modules--directory-structure)
- [Database & Data Model Overview](#database--data-model-overview)
- [API & Integration Overview](#api--integration-overview)
- [Authentication & Security Approach](#authentication--security-approach)
- [Installation & Local Setup](#installation--local-setup)
- [Environment Configuration](#environment-configuration)
- [Running the Application](#running-the-application)
- [Running Automated Tests](#running-automated-tests)
- [Verification Results](#verification-results)
- [Limitations & Known Issues](#limitations--known-issues)
- [Development Roadmap](#development-roadmap)
- [Documentation Index](#documentation-index)
- [Contributing](#contributing)

---

## Real-World Problem & Value Proposition

Home health nurses frequently visit patients in apartments or rural homes with poor cellular reception, making reliable charting and timely vitals escalation difficult. CareLink solves this with:

- **Offline-First SQLite Note Queue**: Nurses record SpO2, systolic BP, pain score, and clinical notes into `expo-sqlite` when offline and flush them idempotently (`ON CONFLICT (client_note_id)`) upon reconnection.
- **Transactional Vitals Escalation**: Submitting a visit note executes inside a PostgreSQL `BEGIN`/`COMMIT` transaction that evaluates clinical thresholds (`SpO2 < 92`, `systolicBp >= 160`, `painScore >= 8`) and persists escalation alerts atomically.
- **Strict Role Separation**: `FAMILY` accounts have read-only visibility and receive `403` on clinical/medication mutation routes (`POST /api/medications/:id/take`).

---

## Key Capabilities

| Capability | Description | Verification Status |
|---|---|---|
| **Care Plans & Visit Check-In** | View care plans, scheduled home visits, and record caregiver check-ins. | Verified (Supertest API + `tsc`) |
| **Offline Visit Notes & Sync** | Enqueue visit notes offline in SQLite (`offline-store.ts`) and flush idempotently to PostgreSQL. | Verified (Mobile Jest + Supertest) |
| **Automatic Vitals Escalation** | Detect abnormal SpO2, BP, or pain scores and create clinical escalations inside DB transactions. | Verified (Supertest API) |
| **Medication Adherence** | Caregivers/coordinators log taken medications; `FAMILY` role is blocked (`403`) and hidden in UI. | Verified (Supertest RBAC + `tsc`) |

---

## Mobile UI Verification Notice

CareLink's client (`mobile/`) is a native **React Native + Expo (`expo-sqlite`, `expo-notifications`)** application. Because no Android/iOS emulator or physical device is attached in this headless Linux environment (and `react-native-web` is not installed), live native UI screenshots and Detox E2E execution were **not** fabricated or run here. Backend API workflows and the mobile offline SQLite store are verified directly via Jest + Supertest.

---

## Technology Stack

- **Mobile**: React Native 0.88, Expo 58, TypeScript, TanStack Query v5, `expo-sqlite`, `expo-notifications`, `@supabase/supabase-js`
- **Backend**: Node.js, Express, TypeScript, `pg` (`Pool`), `zod`, `jsonwebtoken`, `bcryptjs`, `helmet`
- **Database**: PostgreSQL 16 (`5505`) with Supabase-compatible SQL migrations (`supabase/migrations/`)
- **Testing**: Jest, Supertest, Detox (`mobile/detox.config.js`, requires emulator/simulator)

---

## System Architecture

```mermaid
flowchart LR
    APP["Expo React Native App"] -->|Online REST + JWT| API["Express API (:8105/api)"]
    APP <-->|Offline Queue| SQLITE[("Expo SQLite")]
    API -->|BEGIN/COMMIT + Idempotent Upsert| PG[("PostgreSQL 16 (:5505)")]
```

---

## Major Workflows

1. **Offline Note -> Reconnect Sync -> Clinical Escalation**:
   - Nurse toggles offline mode in `App.tsx`, saves a visit note to `OfflineStorageAdapter` (`offline-store.ts`), and flushes pending notes when online.
   - `POST /api/visits/:id/notes` validates UUIDs and `zod` bounds, inserts idempotently on `client_note_id`, and triggers an escalation row inside the same SQL transaction if vitals breach thresholds.
2. **Medication Logging & Family Portal**:
   - `CAREGIVER`/`COORDINATOR` users record medication doses; `FAMILY` users view progress read-only.

---

## Core Modules & Directory Structure

```text
carelink/
├── backend/
│   └── src/
│       ├── app.ts                   # Express app setup, health check & routes
│       ├── middleware.ts            # JWT auth, RBAC, UUID param & error handlers
│       ├── routes/clinical.ts       # Care plans, check-in, notes TX & medications
│       └── __tests__/api.e2e.test.ts# Supertest live Postgres & RBAC suite
├── mobile/
│   ├── App.tsx                      # Root workspace & offline sync controls
│   └── src/
│       ├── api.ts                   # Typed HTTP client
│       ├── CarePlanCard.tsx         # Modular care plan & role-gated med card
│       ├── offline-store.ts         # Expo SQLite / in-memory queue & flush
│       └── styles.ts                # React Native StyleSheet
├── supabase/migrations/             # PostgreSQL schema migrations
├── docs/                            # Audit, architecture, security & test reports
└── docker-compose.yml               # PostgreSQL 16 (:5505)
```

---

## Database & Data Model Overview

Defined in `supabase/migrations/`:
- `users`, `care_plans`, `home_visits`, `visit_notes` (unique `client_note_id`), `medication_schedules`, `clinical_escalations`

---

## API & Integration Overview

- `GET /api/health` — Database readiness check
- `POST /api/auth/login` — Issues JWT token
- `GET /api/care-plans` — Lists care plans, visits, schedules, and escalations
- `POST /api/visits/:id/check-in` — Records caregiver visit check-in
- `POST /api/visits/:id/notes` — Transactional & idempotent visit note + vitals escalation
- `POST /api/medications/:id/take` — Coordinator/caregiver medication log (`403` for `FAMILY`)

---

## Authentication & Security Approach

- **Implemented Controls**: `bcryptjs` password hashing, JWT authentication, RBAC guards blocking `FAMILY` writes (`403`), `validateUuidParam`, `zod` schema validation, `helmet()`, parameterized `pg` queries, and restricted CORS.
- **Demo Accounts** (Password: `CareLink!2026`):
  - `coordinator@carelink.local` (`COORDINATOR`)
  - `nurse@carelink.local` (`CAREGIVER`)
  - `family@carelink.local` (`FAMILY` — read-only portal)

---

## Installation & Local Setup

```bash
cp .env.example .env
docker compose -f docker-compose.yml -f docker-compose.host.yml up -d postgres

cd backend && npm install && npm run seed && cd ..
cd mobile && npm install && cd ..
```

---

## Environment Configuration

| Variable | Default | Description |
|---|---|---|
| `POSTGRES_PORT` | `5505` | PostgreSQL port |
| `API_PORT` | `8105` | Express API port |
| `DATABASE_URL` | `postgresql://carelink:carelink_dev_secret@127.0.0.1:5505/carelink` | PostgreSQL URL |
| `JWT_SECRET` | Dev fallback in `.env.example` | Set strong secret in production |

---

## Running the Application

```bash
# Terminal 1: Backend API (http://localhost:8105/api)
cd backend && npm run dev

# Terminal 2: Expo Mobile Bundler (requires Android/iOS emulator or Expo Go)
cd mobile && npm start
```

---

## Running Automated Tests

```bash
# Backend typecheck & Supertest suite (requires running Postgres)
cd backend && npm run lint && npm test

# Mobile typecheck & offline store Jest suite
cd ../mobile && npm run lint && npm test
```

---

## Verification Results

- **Backend TypeScript & Supertest (`npm test`)**: `2/2` suites passed against live PostgreSQL (including RBAC `401`/`403`, transactional note escalation, and idempotent offline sync).
- **Mobile TypeScript & Jest (`npm test`)**: `1/1` offline-store suite passed (`tsc --noEmit` clean).
- **Not Executed**: Detox native E2E (`mobile/detox.config.js`) requires an Android/iOS emulator unavailable in headless Linux.
- **Audit Gate**: **D — Demonstration Ready** for backend & offline sync logic (see [FINAL_QUALITY_REPORT.md](docs/FINAL_QUALITY_REPORT.md)).

---

## Limitations & Known Issues

- **Native E2E Pending**: Detox UI automation requires macOS/Android emulator runners.
- **Care Plan Scoping & Pagination**: `/api/care-plans` returns all care plans without pagination or caregiver-specific assignment filtering.
- **No Care Plan Creation UI**: Mobile client consumes existing seeded care plans; coordinator creation UI is not yet built.
- **Auth Hardening**: Uses static dev `JWT_SECRET` fallback and lacks login rate limiting (`express-rate-limit`).

---

## Development Roadmap

1. Run Detox E2E in CI on Android/iOS emulator images and capture native screenshots.
2. Scope `/api/care-plans` by caregiver assignment and add pagination.
3. Add `express-rate-limit` on `/api/auth/login` and enforce `JWT_SECRET` in production.

---

## Documentation Index

- [Initial Audit Report](docs/AUDIT_REPORT.md) · [Feature Verification Matrix](docs/FEATURE_VERIFICATION_MATRIX.md) · [Defect Register](docs/DEFECT_REGISTER.md)
- [Security Audit](docs/SECURITY_AUDIT.md) · [Code Quality Report](docs/CODE_QUALITY_REPORT.md) · [E2E Test Report](docs/E2E_TEST_REPORT.md)
- [Remediation Report](docs/REMEDIATION_REPORT.md) · [Final Quality Report](docs/FINAL_QUALITY_REPORT.md)

---

## Contributing

1. Branch from `dev` (`git checkout -b feat/<topic>`).
2. Keep Express and React Native source files under 200 lines.
3. Run `npm run lint` and `npm test` in both `backend/` and `mobile/` before opening a pull request.

## License

Copyright 2026 Jimit Chavda. Licensed under the [Apache License, Version 2.0](LICENSE). See [NOTICE](NOTICE) and [mobile/LICENSE](mobile/LICENSE) for third-party Expo MIT template notices.
