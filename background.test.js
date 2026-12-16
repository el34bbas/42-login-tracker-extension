// Run with: node background.test.js
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function area() {
  let data = {};
  return {
    get: async (keys) => Object.fromEntries([keys].flat().filter((k) => k in data).map((k) => [k, data[k]])),
    set: async (values) => void Object.assign(data, values),
    remove: async (keys) => keys.forEach((k) => delete data[k]),
    clear: async () => void (data = {}),
  };
}

// Loads background.js with a fake Chrome. `api(token)` returns [status, location]; `newToken()` returns a token, or null for a bad key.
function load(api, newToken = () => "good") {
  const listener = { addListener() {} };
  const notes = [];
  const alarms = new Set();
  const ctx = vm.createContext({
    URLSearchParams,
    fetch: async (url, { headers }) => {
      if (url.endsWith("/oauth/token")) {
        const token = newToken();
        return { status: token ? 200 : 401, ok: !!token, json: async () => ({ access_token: token }) };
      }
      const [status, location] = api(headers.Authorization.slice(7));
      return { status, ok: status === 200, json: async () => ({ location }) };
    },
    chrome: {
      storage: { local: area(), session: area() },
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
});

test("an API error is not reported as a logout", async () => {
  let reply = [200, "c1r2s3"];
  const { ctx, notes } = load(() => reply);
  await ctx.track("bob");
  reply = [500];
  await ctx.check();
  reply = [200, "c1r2s3"];
  await ctx.check();
  assert.deepStrictEqual(notes, ["bob is logged in at c1r2s3"]);
});

test("an expired token is renewed silently", async () => {
  let valid = "t1";
  const { ctx, notes } = load((token) => (token === valid ? [200, null] : [401]), () => valid);
  await ctx.track("bob");
  valid = "t2";
  await ctx.check();
  assert.deepStrictEqual(notes, ["bob is logged out"]);
});

test("a rejected API key notifies once, stops the tracking and keeps the key", async () => {
  let key = "good";
  const { ctx, notes, alarms } = load(() => (key ? [200, null] : [401]), () => key);
  await ctx.chrome.storage.local.set({ uid: "u", secret: "s" });
  await ctx.track("bob");
  key = null;
  await ctx.check();
  await ctx.check();
  assert.strictEqual(notes.length, 2);
  assert.match(notes[1], /rejected the API key/);
  assert.ok(!alarms.has("check"));
  assert.strictEqual((await ctx.chrome.storage.local.get("secret")).secret, "s");
});

test("an unknown user stops the tracking", async () => {
  const { ctx, alarms } = load(() => [404]);
  await ctx.track("nobody");
  assert.ok(!alarms.has("check"));
  assert.match((await ctx.chrome.storage.local.get("status")).status, /not found/);
});
