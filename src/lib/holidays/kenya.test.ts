import assert from "node:assert/strict";
import { test } from "node:test";
import { easterSunday, kenyaHolidays } from "./kenya.ts";

test("Easter Sunday dates", () => {
  assert.equal(easterSunday(2024), "2024-03-31");
  assert.equal(easterSunday(2025), "2025-04-20");
  assert.equal(easterSunday(2026), "2026-04-05");
  assert.equal(easterSunday(2027), "2027-03-28");
  assert.equal(easterSunday(2038), "2038-04-25");
});

test("2026: no Sunday holidays, Easter on 3 and 6 April", () => {
  const h = kenyaHolidays(2026);
  assert.equal(h.length, 10);
  assert.deepEqual(h.find((x) => x.name === "Good Friday"), { date: "2026-04-03", name: "Good Friday" });
  assert.deepEqual(h.find((x) => x.name === "Easter Monday"), { date: "2026-04-06", name: "Easter Monday" });
  assert.ok(h.every((x) => !x.name.includes("observed")));
});

test("2027: Sunday holidays move to Monday", () => {
  const dates = Object.fromEntries(kenyaHolidays(2027).map((x) => [x.name, x.date]));
  assert.equal(dates["Mazingira Day (observed)"], "2027-10-11");
  assert.equal(dates["Jamhuri Day (observed)"], "2027-12-13");
  assert.equal(dates["Boxing Day (observed)"], "2027-12-27");
  assert.equal(dates["Christmas Day"], "2027-12-25"); // Saturday: not moved
});

test("Christmas on a Sunday does not land on Boxing Day", () => {
  // 2033: 25 Dec is Sunday, 26 Dec Monday (Boxing Day) -> Christmas observed Tuesday 27 Dec.
  const h = kenyaHolidays(2033);
  assert.equal(h.find((x) => x.name === "Boxing Day")?.date, "2033-12-26");
  assert.equal(h.find((x) => x.name === "Christmas Day (observed)")?.date, "2033-12-27");
  assert.equal(new Set(h.map((x) => x.date)).size, h.length);
});
