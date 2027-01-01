const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_REGEX = /^\d{4}-\d{2}$/;

function parseDateParts(dateStr) {
  if (!DATE_REGEX.test(dateStr)) {
    throw new Error(`Invalid date string: ${dateStr}`);
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  return { year, month, day };
}

function formatUtcDate(date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidDateString(dateStr) {
  if (typeof dateStr !== 'string' || !DATE_REGEX.test(dateStr)) {
    return false;
  }
  const { year, month, day } = parseDateParts(dateStr);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

export function isValidMonthString(monthStr) {
  if (typeof monthStr !== 'string' || !MONTH_REGEX.test(monthStr)) {
    return false;
  }
  const [year, month] = monthStr.split('-').map(Number);
  return year >= 2000 && year <= 2100 && month >= 1 && month <= 12;
}

export function getToday(timeZone = 'Asia/Kolkata', now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  return `${year}-${month}-${day}`;
}

export function addDays(dateStr, deltaDays) {
  const { year, month, day } = parseDateParts(dateStr);
  const utc = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return formatUtcDate(utc);
}

export function getYesterday(timeZone = 'Asia/Kolkata', now = new Date()) {
  return addDays(getToday(timeZone, now), -1);
}

export function getCurrentMonth(timeZone = 'Asia/Kolkata', now = new Date()) {
  return getToday(timeZone, now).slice(0, 7);
}

export function getDayOfWeek(dateStr) {
  const { year, month, day } = parseDateParts(dateStr);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function isWeeklyOffDay(dateStr, weeklyOffDay) {
  return getDayOfWeek(dateStr) === weeklyOffDay;
}

export function isWithinSubmissionWindow(workDate, timeZone = 'Asia/Kolkata', now = new Date()) {
  const today = getToday(timeZone, now);
  const yesterday = addDays(today, -1);
  return workDate === today || workDate === yesterday;
}

export function isSubmissionWindowClosed(workDate, timeZone = 'Asia/Kolkata', now = new Date()) {
  const yesterday = getYesterday(timeZone, now);
  return workDate < yesterday;
}

export function getDatesInMonth(monthStr) {
  if (!isValidMonthString(monthStr)) {
    throw new Error(`Invalid month string: ${monthStr}`);
  }
  const [year, month] = monthStr.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const dates = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    dates.push(
      `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    );
  }
  return dates;
}

export function getDatesInRange(startDate, endDate) {
  if (!isValidDateString(startDate) || !isValidDateString(endDate)) {
    throw new Error('Invalid date range');
  }
  if (startDate > endDate) {
    return [];
  }
  const dates = [];
  let cursor = startDate;
  while (cursor <= endDate) {
    dates.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return dates;
}

export function getScheduledDaysInMonth(monthStr, weeklyOffDay) {
  return getDatesInMonth(monthStr).filter(
    (dateStr) => !isWeeklyOffDay(dateStr, weeklyOffDay)
  ).length;
}

export function getMonthRange(monthStr) {
  const dates = getDatesInMonth(monthStr);
  return { startDate: dates[0], endDate: dates[dates.length - 1] };
}
