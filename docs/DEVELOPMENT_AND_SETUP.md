# Development and Setup — CareLink: Home Healthcare Coordination (H05)

**Verification Status:** `IMPLEMENTED AND VERIFIED`

## 1. Environment Variables (`.env.example`)
- `POSTGRES_USER`
- `POSTGRES_PASSWORD`
- `POSTGRES_DB`
- `POSTGRES_PORT`
- `API_PORT`
- `DATABASE_URL`
- `JWT_SECRET`
- `EXPO_PUBLIC_API_URL`
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`

## 2. Setup Instructions (from `README.md`)
# CareLink: Home Healthcare Coordination

CareLink coordinates home nursing, post-discharge visits, and patient follow-up with care plans, caregiver scheduling, visit check-in, medication reminders (`expo-notifications`), a read-only family portal, automatic vitals escalation rules, and offline SQLite visit notes (`expo-sqlite`).

## Technology Stack
- **Mobile**: React Native, Expo, TypeScript, TanStack Query, Expo SQLite, Expo Notifications, Supabase JS Client
- **Backend**: Node.js, Express, TypeScript, PostgreSQL 16 (`5505`), Supabase SQL Migrations (`supabase/migrations/`)
- **Testing**: Jest, Supertest, Detox (`mobile/detox.config.js`)

## Quick Start
```bash
cp .env.example .env
docker compose -f docker-compose.yml -f docker-compose.host.yml up -d postgres

cd backend && npm install && npm run seed && npm run dev   # http://localhost:8105/api
cd ../mobile && npm install && npm start
```

## Demo Accounts (Password: `CareLink!2026`)
- `coordinator@carelink.local` (`COORDINATOR`)
- `nurse@carelink.local` (`CAREGIVER`)
- `family@carelink.local` (`FAMILY` — read-only portal)

