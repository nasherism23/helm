/**
 * `today()` returns the device's calendar date as `YYYY-MM-DD`.
 *
 * "Today" for the user is the day their clock shows, not UTC. That
 * matters here because `degrees.assigned_date` gates the whole home
 * screen; a user in Sydney at 9am shouldn't see yesterday's degree
 * because London hasn't ticked over yet.
 */
export const todayIsoDate = (now: Date = new Date()): string => {
  const y = now.getFullYear().toString().padStart(4, '0');
  const m = (now.getMonth() + 1).toString().padStart(2, '0');
  const d = now.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${d}`;
};
