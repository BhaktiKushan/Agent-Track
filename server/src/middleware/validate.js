import { AppError } from '../utils/AppError.js';

function formatIssues(issues) {
  return issues.map((issue) => ({
    field: issue.path.join('.') || 'request',
    message: issue.message,
  }));
}

/**
 * Validate req.body, req.query, and req.params with Zod.
 * Express 5 makes req.query read-only, so validated values live on req.validated.
 */
export function validate(schemas = {}) {
  return (req, _res, next) => {
    const validated = {};
    const errors = [];

    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      const result = schemas[part].safeParse(req[part] ?? {});
      if (!result.success) {
        errors.push(...formatIssues(result.error.issues));
      } else {
        validated[part] = result.data;
      }
    }

    if (errors.length > 0) {
      return next(new AppError(400, errors[0].message || 'Validation failed', errors));
    }

    req.validated = validated;
    return next();
  };
}
