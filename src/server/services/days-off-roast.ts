const TIME_ZONE = "Europe/Madrid";

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's calendar date (YYYY-MM-DD) in Europe/Madrid. */
export function todayInMadrid(now: Date): string {
  return dayFormat.format(now);
}

const DAY_MS = 86_400_000;
const utcDay = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

/** Whole days between the roast date and today in Madrid; null without a roast date. */
export function daysOffRoast(roastDate: string | null, now: Date): number | null {
  if (!roastDate) return null;
  return Math.round((utcDay(todayInMadrid(now)) - utcDay(roastDate)) / DAY_MS);
}

/** "10 days off roast", or "" when there is no roast date. */
export function daysOffRoastLabel(roastDate: string | null, now: Date): string {
  const days = daysOffRoast(roastDate, now);
  if (days === null) return "";
  return `${days} ${days === 1 ? "day" : "days"} off roast`;
}
