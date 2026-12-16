const API = "https://api.intra.42.fr";
const BAD_KEY = "42 rejected the API key: open the extension and enter it again.";

const store = chrome.storage.local;

function notify(message) {
  chrome.notifications.create({ type: "basic", iconUrl: "icon.png", title: "42 Tracker", message });
}

// Returns a token, or null if 42 rejects the API key.
async function newToken() {
  const { uid, secret } = await store.get(["uid", "secret"]);
  const res = await fetch(`${API}/oauth/token`, {
    method: "POST",
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: uid, client_secret: secret }),
  });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(`token request failed: ${res.status}`);
  const { access_token: token } = await res.json();
  await chrome.storage.session.set({ token });
  return token;
}

async function fetchUser(user) {
  const get = (token) =>
    token && fetch(`${API}/v2/users/${encodeURIComponent(user)}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  const { token } = await chrome.storage.session.get("token");
  const res = await get(token ?? (await newToken()));
  return res?.status === 401 ? get(await newToken()) : res;
}

async function check() {
  const { user } = await store.get("user");
  if (!user) return;

  let res;
  try {
    res = await fetchUser(user);
  } catch {
    return store.set({ status: "Can't reach 42 intra, retrying..." });
  }

  const old = await store.get(["user", "location"]);
  if (old.user !== user) return; // stopped or changed while the request was running

  if (!res) {
    await stop();
    notify(BAD_KEY);
    return store.set({ status: BAD_KEY });
  }
  if (res.status === 404) {
    await stop();
    return store.set({ status: `${user} was not found on 42 intra.` });
  }
  if (!res.ok) return store.set({ status: `42 API error ${res.status}, retrying...` });

  const location = (await res.json()).location ?? null;
  const status = location ? `${user} is logged in at ${location}` : `${user} is logged out`;
  // No stored location on the first check, so Track always confirms the current state.
  if (location !== old.location) notify(status);
  await store.set({ location, status });
}

async function schedule() {
  const { user } = await store.get("user");
  if (user) await chrome.alarms.create("check", { periodInMinutes: 0.5 }); // Chrome's minimum
}

async function stop() {
  await chrome.alarms.clear("check");
  await store.remove(["user", "location", "status"]); // keeps the API key
}

async function track(user) {
  await stop();
  await chrome.storage.session.clear(); // so a changed API key is tested now
  await store.set({ user, status: "Checking..." });
  await check();
  await schedule(); // last, because check() stops on a bad key or unknown user
}

chrome.runtime.onMessage.addListener(({ user }) => {
  user ? track(user) : stop();
});
chrome.alarms.onAlarm.addListener(() => check());
// Chrome may drop alarms on restart or update.
chrome.runtime.onStartup.addListener(schedule);
chrome.runtime.onInstalled.addListener(schedule);
