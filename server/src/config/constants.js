export const DAILY_HOURS = 4;
export const HOURLY_TARGET = 13;
export const DAILY_TARGET = DAILY_HOURS * HOURLY_TARGET; // 52 emails per scheduled day
export const MONTHLY_SALARY_CENTS = 15000; // $150.00

export const MIN_REPORT_COUNT = 0;
export const MAX_REPORT_COUNT = 1000;

export const USER_ROLES = ['admin', 'agent'];
export const USER_STATUSES = ['pending', 'active', 'inactive'];
export const EXTRA_STATUSES = ['none', 'pending', 'approved', 'rejected'];
export const REPORT_SOURCES = ['agent', 'absent'];
export const MAKEUP_STATUSES = [
  'requested',
  'submitted',
  'approved',
  'rejected',
  'cancelled',
];

export const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export const SHORT_DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
