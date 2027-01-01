import {
  DAILY_HOURS,
  DAILY_TARGET,
  HOURLY_TARGET,
  MONTHLY_SALARY_CENTS,
} from '../config/constants.js';
import { getScheduledDaysInMonth } from './dateService.js';

export function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Convert an integer email count into hours rounded to 2 decimal places for display only.
 * Never sum the outputs of this function — always sum raw email counts first.
 */
export function emailsToHours(emails) {
  return round2((Number(emails) || 0) / HOURLY_TARGET);
}

export function centsToDollars(cents) {
  return (Math.round(cents) / 100).toFixed(2);
}

/**
 * Calculate productivity metrics for one daily report.
 * Only `sent` counts; the other five email fields are informational only.
 */
export function calculateDailyMetrics(sent, isOffDay = false) {
  const sentEmails = Math.max(0, Math.trunc(Number(sent) || 0));

  if (isOffDay) {
    return {
      isOffDay: true,
      productiveEmails: 0,
      shortfallEmails: 0,
      extraEmails: sentEmails,
      extraStatus: sentEmails > 0 ? 'pending' : 'none',
      productiveHours: 0,
      wasteHours: 0,
      extraHours: emailsToHours(sentEmails),
    };
  }

  const productiveEmails = Math.min(sentEmails, DAILY_TARGET);
  const shortfallEmails = DAILY_TARGET - productiveEmails;
  const extraEmails = Math.max(sentEmails - DAILY_TARGET, 0);

  return {
    isOffDay: false,
    productiveEmails,
    shortfallEmails,
    extraEmails,
    extraStatus: extraEmails > 0 ? 'pending' : 'none',
    productiveHours: emailsToHours(productiveEmails),
    wasteHours: emailsToHours(shortfallEmails),
    extraHours: emailsToHours(extraEmails),
  };
}

/**
 * Calculate outstanding balance from raw report shortfalls and approved make-up credits.
 */
export function calculateOutstandingBalance(reports = [], makeups = []) {
  const totalShortfallEmails = reports.reduce(
    (sum, r) => sum + (r.shortfallEmails || 0),
    0
  );
  const totalApprovedMakeupEmails = makeups
    .filter((m) => m.status === 'approved')
    .reduce((sum, m) => sum + (m.creditedEmails || 0), 0);
  const openRequestedEmails = makeups
    .filter((m) => m.status === 'requested' || m.status === 'submitted')
    .reduce((sum, m) => sum + (m.requestedEmails || 0), 0);

  const outstandingEmails = Math.max(
    totalShortfallEmails - totalApprovedMakeupEmails,
    0
  );
  const availableToRequestEmails = Math.max(
    outstandingEmails - openRequestedEmails,
    0
  );

  return {
    totalShortfallEmails,
    totalApprovedMakeupEmails,
    openRequestedEmails,
    outstandingEmails,
    availableToRequestEmails,
    wasteHours: emailsToHours(totalShortfallEmails),
    approvedMakeupHours: emailsToHours(totalApprovedMakeupEmails),
    openRequestedHours: emailsToHours(openRequestedEmails),
    outstandingHours: emailsToHours(outstandingEmails),
    availableToRequestHours: emailsToHours(availableToRequestEmails),
  };
}

/**
 * When an admin approves a make-up submission, credit is capped at
 * min(sent, requested, current outstanding). Anything above is not paid.
 */
export function calculateMakeupCredit({
  sentEmails,
  requestedEmails,
  currentOutstandingEmails,
}) {
  return Math.max(
    0,
    Math.min(
      Math.trunc(Number(sentEmails) || 0),
      Math.trunc(Number(requestedEmails) || 0),
      Math.max(0, Math.trunc(Number(currentOutstandingEmails) || 0))
    )
  );
}

/**
 * Calculate monthly payroll for one agent using raw integer email counts.
 * Rounds cents once, at the very end.
 */
