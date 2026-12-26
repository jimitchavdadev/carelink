# Remediation Report — CareLink

1. Fixed `FAMILY` RBAC gap on `POST /api/medications/:id/take` and hid `Taken` button for `FAMILY` in `CarePlanCard.tsx`.
2. Added `validateUuidParam`, `asyncHandler`, global Express error handler, `carePlanId` existence check (`404`), and `BEGIN`/`COMMIT` transaction in `POST /api/visits/:id/notes`.
3. Modularized backend (`middleware.ts`, `routes/clinical.ts`) and mobile (`CarePlanCard.tsx`, `styles.ts`) to <=171 lines, and added `try/catch` error banners in `App.tsx`.
4. Added regression assertions to `carelink.spec.ts`.
