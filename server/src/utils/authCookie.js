import jwt from 'jsonwebtoken';
import { env, requireEnv } from '../config/env.js';

export const AUTH_COOKIE_NAME = 'agenttrack_token';

export function signAuthToken(user) {
  const secret = requireEnv('JWT_SECRET');
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
    },
    secret,
    { expiresIn: '1d' }
  );
}

export function verifyAuthToken(token) {
  const secret = requireEnv('JWT_SECRET');
  return jwt.verify(token, secret);
}

export function getAuthCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.IS_PROD,
    maxAge: 24 * 60 * 60 * 1000,
    path: '/',
  };
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.IS_PROD,
    path: '/',
  });
}
