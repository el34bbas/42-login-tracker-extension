const form = document.querySelector("form");
const stopButton = document.getElementById("stop");
const lockButton = document.getElementById("lock");
const clearButton = document.getElementById("clear");
const clock = document.getElementById("clock");
let month = {}; // { user, minutes }, with no minutes if 42 didn't give them

function show(id, text) {
  document.getElementById(id).textContent = text;
}

async function render() {
  const { user, location, status, goal } = await chrome.storage.local.get(["user", "location", "status", "goal"]);
  const message = status ?? "Not tracking anyone.";
  show("who", message || user);
  show("seat", message ? "" : location ?? "logged out");
  stopButton.disabled = !user;

  // Rows without a value are hidden by the CSS.
  const loaded = user && user === month.user;
  const { minutes } = month;
  show("month", !loaded ? "" : minutes === undefined ? "can't load" : hoursText(minutes));
  show("left", loaded && minutes !== undefined && goal ? targetText(minutes, goal) : "");
}

// Loaded by the popup, not every 30 seconds in the background, to send 42 fewer requests.
async function loadMonth() {
  const { user } = await chrome.storage.local.get("user");
  if (!user) return;
  let minutes;
  try {
    const url = `https://translate.intra.42.fr/users/${encodeURIComponent(user)}/locations_stats.json`;
    const res = await fetch(url, { credentials: "include", cache: "no-store" });
    if (res.ok) minutes = monthMinutes(await res.json(), new Date());
  } catch {
    // render() shows that the hours are missing
  }
  month = { user, minutes };
  render();
}

async function renderLogout() {
  const { countFrom } = await chrome.storage.local.get("countFrom");
  const left = countFrom ? logoutLeft(countFrom, Date.now()) : null;
  const text = clockText(left);
  show("clock-title", left !== null && left <= 0 ? "Auto-logout time has passed" : "Auto-logout in");
  clock.ariaLabel = text;
  [...clock.children].forEach((tile, i) => (tile.textContent = text[i]));
  clearButton.disabled = left === null;
}

// 42 doesn't share when a screen is locked, so the user has to say it. A new login also starts the countdown, in background.js.
lockButton.addEventListener("click", () => chrome.storage.local.set({ countFrom: Date.now() }));
clearButton.addEventListener("click", () => chrome.storage.local.set({ countFrom: null }));

// Save while typing: Chrome closes the popup when the user clicks outside it.
form.addEventListener("input", () =>
  chrome.storage.local.set({ login: form.login.value.trim(), goal: form.goal.value }));
form.addEventListener("submit", (e) => {
  e.preventDefault();
  chrome.runtime.sendMessage({ user: form.login.value.toLowerCase() });
});
stopButton.addEventListener("click", () => chrome.runtime.sendMessage({}));
chrome.storage.onChanged.addListener((changes) => {
  render();
  renderLogout();
  if (changes.user?.newValue) loadMonth();
});

render();
renderLogout();
setInterval(renderLogout, 1000);
loadMonth();
chrome.storage.local.get(["login", "goal"]).then(({ login = "", goal = "" }) => {
  form.login.value = login;
  form.goal.value = goal;
});
