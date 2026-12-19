// Run with: node --test
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function area() {
  const data = {};
  return {
    get: async (keys) => Object.fromEntries([keys].flat().filter((k) => k in data).map((k) => [k, data[k]])),
    set: async (values) => void Object.assign(data, values),
    remove: async (keys) => keys.forEach((k) => delete data[k]),
  };
}

// Loads background.js with a fake Chrome. `intra()` returns [status, location], or null when signed out of 42.
function load(intra) {
  const listener = { addListener() {} };
  const notes = [];
  const alarms = new Set();
  const ctx = vm.createContext({
    fetch: async () => {
      const reply = intra();
      if (!reply) return { type: "opaqueredirect", status: 0, ok: false };
      const [status, location] = reply;
      return { status, ok: status === 200, json: async () => ({ location }) };
    },
    chrome: {
      storage: { local: area() },
      notifications: { create: (n) => notes.push(n.message) },
      alarms: { create: async (n) => alarms.add(n), clear: async (n) => alarms.delete(n), onAlarm: listener },
      runtime: { onMessage: listener, onStartup: listener, onInstalled: listener },
    },
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "background.js"), "utf8"), ctx);
  return { ctx, notes, alarms };
}

test("notifies on the first check and on changes only", async () => {
  let location = null;
  const { ctx, notes, alarms } = load(() => [200, location]);
  await ctx.track("bob");
  await ctx.check();
  location = "c1r2s3";
  await ctx.check();
  await ctx.check();
  location = null;
  await ctx.check();
  assert.deepStrictEqual(notes, ["bob is logged out", "bob is logged in at c1r2s3", "bob is logged out"]);
  assert.ok(alarms.has("check"));
  assert.deepStrictEqual(await ctx.chrome.storage.local.get(["location", "status"]), { location: null, status: "" });
});

test("a login starts the auto-logout countdown and a logout clears it", async () => {
  let location = "c1r2s3";
  const { ctx } = load(() => [200, location]);
  const countFrom = async () => (await ctx.chrome.storage.local.get("countFrom")).countFrom;
  await ctx.track("bob");
  assert.strictEqual(await countFrom(), undefined); // already logged in, since an unknown time
  location = null;
  await ctx.check();
  assert.strictEqual(await countFrom(), null);
  location = "c1r2s3";
  await ctx.check();
  const start = await countFrom();
  assert.ok(Math.abs(Date.now() - start) < 5000);
  await ctx.check();
  assert.strictEqual(await countFrom(), start); // not restarted while still logged in
});

test("a 42 error is not reported as a logout", async () => {
  let reply = [200, "c1r2s3"];
  const { ctx, notes } = load(() => reply);
  await ctx.track("bob");
  reply = [500];
  await ctx.check();
  reply = [200, "c1r2s3"];
  await ctx.check();
  assert.deepStrictEqual(notes, ["bob is logged in at c1r2s3"]);
});

test("signing out of 42 notifies once, and tracking resumes after signing in", async () => {
  let reply = [200, "c1r2s3"];
  const { ctx, notes, alarms } = load(() => reply);
  await ctx.track("bob");
  reply = null;
  await ctx.check();
  await ctx.check();
  assert.strictEqual(notes.length, 2);
  assert.match(notes[1], /Sign in/);
  assert.ok(alarms.has("check"));
  reply = [200, null];
  await ctx.check();
  assert.strictEqual(notes[2], "bob is logged out");
});

test("an unknown user stops the tracking", async () => {
  const { ctx, alarms } = load(() => [404]);
  await ctx.track("nobody");
  assert.ok(!alarms.has("check"));
  assert.match((await ctx.chrome.storage.local.get("status")).status, /not found/);
});
