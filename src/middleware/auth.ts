import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifyJwt } from '../lib/jwt.ts';

export interface AuthenticatedUser {
  userId: number;
  uid: string;
  email: string;
  username: string;
}

export interface AuthRequest extends Request {
  authUser?: AuthenticatedUser;
}

export async function upsertFirebaseUser(uid: string, email: string, name?: string): Promise<AuthenticatedUser> {
  const username = (name && name.trim()) || email.split('@')[0] || 'researcher';
  try {
    const result = await db
      .insert(users)
      .values({ uid, email, username })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning({
        id: users.id,
        uid: users.uid,
        email: users.email,
        username: users.username,
      });
    const row = result[0];
    return {
      userId: row.id,
      uid: row.uid,
      email: row.email,
      username: row.username,
    };
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing bearer token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token' });
    return;
  }

  // 1. Try custom server-signed JWT first
  const jwtPayload = verifyJwt(token);
  if (jwtPayload) {
    try {
      const rows = await db
        .select({
          id: users.id,
          uid: users.uid,
          email: users.email,
          username: users.username,
        })
        .from(users)
        .where(eq(users.id, jwtPayload.sub))
        .limit(1);

      if (rows.length > 0) {
        req.authUser = {
          userId: rows[0].id,
          uid: rows[0].uid,
          email: rows[0].email,
          username: rows[0].username,
        };
        next();
        return;
      }
    } catch (err) {
      console.error('Error fetching JWT user:', err);
      res.status(500).json({ error: 'Authentication verification failed.' });
      return;
    }
  }

  // 2. Fallback to Firebase ID Token verification
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email ?? `${decoded.uid}@users.local`;
    const authUser = await upsertFirebaseUser(decoded.uid, email, decoded.name);
    req.authUser = authUser;
    next();
  } catch (error) {
    console.error('Token verification failed:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
  }
};
