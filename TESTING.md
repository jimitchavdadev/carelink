# CareLink Testing

- **Backend (`backend/test/carelink.spec.ts`)**: Unit tests for vitals escalation thresholds + live PostgreSQL integration tests for JWT auth, family read-only RBAC, visit check-in, offline note sync idempotency, automatic `CRITICAL` escalation creation, and medication adherence.
- **Mobile (`mobile/test/offline-store.spec.ts`)**: Unit tests for the offline SQLite visit-note queue and FIFO flush.
- **Detox (`mobile/e2e/carelink.e2e.ts`)**: E2E spec for mobile caregiver sign-in and care plan rendering.
