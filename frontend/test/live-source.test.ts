import test from "node:test";
import assert from "node:assert/strict";
import { LIVE_SCHEDULE_ORIGIN, liveScheduleUrl } from "../src/ui/live-source";

test("live schedule URL targets the proxy and encodes the group", () => {
  assert.equal(
    liveScheduleUrl("311а"),
    "https://zameny-xlsx-node-smoke.vercel.app/api/schedule?group=311%D0%B0",
  );
  assert.ok(LIVE_SCHEDULE_ORIGIN.startsWith("https://"));
});

test("live schedule URL keeps the second group intact", () => {
  assert.ok(liveScheduleUrl("1621а").endsWith("group=1621%D0%B0"));
});
