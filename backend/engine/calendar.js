// NSE session calendar in IST. Weekends are closed; exchange holidays are not
// modelled yet (add them to HOLIDAYS when a holiday list is sourced).

export const IST_OFFSET_MIN = 330;
export const SESSION_OPEN_MIN = 9 * 60 + 15; // 09:15
export const SESSION_CLOSE_MIN = 15 * 60 + 30; // 15:30
export const SESSION_LENGTH = SESSION_CLOSE_MIN - SESSION_OPEN_MIN; // 375 minutes

export const HOLIDAYS = new Set([]);

const DAY_MS = 86400000;

export function istParts(now = new Date()) {
  const shifted = new Date(now.getTime() + IST_OFFSET_MIN * 60000);
  return {
    date: shifted.toISOString().slice(0, 10),
    dow: shifted.getUTCDay(),
    minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
    seconds: shifted.getUTCSeconds(),
  };
}

export function addDays(date, days) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

export function dayOfWeek(date) {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

export function isTradingDay(date) {
  const dow = dayOfWeek(date);
  return dow !== 0 && dow !== 6 && !HOLIDAYS.has(date);
}

export function previousTradingDay(date) {
  let d = addDays(date, -1);
  while (!isTradingDay(d)) d = addDays(d, -1);
  return d;
}

export function nextTradingDayOnOrAfter(date) {
  let d = date;
  while (!isTradingDay(d)) d = addDays(d, 1);
  return d;
}

export function tradingDaysBetween(from, to) {
  // Number of trading days in (from, to]; negative when to < from.
  if (to === from) return 0;
  const sign = to > from ? 1 : -1;
  let count = 0;
  let d = from;
  while (d !== to) {
    d = addDays(d, sign);
    if (isTradingDay(d)) count += sign;
  }
  return count;
}

export function minuteLabel(minuteOfSession) {
  const total = SESSION_OPEN_MIN + minuteOfSession;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * Resolve which session the data should describe at `now`.
 * - status 'Market Open' during 09:15–15:30 IST on a trading day.
 * - otherwise the most recent completed session is shown in full.
 */
export function sessionClock(now = new Date()) {
  const p = istParts(now);
  if (isTradingDay(p.date) && p.minutes >= SESSION_OPEN_MIN && p.minutes < SESSION_CLOSE_MIN) {
    return { date: p.date, minute: p.minutes - SESSION_OPEN_MIN, status: 'Market Open', live: true };
  }
  if (isTradingDay(p.date) && p.minutes >= SESSION_CLOSE_MIN) {
    return { date: p.date, minute: SESSION_LENGTH, status: 'Market Closed', live: false };
  }
  const status = isTradingDay(p.date) ? 'Pre-Open' : 'Market Closed';
  return { date: previousTradingDay(p.date), minute: SESSION_LENGTH, status, live: false };
}

function lastWeekdayOfMonth(year, month, weekday) {
  const last = new Date(Date.UTC(year, month + 1, 0));
  const diff = (last.getUTCDay() - weekday + 7) % 7;
  last.setUTCDate(last.getUTCDate() - diff);
  return last.toISOString().slice(0, 10);
}

// If an expiry falls on a holiday NSE moves it to the previous trading day.
function adjustForHoliday(date) {
  let d = date;
  while (!isTradingDay(d)) d = addDays(d, -1);
  return d;
}

/** NSE F&O expiries: NIFTY weekly on Tuesday, all others monthly (last Tuesday). */
export function expiriesFor(weekly, fromDate, { weeklyCount = 4, monthlyCount = 3 } = {}) {
  const result = new Set();
  const [y, m] = fromDate.split('-').map(Number);
  for (let i = 0; result.size < monthlyCount && i < 12; i += 1) {
    const month = (m - 1 + i) % 12;
    const year = y + Math.floor((m - 1 + i) / 12);
    const expiry = adjustForHoliday(lastWeekdayOfMonth(year, month, 2));
    if (expiry >= fromDate) result.add(expiry);
  }
  if (weekly) {
    let d = fromDate;
    const weeklies = [];
    while (weeklies.length < weeklyCount) {
      if (dayOfWeek(d) === 2) weeklies.push(adjustForHoliday(d));
      d = addDays(d, 1);
    }
    weeklies.forEach(e => result.add(e));
  }
  return [...result].sort();
}

/** Year fraction until 15:30 IST on the expiry date, from a session date + minute. */
export function yearsToExpiry(expiry, sessionDate, minuteOfSession) {
  const expiryMs = Date.parse(`${expiry}T00:00:00Z`) + (SESSION_CLOSE_MIN - IST_OFFSET_MIN) * 60000;
  const nowMs = Date.parse(`${sessionDate}T00:00:00Z`) + (SESSION_OPEN_MIN + minuteOfSession - IST_OFFSET_MIN) * 60000;
  return Math.max(60000, expiryMs - nowMs) / (365 * DAY_MS);
}

export function sessionTimestamp(sessionDate, minuteOfSession) {
  return new Date(Date.parse(`${sessionDate}T00:00:00Z`) + (SESSION_OPEN_MIN + minuteOfSession - IST_OFFSET_MIN) * 60000).toISOString();
}
