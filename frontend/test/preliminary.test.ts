import test from "node:test";
import assert from "node:assert/strict";
import { nextWeekdayDate, preliminaryExpectedDate } from "../src/ui/preliminary";
import type { Journal } from "../src/ui/static-state";

const journal = (kinds: string[]): Journal => ({
  group: "311а",
  lessonDate: "2026-12-11",
  dayStatus: null,
  events: kinds.map((kind, i) => ({ sequence: i + 1, checkedAt: "2026-12-17T01:10:25.930Z", kind, details: [] })),
});
const journals = (kinds: string[]) => ({ "2026-12-11": journal(kinds) });

test("next weekday jumps seven calendar days", () => {
  assert.equal(nextWeekdayDate("2026-12-11"), "2026-12-18");
  assert.equal(nextWeekdayDate("2026-12-31"), "2027-01-07");
});

test("a preliminary edit on a past sheet points to the next same weekday", () => {
  assert.equal(
    preliminaryExpectedDate("2026-12-17", "2026-12-11", ["2026-12-16", "2026-12-17"], journals(["preliminary"])),
    "2026-12-18",
  );
});

test("once the upcoming date is published the note disappears", () => {
  assert.equal(
    preliminaryExpectedDate("2026-12-17", "2026-12-11", ["2026-12-16", "2026-12-17", "2026-12-18"], journals(["preliminary"])),
    null,
  );
});

test("ordinary updates, today and expired expectations are never preliminary", () => {
  assert.equal(preliminaryExpectedDate("2026-12-17", "2026-12-11", ["2026-12-17"], journals(["updated"])), null);
  assert.equal(preliminaryExpectedDate("2026-12-17", "2026-12-17", ["2026-12-17"], journals(["preliminary"])), null);
  assert.equal(preliminaryExpectedDate("2026-12-30", "2026-12-11", ["2026-12-30"], journals(["preliminary"])), null);
  assert.equal(preliminaryExpectedDate("2026-12-17", "2026-12-11", ["2026-12-17"], undefined), null);
});
