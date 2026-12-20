import bcrypt from 'bcryptjs';
import { pool } from './db';

export async function seedDatabase(): Promise<void> {
  const { rows: existing } = await pool.query('SELECT COUNT(*)::int AS cnt FROM users');
  if (existing[0].cnt > 0) {
    console.log('CareLink seed skipped: records already exist.');
    return;
  }

  const hash = await bcrypt.hash('CareLink!2026', 10);
  const coord = await pool.query(
    `INSERT INTO users (email, password_hash, full_name, role) VALUES ($1, $2, $3, $4) RETURNING id`,
    ['coordinator@carelink.local', hash, 'Maya Lin (Care Coordinator)', 'COORDINATOR'],
  );
  const nurse = await pool.query(
    `INSERT INTO users (email, password_hash, full_name, role) VALUES ($1, $2, $3, $4) RETURNING id`,
    ['nurse@carelink.local', hash, 'Samir Patel, RN', 'CAREGIVER'],
  );
  const family = await pool.query(
    `INSERT INTO users (email, password_hash, full_name, role) VALUES ($1, $2, $3, $4) RETURNING id`,
    ['family@carelink.local', hash, 'Rohan Verma (Family)', 'FAMILY'],
  );

  const plan = await pool.query(
    `INSERT INTO care_plans (patient_name, discharge_diagnosis, home_address, goals, spo2_min_threshold, systolic_max_threshold, pain_max_threshold, family_user_id)
     VALUES ($1, $2, $3, $4, 92, 160, 7, $5) RETURNING id`,
    [
      'Asha Verma',
      'Post-CABG Cardiac Recovery',
      '42 Cedar Lane, Apt 3B',
      'Daily vitals check, incision inspection, medication adherence >95%',
      family.rows[0].id,
    ],
  );
  const planId = plan.rows[0].id;

  await pool.query(
    `INSERT INTO visits (care_plan_id, caregiver_id, caregiver_name, scheduled_at, status)
     VALUES ($1, $2, $3, NOW() + INTERVAL '2 hours', 'SCHEDULED'),
            ($1, $2, $3, NOW() - INTERVAL '1 day', 'COMPLETED')`,
    [planId, nurse.rows[0].id, 'Samir Patel, RN'],
  );

  await pool.query(
    `INSERT INTO medication_schedules (care_plan_id, medication_name, dosage, schedule_time, adherence_count)
     VALUES ($1, 'Metoprolol Succinate', '25mg PO', '08:00 AM', 4),
            ($1, 'Aspirin', '81mg PO', '09:00 AM', 4),
            ($1, 'Atorvastatin', '40mg PO', '09:00 PM', 3)`,
    [planId],
  );

  void coord;
  console.log('CareLink seed complete.');
}

if (require.main === module) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
