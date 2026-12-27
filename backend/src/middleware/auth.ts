import type { Request, Response, NextFunction } from 'express';
import { prisma } from '../db';
import { serializeUser, verifyToken, type SafeUser } from '../services/auth';
import { AppError } from '../utils/errors';

declare global {
  namespace Express {
    interface Request {
      user?: SafeUser;
    }
  }
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header) return null;
  const parts = header.split(' ');
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') return null;
  return parts[1].trim() || null;
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new AppError('Missing Authorization Bearer token.', 401, 'UNAUTHORIZED');
    }
    const payload = verifyToken(token);
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) {
      throw new AppError('Authenticated user no longer exists.', 401, 'UNAUTHORIZED');
    }
    req.user = serializeUser(user);
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractBearerToken(req);
    if (!token) return next();
    const payload = verifyToken(token);
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (user) {
      req.user = serializeUser(user);
    }
    next();
  } catch {
    next();
  }
}
