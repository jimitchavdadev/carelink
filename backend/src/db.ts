import { Pool } from 'pg';

export const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ?? 'postgresql://carelink:carelink_dev_secret@localhost:5505/carelink',
});
