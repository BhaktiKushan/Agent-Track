import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import {
  AUTH_COOKIE_NAME,
  clearAuthCookie,
  verifyAuthToken,
} from '../utils/authCookie.js';

export async function requireAuth(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) {
    return next(new AppError(401, 'Authentication required'));
  }

  let payload;
  try {
    payload = verifyAuthToken(token);
  } catch {
    clearAuthCookie(res);
    return next(new AppError(401, 'Invalid or expired session'));
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    clearAuthCookie(res);
    return next(new AppError(401, 'Account not found'));
  }

  if (user.status === 'pending') {
    clearAuthCookie(res);
    return next(
      new AppError(403, 'Your account is pending admin activation')
    );
  }

  if (user.status === 'inactive') {
    clearAuthCookie(res);
    return next(new AppError(403, 'Your account has been deactivated'));
  }

  req.user = user;
  return next();
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, 'You do not have permission for this action'));
    }
    return next();
  };
}
