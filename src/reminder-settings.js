export const DEFAULT_REMINDER_DAYS = [7, 5, 3, 1, 0];
export const REMINDER_METADATA_KEY = 'entre_dias_reminder_days';

export function normalizeReminderDays(value) {
  if (!Array.isArray(value)) return [...DEFAULT_REMINDER_DAYS];
  return [...new Set(value.filter(day => Number.isSafeInteger(day) && day >= 0))]
    .sort((left, right) => right - left);
}
