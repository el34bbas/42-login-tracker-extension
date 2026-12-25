importScripts("time.js");

const SIGNED_OUT = "Sign in at profile.intra.42.fr to resume tracking.";

const store = chrome.storage.local;

function notify(message) {
  chrome.notifications.create({ type: "basic", iconUrl: "icon.png", title: "42 Tracker", message });
}

// Uses the browser's own 42 session. 42 redirects to its sign-in page when there is none.
function fetchUser(user) {
  return fetch(`https://profile.intra.42.fr/users/${encodeURIComponent(user)}`, {
    credentials: "include",
    cache: "no-store",
    redirect: "manual",
  });
}

async function check() {
  const { user } = await store.get("user");
  if (!user) return;

  let res, data;
  try {
    res = await fetchUser(user);
    if (res.ok) data = await res.json();
  } catch {
    return store.set({ status: "Can't reach 42 intra, retrying..." });
  }

  const old = await store.get(["user", "location", "status"]);
  if (old.user !== user) return; // stopped or changed while the request was running

  if (res.type === "opaqueredirect") {
    if (old.status !== SIGNED_OUT) notify(SIGNED_OUT);
    return store.set({ status: SIGNED_OUT });
  }
  if (res.status === 404) {
    await stop();
    return store.set({ status: `${user} was not found on 42 intra.` });
  }
  if (!res.ok) return store.set({ status: `42 intra error ${res.status}, retrying...` });

  const location = data.location ?? null;
  // No stored location on the first check, so Track always confirms the current state.
  if (location !== old.location) {
    notify(location ? `${user} is logged in at ${location}` : `${user} is logged out`);
    // A login starts the auto-logout countdown and a logout clears it, except on the first check: that login may be old.
    // shortcut: a login missed while the browser was closed counts from when it is seen, store the last check time if that matters.
    if (old.location !== undefined) await store.set({ countFrom: location ? Date.now() : null });
  }
  await store.set({ location, status: "" }); // the popup shows the location when there is no message
}

async function schedule() {
  const { user } = await store.get("user");
  if (user) await chrome.alarms.create("check", { periodInMinutes: 0.5 }); // Chrome's minimum
}

async function stop() {
  await chrome.alarms.clear("check");
  await store.remove(["user", "location", "status"]);
}

async function track(user) {
  await stop();
  await store.set({ user, status: "Checking..." });
  await check();
  await schedule(); // last, because check() stops on an unknown user
}

let ticker;

// Shows the auto-logout countdown on the toolbar icon. Calling chrome.action every second also keeps this worker awake until it ends.
async function renderBadge() {
  const { countFrom } = await store.get("countFrom");
  const left = countFrom ? logoutLeft(countFrom, Date.now()) : 0;
  await chrome.action.setBadgeText({ text: left > 0 ? badgeText(left) : "" });
  if (left > 0) ticker ??= setInterval(renderBadge, 1000);
  else {
    clearInterval(ticker);
    ticker = undefined;
  }
}

chrome.runtime.onMessage.addListener(({ user }) => {
  user ? track(user) : stop();
});
chrome.alarms.onAlarm.addListener(() => check());
// Chrome may drop alarms on restart or update.
chrome.runtime.onStartup.addListener(schedule);
chrome.runtime.onInstalled.addListener(schedule);
// Earlier versions stored a 42 API key, which is no longer used.
chrome.runtime.onInstalled.addListener(() => store.remove(["uid", "secret"]));
chrome.storage.onChanged.addListener((changes) => changes.countFrom && renderBadge());
chrome.action.setBadgeBackgroundColor({ color: "#e53935" });
renderBadge(); // the worker restarts on any event, like the next alarm, so a running countdown resumes
