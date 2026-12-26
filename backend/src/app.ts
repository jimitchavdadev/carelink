import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { pool } from './db';
import { asyncHandler, AuthUser, getJwtSecret } from './middleware';
import { clinicalRouter } from './routes/clinical';

export const app = express();
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN?.split(',') ?? ['http://localhost:8081', 'http://localhost:19006', 'http://localhost:4105'],
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', asyncHandler(async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok', service: 'carelink-api', timestamp: new Date().toISOString() });
}));

app.post('/api/auth/login', asyncHandler(async (req, res) => {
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
  const accessToken = jwt.sign(payload, getJwtSecret(), { expiresIn: '8h' });
  res.json({ accessToken, user: payload });
}));

app.use('/api', clinicalRouter);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});
