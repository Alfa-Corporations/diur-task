const FIXED_INTERVALS = {
  DAILY: 1,
  WEEKLY: 7,
  BIWEEKLY: 14,
};

/** Parses supported recurrence rules while leaving unsupported legacy rules inactive. */
function parseRecurrenceRule(rule) {
  if (typeof rule !== "string") return null;
  const normalized = rule.trim().toUpperCase();
  if (FIXED_INTERVALS[normalized]) return { kind: "DAYS", value: FIXED_INTERVALS[normalized] };
  if (normalized === "MONTHLY") return { kind: "MONTHS", value: 1 };
  if (normalized === "QUARTERLY") return { kind: "MONTHS", value: 3 };
  if (normalized === "YEARLY") return { kind: "MONTHS", value: 12 };
  const custom = normalized.match(/^CUSTOM:(\d{1,3})$/);
  if (custom) {
    const days = Number(custom[1]);
    if (days >= 1 && days <= 365) return { kind: "DAYS", value: days };
  }
  return null;
}

/** Calculates the next UTC recurrence without overflowing short months. */
function nextOccurrence(dateValue, rule) {
  const recurrence = parseRecurrenceRule(rule);
  const date = new Date(dateValue);
  if (!recurrence || Number.isNaN(date.getTime())) return null;
  if (recurrence.kind === "DAYS") {
    date.setUTCDate(date.getUTCDate() + recurrence.value);
    return date;
  }
  const day = date.getUTCDate();
  const targetMonth = date.getUTCMonth() + recurrence.value;
  const target = new Date(date);
  target.setUTCDate(1);
  target.setUTCMonth(targetMonth);
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target;
}

module.exports = { parseRecurrenceRule, nextOccurrence };
