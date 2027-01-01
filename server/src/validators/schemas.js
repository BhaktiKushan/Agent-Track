import { z } from 'zod';
import {
  EXTRA_STATUSES,
  MAKEUP_STATUSES,
  MAX_REPORT_COUNT,
  MIN_REPORT_COUNT,
} from '../config/constants.js';
import { isValidDateString, isValidMonthString } from '../services/dateService.js';

const objectIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid ID format');

const dateSchema = z
  .string()
  .refine(isValidDateString, 'Date must be a valid YYYY-MM-DD date');

const monthSchema = z
  .string()
  .refine(isValidMonthString, 'Month must be a valid YYYY-MM value');

const countSchema = z.coerce
  .number({ error: 'Must be a number' })
  .int('Email count must be a whole number')
  .min(MIN_REPORT_COUNT, `Must be at least ${MIN_REPORT_COUNT}`)
  .max(MAX_REPORT_COUNT, `Must be at most ${MAX_REPORT_COUNT}`);

export const sixCountsSchema = {
  closedNotSent: countSchema,
  drafted: countSchema,
  approved: countSchema,
  sent: countSchema,
  approvedNotSent: countSchema,
  notApproved: countSchema,
};

export const idParamsSchema = z.object({
  id: objectIdSchema,
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
  password: z.string().min(1, 'Password is required'),
});

export const createAgentSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128),
  weeklyOffDay: z.coerce.number().int().min(0).max(6),
  joinDate: dateSchema,
  status: z.enum(['active', 'inactive']).optional().default('active'),
});

export const updateAgentSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    status: z.enum(['pending', 'active', 'inactive']).optional(),
    weeklyOffDay: z.coerce.number().int().min(0).max(6).nullable().optional(),
    joinDate: dateSchema.nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

export const createReportSchema = z.object({
  workDate: dateSchema,
  ...sixCountsSchema,
});

export const updateReportSchema = z.object({
  ...sixCountsSchema,
  reason: z.string().trim().min(3).max(500).optional(),
});

export const listReportsQuerySchema = z.object({
  date: dateSchema.optional(),
  from: dateSchema.optional(),
  to: dateSchema.optional(),
  agentId: objectIdSchema.optional(),
  extraStatus: z.enum(EXTRA_STATUSES).optional(),
  month: monthSchema.optional(),
});

export const missingReportsQuerySchema = z.object({
  date: dateSchema.optional(),
  from: dateSchema.optional(),
  to: dateSchema.optional(),
  agentId: objectIdSchema.optional(),
});

export const markAbsentSchema = z.object({
  agentId: objectIdSchema,
  workDate: dateSchema,
  reason: z.string().trim().max(500).optional(),
});

export const extraReviewSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  note: z.string().trim().max(500).optional().default(''),
});

export const createMakeupSchema = z.object({
  agentId: objectIdSchema,
  requestedEmails: z.coerce
    .number({ error: 'Must be a number' })
    .int('Requested emails must be a whole number')
    .min(1, 'Must request at least 1 email')
    .max(MAX_REPORT_COUNT),
  dueDate: dateSchema,
  note: z.string().trim().max(500).optional().default(''),
});

export const listMakeupsQuerySchema = z.object({
  status: z.enum(MAKEUP_STATUSES).optional(),
  agentId: objectIdSchema.optional(),
});

export const submitMakeupSchema = z.object({
  workDate: dateSchema,
  ...sixCountsSchema,
});

export const reviewMakeupSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  note: z.string().trim().max(500).optional().default(''),
});

export const payrollQuerySchema = z.object({
  month: monthSchema.optional(),
  format: z.enum(['json', 'csv']).optional(),
});

export const performanceQuerySchema = z.object({
  from: dateSchema.optional(),
  to: dateSchema.optional(),
  agentId: objectIdSchema.optional(),
});
