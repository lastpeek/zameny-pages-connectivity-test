/**
 * Live schedule API. It mirrors the published dataset shape and is served by
 * a proxy on Vercel, because the Worker host is blocked by some providers.
 */
export const LIVE_SCHEDULE_ORIGIN = "https://zameny-xlsx-node-smoke.vercel.app";

export function liveScheduleUrl(group: string): string {
  return `${LIVE_SCHEDULE_ORIGIN}/api/schedule?group=${encodeURIComponent(group)}`;
}
