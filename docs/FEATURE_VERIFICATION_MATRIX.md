# Feature Verification Matrix — CareLink

| Feature | Requirement | UI | Backend | Database | Tests | Verification | Result | Evidence | Remediation |
|---|---|---|---|---|---|---|---|---|---|
| Health & Auth | DB health check, bcrypt login, JWT auth | `App.tsx` | `app.ts` | `users` | `carelink.spec.ts` | `401` unauth, `200` login | Pass | `carelink.spec.ts` | Added `asyncHandler` & error middleware |
| Care Plans & Family Portal | Role-scoped care plans (`FAMILY` read-only) | `CarePlanCard.tsx` | `clinical.ts` | `care_plans`, `visits`, `medication_schedules`, `visit_notes`, `escalations` | `carelink.spec.ts` | `FAMILY` `403` on care-plans & medications | Pass | `carelink.spec.ts` | Blocked `FAMILY` on `/medications/:id/take` & hid UI button |
| Visit Check-In & Notes | Check-in, offline/online note sync, TX completion | `CarePlanCard.tsx` | `clinical.ts` | `visits`, `visit_notes` | `carelink.spec.ts` | Check-in -> note -> `COMPLETED` + `400` bad UUID + `404` missing plan | Pass | `carelink.spec.ts` | Added `validateUuidParam`, FK check, `BEGIN`/`COMMIT` TX |
| Vitals Escalation | SpO2 / BP / Pain threshold alerts (`HIGH`/`CRITICAL`) | `CarePlanCard.tsx` | `escalation.ts` | `escalations` | `carelink.spec.ts` | Unit threshold + live `CRITICAL` escalation | Pass | `carelink.spec.ts` | — |
| Offline SQLite Queue | Enqueue offline notes & flush in order | `App.tsx`, `offline-store.ts` | `clinical.ts` | `visit_notes.client_note_id` | `offline-store.spec.ts` | Jest offline enqueue & flush | Pass | `offline-store.spec.ts` | Added `try/catch` in `App.tsx` |
| Mobile Native UI (Detox) | End-to-end mobile emulator interaction | `App.tsx` | — | — | `carelink.e2e.ts` | Not executed (no Android/iOS emulator in environment) | Not Verified (Env) | — | Documented limitation |
