export const DAILY_HOURS = 4;
export const HOURLY_TARGET = 13;
export const DAILY_TARGET = 52;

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

export function emailsToHours(emails) {
  return Math.round(((Number(emails) || 0) / HOURLY_TARGET + Number.EPSILON) * 100) / 100;
}

export function formatHours(value) {
  return `${Number(value || 0).toFixed(2)} h`;
}

export function formatHoursPlain(value) {
  return Number(value || 0).toFixed(2);
}

export function formatMoney(dollarsOrCents, isCents = false) {
  const dollars = isCents ? Number(dollarsOrCents || 0) / 100 : Number(dollarsOrCents || 0);
  return `$${dollars.toFixed(2)}`;
}

export function formatLongDate(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatShortDate(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatDayMonth(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatMonthLabel(monthStr) {
  if (!monthStr) return '—';
  const [y, m] = monthStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, 1));
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatMonthName(monthStr) {
  if (!monthStr) return '—';
  const [y, m] = monthStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, 1));
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    timeZone: 'UTC',
  }).format(dt);
}

export function getTodayLocal(timeZone = 'Asia/Kolkata') {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  return `${year}-${month}-${day}`;
}

export function addDaysStr(dateStr, delta) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function getRecentMonths(currentMonth, count = 12) {
  const [y, m] = currentMonth.split('-').map(Number);
  const months = [];
  for (let i = 0; i < count; i += 1) {
    const dt = new Date(Date.UTC(y, m - 1 - i, 1));
    months.push(
      `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`
    );
  }
  return months;
}

export function getDayOfWeek(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function getGreeting(name) {
  const hour = new Date().getHours();
  const prefix =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = (name || '').split(' ')[0] || name;
  return `${prefix}, ${firstName}`;
}

export function previewDailyMetrics(sentRaw, isOffDay = false) {
  const sent = Math.max(0, Math.trunc(Number(sentRaw) || 0));
  if (isOffDay) {
    return {
      sent,
      isOffDay: true,
      productiveEmails: 0,
      shortfallEmails: 0,
      extraEmails: sent,
      productiveHours: 0,
      wasteHours: 0,
      extraHours: emailsToHours(sent),
    };
  }
  const productiveEmails = Math.min(sent, DAILY_TARGET);
  const shortfallEmails = DAILY_TARGET - productiveEmails;
  const extraEmails = Math.max(sent - DAILY_TARGET, 0);
  return {
    sent,
    isOffDay: false,
    productiveEmails,
    shortfallEmails,
    extraEmails,
    productiveHours: emailsToHours(productiveEmails),
    wasteHours: emailsToHours(shortfallEmails),
    extraHours: emailsToHours(extraEmails),
  };
}
