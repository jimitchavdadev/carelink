# Codebase Guide — CareLink: Home Healthcare Coordination (H05)

**Verification Status:** `IMPLEMENTED AND VERIFIED`

## 1. Directory & File Inventory
Total tracked source/config files (excluding `node_modules`, `.next`, `.git`, build caches): **44**

```text
.env
.env.example
.gitignore
CHANGELOG.md
DECISIONS.md
PROJECT_STATUS.md
README.md
TESTING.md
docker-compose.host.yml
docker-compose.yml
backend/jest.config.ts
backend/package-lock.json
backend/package.json
backend/tsconfig.json
backend/src/app.ts
backend/src/db.ts
backend/src/escalation.ts
backend/src/seed.ts
backend/src/server.ts
backend/test/carelink.spec.ts
mobile/.gitignore
mobile/AGENTS.md
mobile/App.tsx
mobile/LICENSE
mobile/app.json
mobile/detox.config.js
mobile/index.ts
mobile/jest.config.ts
mobile/package-lock.json
mobile/package.json
mobile/tsconfig.json
mobile/.claude/settings.json
mobile/assets/android-icon-background.png
mobile/assets/android-icon-foreground.png
mobile/assets/android-icon-monochrome.png
mobile/assets/favicon.png
mobile/assets/icon.png
mobile/assets/splash-icon.png
mobile/e2e/carelink.e2e.ts
mobile/src/api.ts
mobile/src/notifications.ts
mobile/src/offline-store.ts
mobile/test/offline-store.spec.ts
supabase/migrations/001_carelink_schema.sql
```

## 2. Entry Points & Key Files
- **Frontend entry/pages:**
- `mobile/App.tsx`
- **Test suites:**
- `backend/test/carelink.spec.ts`
- `mobile/e2e/carelink.e2e.ts`
- `mobile/test/offline-store.spec.ts`

## 3. Dependency Management
- **Backend packages:** @types/bcryptjs, @types/cors, @types/express, @types/jest, @types/jsonwebtoken, @types/node, @types/pg, @types/supertest, bcryptjs, cors, express, helmet, jest, jsonwebtoken, pg, supertest, ts-jest, ts-node, typescript, zod
- **Frontend packages:** @supabase/supabase-js, @tanstack/react-query, @types/jest, @types/react, expo, expo-notifications, expo-sqlite, expo-status-bar, jest, react, react-native, react-native-safe-area-context, ts-jest, typescript
