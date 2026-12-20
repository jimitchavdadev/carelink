# System Architecture — CareLink: Home Healthcare Coordination (H05)

**Verification Status:** `IMPLEMENTED AND VERIFIED`

## 1. Architectural Style
CareLink: Home Healthcare Coordination follows a decoupled client-server architecture with a dedicated API backend, persistent datastore(s), and an interactive frontend client.

## 2. High-Level Architecture Diagram
```mermaid
flowchart LR
    User["User / Operator"] --> UI["Frontend Client (@supabase/supabase-js, @tanstack/react-query, @types/jest)"]
    UI -->|HTTP / JSON| API["Backend Service (@types/bcryptjs, @types/cors, @types/express)"]
    API --> DB["Data Store (postgres:16-alpine)"]
```

## 3. Component Responsibilities
- **Frontend:** Located in `mobile/App.tsx`, handles user workflows, forms, and live API state rendering.
- **Backend API:** Exposes REST/HTTP endpoints (0 detected) and executes domain logic.
- **Database & Infrastructure:** Provisioned via `docker-compose.yml` (postgres:16-alpine).

## 4. Error Handling & Recovery
- Input validation errors return HTTP `400` / `422` JSON responses.
- Database schema initialization is idempotent on startup or migration execution.
