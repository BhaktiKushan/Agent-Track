import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.IS_TEST,
  handler: (_req, res) => {
    res.status(429).json({
      message: 'Too many authentication attempts. Please try again shortly.',
      errors: [],
    });
  },
});
