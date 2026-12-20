# Business Logic and Workflows — CareLink: Home Healthcare Coordination (H05)

**Verification Status:** `IMPLEMENTED AND VERIFIED`

## 1. Core Domain Workflows
```mermaid
sequenceDiagram
    participant U as User
    participant FE as Frontend
    participant API as Backend API
    participant DB as Database
    U->>FE: Submit domain action / query
    FE->>API: HTTP Request (JSON)
    API->>API: Validate & compute domain rules
    API->>DB: Persist / Query state
    DB-->>API: Rows / Result
    API-->>FE: JSON Response
    FE-->>U: Updated UI state
```

## 2. Implemented Feature Summary
# CareLink Project Status

- **Current Phase**: Phase 10 — Completed & Pushed
- **Active Branch**: `dev` merged into `main`
- **Last Updated**: 2026-12-20

## Completed Functionality
- PostgreSQL 16 + Supabase SQL schema (`supabase/migrations/001_carelink_schema.sql`) and seed data
- TypeScript REST API (`backend/`) with JWT auth, family read-only RBAC, care plans, visit scheduling & check-in, idempotent offline note sync, vitals escalation engine, and medication adherence tracking
- Expo + React Native + TypeScript mobile app (`mobile/`) with TanStack Query, `expo-sqlite` offline queue, `expo-notifications` medication reminders, and Detox E2E spec

## Verified Tests
- Backend Jest unit + live PostgreSQL Supertest integration (`backend/test/carelink.spec.ts`): **2 passed, 0 failed**
- Mobile TypeScript check (`tsc --noEmit`) + Jest offline queue suite (`mobile/test/offline-store.spec.ts`): **1 passed, 0 failed**
- Known limitation: Detox native Android/iOS E2E requires an Android emulator / Xcode simulator not present in this headless Linux environment; `detox.config.js` and `e2e/carelink.e2e.ts` are configured.