export function calculateMonthlyPayroll({
  month,
  weeklyOffDay,
  reports = [],
  makeups = [],
}) {
  const scheduledDays = getScheduledDaysInMonth(month, weeklyOffDay);
  const scheduledHours = scheduledDays * DAILY_HOURS;
  const monthlyTargetEmails = scheduledDays * DAILY_TARGET;

  const monthReports = reports.filter(
    (r) => typeof r.workDate === 'string' && r.workDate.startsWith(`${month}-`)
  );
  const monthMakeups = makeups.filter(
    (m) => typeof m.workDate === 'string' && m.workDate.startsWith(`${month}-`)
  );

  const regularProductiveEmails = monthReports.reduce(
    (sum, r) => sum + (r.productiveEmails || 0),
    0
  );
  const wasteEmails = monthReports.reduce(
    (sum, r) => sum + (r.shortfallEmails || 0),
    0
  );
  const approvedExtraEmails = monthReports
    .filter((r) => r.extraStatus === 'approved')
    .reduce((sum, r) => sum + (r.extraEmails || 0), 0);
  const pendingExtraEmails = monthReports
    .filter((r) => r.extraStatus === 'pending')
    .reduce((sum, r) => sum + (r.extraEmails || 0), 0);
  const rejectedExtraEmails = monthReports
    .filter((r) => r.extraStatus === 'rejected')
    .reduce((sum, r) => sum + (r.extraEmails || 0), 0);

  const approvedMakeupEmails = monthMakeups
    .filter((m) => m.status === 'approved')
    .reduce((sum, m) => sum + (m.creditedEmails || 0), 0);
  const pendingMakeupEmails = monthMakeups
    .filter((m) => m.status === 'submitted')
    .reduce(
      (sum, m) => sum + Math.min(m.sent || 0, m.requestedEmails || 0),
      0
    );

  const payableEmails =
    regularProductiveEmails + approvedExtraEmails + approvedMakeupEmails;
  const pendingEmails = pendingExtraEmails + pendingMakeupEmails;

  const payCents =
    monthlyTargetEmails > 0
      ? Math.round((MONTHLY_SALARY_CENTS * payableEmails) / monthlyTargetEmails)
      : 0;
  const pendingPayCents =
    monthlyTargetEmails > 0
      ? Math.round((MONTHLY_SALARY_CENTS * pendingEmails) / monthlyTargetEmails)
      : 0;

  const hourlyRateDollars =
    scheduledHours > 0
      ? Number((MONTHLY_SALARY_CENTS / 100 / scheduledHours).toFixed(4))
      : 0;

  return {
    month,
    weeklyOffDay,
    scheduledDays,
    scheduledHours,
    monthlyTargetEmails,
    hourlyRateDollars,
    regularProductiveEmails,
    approvedExtraEmails,
    pendingExtraEmails,
    rejectedExtraEmails,
    wasteEmails,
    approvedMakeupEmails,
    pendingMakeupEmails,
    payableEmails,
    pendingEmails,
    regularProductiveHours: emailsToHours(regularProductiveEmails),
    approvedExtraHours: emailsToHours(approvedExtraEmails),
    pendingExtraHours: emailsToHours(pendingExtraEmails),
    rejectedExtraHours: emailsToHours(rejectedExtraEmails),
    wasteHours: emailsToHours(wasteEmails),
    approvedMakeupHours: emailsToHours(approvedMakeupEmails),
    pendingMakeupHours: emailsToHours(pendingMakeupEmails),
    payableHours: emailsToHours(payableEmails),
    pendingHours: emailsToHours(pendingEmails),
    payCents,
    payDollars: centsToDollars(payCents),
    pendingPayCents,
    pendingPayDollars: centsToDollars(pendingPayCents),
  };
}

export function calculatePayForEmails(payableEmails, monthlyTargetEmails) {
  if (!monthlyTargetEmails || monthlyTargetEmails <= 0) return 0;
  return Math.round(
    (MONTHLY_SALARY_CENTS * payableEmails) / monthlyTargetEmails
  );
}
