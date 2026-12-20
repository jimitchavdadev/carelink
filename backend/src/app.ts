import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { pool } from './db';
import { evaluateVitalsEscalation } from './escalation';

const JWT_SECRET = process.env.JWT_SECRET ?? 'carelink_local_jwt_secret_change_in_production_32chars';

interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: 'COORDINATOR' | 'CAREGIVER' | 'FAMILY';
}

interface AuthedRequest extends Request {
  user?: AuthUser;
}

function authMiddleware(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing bearer token' });
    return;
  }
  try {
    req.user = jwt.verify(header.slice(7), JWT_SECRET) as AuthUser;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export const app = express();
app.use(helmet());
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

app.get('/api/health', async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok', service: 'carelink-api', timestamp: new Date().toISOString() });
});

app.post('/api/auth/login', async (req, res) => {
  const parsed = z.object({ email: z.string().email(), password: z.string().min(6) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid login payload' });
    return;
  }
  const { rows } = await pool.query('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [parsed.data.email]);
  const user = rows[0];
  if (!user || !(await bcrypt.compare(parsed.data.password, user.password_hash))) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }
  const payload: AuthUser = { id: user.id, email: user.email, fullName: user.full_name, role: user.role };
  const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });
  res.json({ accessToken, user: payload });
});

app.get('/api/care-plans', authMiddleware, async (req: AuthedRequest, res) => {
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
});

app.post('/api/care-plans', authMiddleware, async (req: AuthedRequest, res) => {
  if (req.user?.role === 'FAMILY') {
    res.status(403).json({ error: 'Family accounts have read-only portal access' });
    return;
  }
  const parsed = z
    .object({
      patientName: z.string().min(2),
      dischargeDiagnosis: z.string().min(2),
      homeAddress: z.string().min(3),
      goals: z.string().min(3),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' });
    return;
  }
  const { rows } = await pool.query(
    `INSERT INTO care_plans (patient_name, discharge_diagnosis, home_address, goals)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [parsed.data.patientName, parsed.data.dischargeDiagnosis, parsed.data.homeAddress, parsed.data.goals],
  );
  res.status(201).json(rows[0]);
});

app.post('/api/visits', authMiddleware, async (req: AuthedRequest, res) => {
  if (req.user?.role === 'FAMILY') {
    res.status(403).json({ error: 'Family accounts cannot schedule caregiver shifts' });
    return;
  }
  const parsed = z
    .object({
      carePlanId: z.string().uuid(),
      caregiverName: z.string().min(2),
      scheduledAt: z.string().min(4),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid visit schedule payload' });
    return;
  }
  const { rows } = await pool.query(
    `INSERT INTO visits (care_plan_id, caregiver_name, scheduled_at) VALUES ($1, $2, $3) RETURNING *`,
    [parsed.data.carePlanId, parsed.data.caregiverName, parsed.data.scheduledAt],
  );
  res.status(201).json(rows[0]);
});

app.post('/api/visits/:id/check-in', authMiddleware, async (req: AuthedRequest, res) => {
  if (req.user?.role === 'FAMILY') {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }
  const { rows } = await pool.query(
    `UPDATE visits SET status = 'CHECKED_IN', checked_in_at = NOW() WHERE id = $1 RETURNING *`,
    [req.params.id],
  );
  if (!rows[0]) {
    res.status(404).json({ error: 'Visit not found' });
    return;
  }
  res.json(rows[0]);
});

app.post('/api/visits/:id/notes', authMiddleware, async (req: AuthedRequest, res) => {
  if (req.user?.role === 'FAMILY') {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }
  const parsed = z
    .object({
      clientNoteId: z.string().optional(),
      spo2: z.number().int().min(50).max(100),
      systolicBp: z.number().int().min(60).max(260),
      painScore: z.number().int().min(0).max(10),
      clinicalNote: z.string().min(2),
      syncedFromOffline: z.boolean().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid visit note' });
    return;
  }

  const visitRes = await pool.query(
    `SELECT v.*, cp.spo2_min_threshold, cp.systolic_max_threshold, cp.pain_max_threshold
     FROM visits v JOIN care_plans cp ON cp.id = v.care_plan_id WHERE v.id = $1`,
    [req.params.id],
  );
  const visit = visitRes.rows[0];
  if (!visit) {
    res.status(404).json({ error: 'Visit not found' });
    return;
  }

  const noteRes = await pool.query(
    `INSERT INTO visit_notes (visit_id, client_note_id, spo2, systolic_bp, pain_score, clinical_note, authored_by, synced_from_offline)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (client_note_id) DO UPDATE SET clinical_note = EXCLUDED.clinical_note
     RETURNING *`,
    [
      visit.id,
      parsed.data.clientNoteId ?? null,
      parsed.data.spo2,
      parsed.data.systolicBp,
      parsed.data.painScore,
      parsed.data.clinicalNote,
      req.user!.email,
      Boolean(parsed.data.syncedFromOffline),
    ],
  );

  await pool.query(`UPDATE visits SET status = 'COMPLETED', completed_at = NOW() WHERE id = $1`, [visit.id]);

  const evalResult = evaluateVitalsEscalation(
    { spo2: parsed.data.spo2, systolicBp: parsed.data.systolicBp, painScore: parsed.data.painScore },
    {
      spo2Min: visit.spo2_min_threshold,
      systolicMax: visit.systolic_max_threshold,
      painMax: visit.pain_max_threshold,
    },
  );

  let escalation = null;
  if (evalResult.triggered && evalResult.severity) {
    const escRes = await pool.query(
      `INSERT INTO escalations (care_plan_id, visit_id, severity, rule_triggered)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [visit.care_plan_id, visit.id, evalResult.severity, evalResult.rules.join('; ')],
    );
    escalation = escRes.rows[0];
  }

  res.status(201).json({ note: noteRes.rows[0], escalation });
});

app.post('/api/medications/:id/take', authMiddleware, async (req, res) => {
  const { rows } = await pool.query(
    `UPDATE medication_schedules SET last_taken_at = NOW(), adherence_count = adherence_count + 1 WHERE id = $1 RETURNING *`,
    [req.params.id],
  );
  if (!rows[0]) {
    res.status(404).json({ error: 'Medication schedule not found' });
    return;
  }
  res.json(rows[0]);
});

app.patch('/api/escalations/:id/resolve', authMiddleware, async (req: AuthedRequest, res) => {
  if (req.user?.role === 'FAMILY') {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }
  const { rows } = await pool.query(
    `UPDATE escalations SET status = 'RESOLVED' WHERE id = $1 RETURNING *`,
    [req.params.id],
  );
  if (!rows[0]) {
    res.status(404).json({ error: 'Escalation not found' });
    return;
  }
  res.json(rows[0]);
});
