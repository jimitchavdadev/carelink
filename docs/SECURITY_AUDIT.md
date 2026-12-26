# Security Audit — CareLink

- **Verified Controls:** `bcryptjs` password hashing, JWT Bearer auth, `requireClinician` blocking `FAMILY` on all write routes (including `/medications/:id/take`), `helmet()`, `zod` input validation, `validateUuidParam` regex guard, parameterized `pg` SQL queries, explicit CORS allowlist.
- **Unresolved Risks:** Static fallback `JWT_SECRET` in `middleware.ts` if env unset; no login rate limiting; Caregiver/Coordinator can read all care plans (no per-caregiver assignment filter).
