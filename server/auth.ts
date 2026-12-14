import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { config, DEMO_USER_ID } from './config';

interface TokenPayload {
  sub: string;
  exp: number;
}

const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function base64UrlEncode(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function signHmac(data: string): string {
  return crypto.createHmac('sha256', config.authSecret).update(data).digest('base64url');
}

export function signAuthToken(userId: string): string {
  const payload: TokenPayload = {
    sub: userId,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const signature = signHmac(encoded);
  return `${encoded}.${signature}`;
}

export function verifyAuthToken(token: string): string | null {
  try {
    const [encoded, signature] = token.split('.');
    if (!encoded || !signature) return null;
    const expected = signHmac(encoded);
    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const payload = JSON.parse(base64UrlDecode(encoded)) as TokenPayload;
    if (!payload.sub || typeof payload.exp !== 'number' || payload.exp < Date.now()) {
      return null;
    }
    return payload.sub;
  } catch {
    return null;
  }
}

export interface RequestWithAuth extends Request {
  authUserId: string;
  isAuthenticated: boolean;
}

export function authContextMiddleware(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  let userId: string | null = null;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) {
      userId = verifyAuthToken(token);
    }
  }

  const typedReq = req as RequestWithAuth;
  if (userId) {
    typedReq.authUserId = userId;
    typedReq.isAuthenticated = true;
  } else {
    typedReq.authUserId = DEMO_USER_ID;
    typedReq.isAuthenticated = false;
  }
  next();
}
