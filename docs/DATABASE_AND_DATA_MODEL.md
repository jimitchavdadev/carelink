# Database and Data Model — CareLink: Home Healthcare Coordination (H05)

**Verification Status:** `IMPLEMENTED AND VERIFIED`

## 1. Database Technology
- Infrastructure images: postgres:16-alpine

## 2. Detected Entities / Tables
- `offline_notes`
- `users`
- `care_plans`
- `visits`
- `medication_schedules`
- `visit_notes`
- `escalations`

## 3. Entity Relationship Diagram
```mermaid
erDiagram
    offline_notes {
        int id PK
    }
    users {
        int id PK
    }
    care_plans {
        int id PK
    }
    visits {
        int id PK
    }
    medication_schedules {
        int id PK
    }
    visit_notes {
        int id PK
    }
    escalations {
        int id PK
    }
```

## 4. Migrations & Seed Data
- Schema creation and seed data are executed during service startup or via project migration commands documented in `DEVELOPMENT_AND_SETUP.md`.
