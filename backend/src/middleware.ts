import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';

const JWT_SECRET = (() => {
  const s = process.env.JWT_SECRET;
  if (s && s.trim().length > 0) return s;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be set in production');
  }
  return 'carelink_local_jwt_secret_change_in_production_32chars';
})();
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: 'COORDINATOR' | 'CAREGIVER' | 'FAMILY';
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
}

export function getJwtSecret(): string {
  return JWT_SECRET;
}

export function authMiddleware(req: AuthedRequest, res: Response, next: NextFunction): void {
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

export function requireClinician(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (req.user?.role === 'FAMILY') {
    res.status(403).json({ error: 'Family accounts have read-only portal access' });
    return;
  }
  next();
}

export function validateUuidParam(paramName = 'id') {
  return (req: Request, res: Response, next: NextFunction): void => {
    const raw = req.params[paramName];
    const val = Array.isArray(raw) ? raw[0] : raw;
    if (!val || !UUID_RE.test(val)) {
      res.status(400).json({ error: `Invalid UUID parameter: ${paramName}` });
      return;
    }
    next();
  };
}

export function asyncHandler(fn: (req: AuthedRequest, res: Response, next: NextFunction) => Promise<void>) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}
