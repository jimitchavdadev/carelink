# Technical Decisions — CareLink: Home Healthcare Coordination (H05)

**Verification Status:** `IMPLEMENTED AND VERIFIED`

## Recorded Architectural & Implementation Decisions
# CareLink Architectural Decisions
- **Supabase-compatible PostgreSQL + Express API**: `supabase/migrations/001_carelink_schema.sql` defines the canonical PostgreSQL schema while `backend/` provides a lightweight local API on port `8105` so the full stack runs cleanly under Docker Compose without requiring the full multi-container Supabase studio stack locally.
- **Offline SQLite Adapter**: `mobile/src/offline-store.ts` uses `expo-sqlite` on iOS/Android and falls back cleanly to an in-memory adapter on web/Node test runners.

- Local Docker networking uses `docker-compose.host.yml` alongside `docker-compose.yml` on hosts where bridge `veth` creation is restricted.
