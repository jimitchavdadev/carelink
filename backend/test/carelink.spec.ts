import request from 'supertest';
import { app } from '../src/app';
import { pool } from '../src/db';
import { evaluateVitalsEscalation } from '../src/escalation';
import { seedDatabase } from '../src/seed';

describe('CareLink Escalation Unit & Live API Integration', () => {
  beforeAll(async () => {
    await seedDatabase();
  });

  afterAll(async () => {
    await pool.end();
  });

  it('evaluates vitals escalation thresholds accurately', () => {
    const normal = evaluateVitalsEscalation(
      { spo2: 97, systolicBp: 122, painScore: 2 },
      { spo2Min: 92, systolicMax: 160, painMax: 7 },
    );
    expect(normal.triggered).toBe(false);

    const critical = evaluateVitalsEscalation(
      { spo2: 86, systolicBp: 185, painScore: 8 },
      { spo2Min: 92, systolicMax: 160, painMax: 7 },
    );
    expect(critical.triggered).toBe(true);
    expect(critical.severity).toBe('CRITICAL');
    expect(critical.rules).toHaveLength(3);
  });

  it('enforces family read-only RBAC and executes check-in -> offline note sync -> escalation', async () => {
    await request(app).get('/api/care-plans').expect(401);

    const familyLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'family@carelink.local', password: 'CareLink!2026' })
      .expect(200);
    const familyToken = familyLogin.body.accessToken;

    await request(app)
      .post('/api/care-plans')
      .set('Authorization', `Bearer ${familyToken}`)
      .send({ patientName: 'Test', dischargeDiagnosis: 'Test', homeAddress: 'Test', goals: 'Test' })
      .expect(403);

    const nurseLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nurse@carelink.local', password: 'CareLink!2026' })
      .expect(200);
    const nurseToken = nurseLogin.body.accessToken;

    const plansRes = await request(app)
      .get('/api/care-plans')
      .set('Authorization', `Bearer ${nurseToken}`)
      .expect(200);
    const plan = plansRes.body[0];
    expect(plan).toBeDefined();

    const visitRes = await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${nurseToken}`)
      .send({
        carePlanId: plan.id,
        caregiverName: 'Samir Patel, RN',
        scheduledAt: new Date().toISOString(),
      })
      .expect(201);

    await request(app)
      .post(`/api/visits/${visitRes.body.id}/check-in`)
      .set('Authorization', `Bearer ${nurseToken}`)
      .expect(200);

    const clientNoteId = `offline-${Date.now()}`;
    const noteRes = await request(app)
      .post(`/api/visits/${visitRes.body.id}/notes`)
      .set('Authorization', `Bearer ${nurseToken}`)
      .send({
        clientNoteId,
        spo2: 88,
        systolicBp: 172,
        painScore: 6,
        clinicalNote: 'Offline synced note: mild dyspnea, oxygen increased.',
        syncedFromOffline: true,
      })
      .expect(201);

    expect(noteRes.body.note.synced_from_offline).toBe(true);
    expect(noteRes.body.escalation).toBeTruthy();
    expect(noteRes.body.escalation.severity).toBe('CRITICAL');

    // Medication adherence
    const medId = plan.medications[0].id;
    const medRes = await request(app)
      .post(`/api/medications/${medId}/take`)
      .set('Authorization', `Bearer ${nurseToken}`)
      .expect(200);
    expect(medRes.body.adherence_count).toBeGreaterThan(plan.medications[0].adherence_count);

    // Family read-only RBAC also blocks medication mutation + invalid UUID returns 400 + missing carePlan returns 404
    await request(app)
      .post(`/api/medications/${medId}/take`)
      .set('Authorization', `Bearer ${familyToken}`)
      .expect(403);

    await request(app)
      .post('/api/visits/not-a-uuid/check-in')
      .set('Authorization', `Bearer ${nurseToken}`)
      .expect(400);

    await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${nurseToken}`)
      .send({
        carePlanId: '00000000-0000-4000-8000-000000000000',
        caregiverName: 'Samir Patel, RN',
        scheduledAt: new Date().toISOString(),
      })
      .expect(404);
  });
});
