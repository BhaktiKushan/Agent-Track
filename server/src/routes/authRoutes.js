import { Router } from 'express';
import bcrypt from 'bcrypt';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import {
  AUTH_COOKIE_NAME,
  clearAuthCookie,
  getAuthCookieOptions,
  signAuthToken,
} from '../utils/authCookie.js';
import { requireAuth } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../validators/schemas.js';

const router = Router();
const SALT_ROUNDS = 10;

router.post(
  '/register',
  authRateLimiter,
  validate({ body: registerSchema }),
  async (req, res, next) => {
    const { name, email, password } = req.validated.body;

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return next(new AppError(409, 'An account with this email already exists'));
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: 'agent',
      status: 'pending',
      weeklyOffDay: null,
      joinDate: null,
    });

    return res.status(201).json({
      message: 'Registration received. An admin must activate your account before you can sign in.',
      user: user.toPublicJSON(),
    });
  }
);

router.post(
  '/login',
  authRateLimiter,
  validate({ body: loginSchema }),
  async (req, res, next) => {
    const { email, password } = req.validated.body;

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return next(new AppError(401, 'Invalid email or password'));
    }

    const passwordOk = await bcrypt.compare(password, user.passwordHash);
    if (!passwordOk) {
      return next(new AppError(401, 'Invalid email or password'));
    }

    if (user.status === 'pending') {
      return next(
        new AppError(
          403,
          'Your account is pending admin activation. Please ask your admin to activate it.'
        )
      );
    }

    if (user.status === 'inactive') {
      return next(
        new AppError(
          403,
          'Your account has been deactivated. Contact your admin.'
        )
      );
    }

    const token = signAuthToken(user);
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());

    return res.json({
      user: user.toPublicJSON(),
    });
  }
);

router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ message: 'Signed out' });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user.toPublicJSON() });
});

export default router;
