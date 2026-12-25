const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, "time.js"), "utf8"), ctx);

const days = {
  "2026-11-27": "10:00:00", // previous month
  "2026-11-28": "01:30:30.5",
  "2026-12-27": "02:00:30",
  "2026-12-28": "04:00:00", // next month, only present once it has started
};
const { "2026-12-28": _, ...untilThe27th } = days;

test("a month runs from the 28th to the 27th", () => {
  assert.strictEqual(ctx.monthMinutes(untilThe27th, new Date(2026, 11, 27, 23, 59)), 211);
  assert.strictEqual(ctx.monthMinutes(days, new Date(2026, 11, 28)), 240);
});

test("the month that starts in December continues in January", () => {
  assert.strictEqual(ctx.monthMinutes({ ...days, "2027-01-05": "01:00:00" }, new Date(2027, 0, 5)), 300);
});

test("shows the time left until the target", () => {
  assert.strictEqual(ctx.hoursText(211), "3h 31m");
  assert.strictEqual(ctx.targetText(211, "120"), "116h 29m");
  assert.strictEqual(ctx.targetText(7200, "120"), "target reached");
});

test("counts down 30 minutes", () => {
  const text = (seconds) => ctx.clockText(ctx.logoutLeft(1000, 1000 + seconds * 1000));
  assert.strictEqual(text(0), "30:00");
  assert.strictEqual(text(470.5), "22:10");
  assert.strictEqual(text(1795), "00:05");
  assert.strictEqual(text(2000), "00:00");
  assert.strictEqual(ctx.clockText(null), "--:--");
});

test("the badge fits 4 characters", () => {
  assert.strictEqual(ctx.badgeText(1799), "29m");
  assert.strictEqual(ctx.badgeText(600), "10m");
  assert.strictEqual(ctx.badgeText(599), "9:59");
  assert.strictEqual(ctx.badgeText(15), "0:15");
});
