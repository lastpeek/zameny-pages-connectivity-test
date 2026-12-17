import type { Journal } from "./static-state";
import { validDate } from "./view";

/** The next same-weekday calendar date; preliminary entries always point to it. */
export function nextWeekdayDate(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 7);
  return d.toISOString().slice(0, 10);
}

/**
 * A past-dated published day that changed while next week's same weekday is
 * still missing is the college's preliminary schedule. Returns that probable
 * upcoming date, or null for ordinary history.
 */
export function preliminaryExpectedDate(
  today: string | null,
  day: string,
  dates: string[],
  journals: Record<string, Journal> | undefined,
): string | null {
  if (!today || !validDate(today) || !validDate(day) || day >= today) return null;
  const expected = nextWeekdayDate(day);
  if (expected <= today) return null;
  if (dates.includes(expected)) return null;
  const journal = journals?.[day];
  if (!journal?.events?.some((event) => event.kind === "preliminary")) return null;
  return expected;
}
