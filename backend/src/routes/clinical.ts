import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db';
import { evaluateVitalsEscalation } from '../escalation';
import { asyncHandler, authMiddleware, AuthedRequest, requireClinician, validateUuidParam } from '../middleware';

export const clinicalRouter = Router();

clinicalRouter.get('/care-plans', authMiddleware, asyncHandler(async (req: AuthedRequest, res) => {
  const isFamily = req.user?.role === 'FAMILY';
  const plansRes = isFamily
    ? await pool.query('SELECT * FROM care_plans WHERE family_user_id = $1 ORDER BY created_at DESC', [req.user!.id])
    : await pool.query('SELECT * FROM care_plans ORDER BY created_at DESC');

  const [visitsRes, medsRes, notesRes, escRes] = await Promise.all([
    pool.query('SELECT * FROM visits ORDER BY scheduled_at ASC'),
    pool.query('SELECT * FROM medication_schedules ORDER BY schedule_time ASC'),
    pool.query('SELECT * FROM visit_notes ORDER BY created_at DESC'),
    pool.query('SELECT * FROM escalations ORDER BY created_at DESC'),
  ]);

  const enriched = plansRes.rows.map((p) => {
    const visits = visitsRes.rows.filter((v) => v.care_plan_id === p.id);
    const visitIds = new Set(visits.map((v) => v.id));
    return {
      ...p,
      visits,
      medications: medsRes.rows.filter((m) => m.care_plan_id === p.id),
      notes: notesRes.rows.filter((n) => visitIds.has(n.visit_id)),
      escalations: escRes.rows.filter((e) => e.care_plan_id === p.id),
    };
  });
  res.json(enriched);
}));

clinicalRouter.post('/care-plans', authMiddleware, requireClinician, asyncHandler(async (req, res) => {
  const parsed = z.object({
    patientName: z.string().min(2).max(120),
    dischargeDiagnosis: z.string().min(2).max(255),
    homeAddress: z.string().min(3).max(255),
    goals: z.string().min(3).max(500),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' });
    return;
  }
  const { rows } = await pool.query(
    `INSERT INTO care_plans (patient_name, discharge_diagnosis, home_address, goals) VALUES ($1,$2,$3,$4) RETURNING *`,
    [parsed.data.patientName.trim(), parsed.data.dischargeDiagnosis.trim(), parsed.data.homeAddress.trim(), parsed.data.goals.trim()],
  );
  res.status(201).json(rows[0]);
}));

clinicalRouter.post('/visits', authMiddleware, requireClinician, asyncHandler(async (req, res) => {
  const parsed = z.object({
    carePlanId: z.string().uuid(),
    caregiverName: z.string().min(2).max(120),
    scheduledAt: z.string().datetime({ offset: true }).or(z.string().min(4)),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid visit schedule payload' });
    return;
  }
  const cp = await pool.query('SELECT id FROM care_plans WHERE id = $1', [parsed.data.carePlanId]);
  if (!cp.rows[0]) {
    res.status(404).json({ error: 'Care plan not found' });
    return;
  }
  const { rows } = await pool.query(
    `INSERT INTO visits (care_plan_id, caregiver_name, scheduled_at) VALUES ($1,$2,$3) RETURNING *`,
    [parsed.data.carePlanId, parsed.data.caregiverName.trim(), parsed.data.scheduledAt],
  );
  res.status(201).json(rows[0]);
}));

clinicalRouter.post('/visits/:id/check-in', authMiddleware, requireClinician, validateUuidParam('id'), asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `UPDATE visits SET status = 'CHECKED_IN', checked_in_at = NOW() WHERE id = $1 RETURNING *`,
    [req.params.id],
  );
  if (!rows[0]) {
    res.status(404).json({ error: 'Visit not found' });
    return;
  }
  res.json(rows[0]);
}));

clinicalRouter.post('/visits/:id/notes', authMiddleware, requireClinician, validateUuidParam('id'), asyncHandler(async (req: AuthedRequest, res) => {
  const parsed = z.object({
    clientNoteId: z.string().min(1).max(128).optional(),
    spo2: z.number().int().min(50).max(100),
    systolicBp: z.number().int().min(60).max(260),
    painScore: z.number().int().min(0).max(10),
    clinicalNote: z.string().min(2).max(2000),
    syncedFromOffline: z.boolean().optional(),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid visit note' });
    return;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const visitRes = await client.query(
      `SELECT v.*, cp.spo2_min_threshold, cp.systolic_max_threshold, cp.pain_max_threshold
       FROM visits v JOIN care_plans cp ON cp.id = v.care_plan_id WHERE v.id = $1`,
      [req.params.id],
    );
    const visit = visitRes.rows[0];
    if (!visit) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Visit not found' });
      return;
    }

    const noteRes = await client.query(
      `INSERT INTO visit_notes (visit_id, client_note_id, spo2, systolic_bp, pain_score, clinical_note, authored_by, synced_from_offline)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (client_note_id) DO UPDATE SET clinical_note = EXCLUDED.clinical_note
       RETURNING *`,
      [visit.id, parsed.data.clientNoteId ?? null, parsed.data.spo2, parsed.data.systolicBp, parsed.data.painScore,
        parsed.data.clinicalNote.trim(), req.user!.email, Boolean(parsed.data.syncedFromOffline)],
    );
    await client.query(`UPDATE visits SET status = 'COMPLETED', completed_at = NOW() WHERE id = $1`, [visit.id]);

    const evalResult = evaluateVitalsEscalation(
      { spo2: parsed.data.spo2, systolicBp: parsed.data.systolicBp, painScore: parsed.data.painScore },
      { spo2Min: visit.spo2_min_threshold, systolicMax: visit.systolic_max_threshold, painMax: visit.pain_max_threshold },
    );

    let escalation = null;
    if (evalResult.triggered && evalResult.severity) {
      const escRes = await client.query(
        `INSERT INTO escalations (care_plan_id, visit_id, severity, rule_triggered) VALUES ($1,$2,$3,$4) RETURNING *`,
        [visit.care_plan_id, visit.id, evalResult.severity, evalResult.rules.join('; ')],
      );
      escalation = escRes.rows[0];
    }
    await client.query('COMMIT');
    res.status(201).json({ note: noteRes.rows[0], escalation });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}));

clinicalRouter.post('/medications/:id/take', authMiddleware, requireClinician, validateUuidParam('id'), asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `UPDATE medication_schedules SET last_taken_at = NOW(), adherence_count = adherence_count + 1 WHERE id = $1 RETURNING *`,
    [req.params.id],
  );
  if (!rows[0]) {
    res.status(404).json({ error: 'Medication schedule not found' });
    return;
  }
  res.json(rows[0]);
}));

clinicalRouter.patch('/escalations/:id/resolve', authMiddleware, requireClinician, validateUuidParam('id'), asyncHandler(async (req, res) => {
  const { rows } = await pool.query(`UPDATE escalations SET status = 'RESOLVED' WHERE id = $1 RETURNING *`, [req.params.id]);
  if (!rows[0]) {
    res.status(404).json({ error: 'Escalation not found' });
    return;
  }
  res.json(rows[0]);
}));
