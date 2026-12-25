// `days` is 42's time per day, like { "2026-12-19": "03:12:45.123456" }. A 42 month runs from the 28th to the 27th.
function monthMinutes(days, now) {
  const month = now.getMonth() - (now.getDate() < 28 ? 1 : 0);
  const start = new Date(now.getFullYear(), month, 28).toLocaleDateString("sv"); // Swedish dates are YYYY-MM-DD
  let seconds = 0;
  for (const [day, time] of Object.entries(days)) {
    if (day < start) continue;
    const [h, m, s] = time.split(":").map(parseFloat);
    seconds += h * 3600 + m * 60 + s;
  }
  return Math.floor(seconds / 60);
}

function hoursText(minutes) {
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

function targetText(minutes, goal) {
  const left = goal * 60 - minutes;
  return left > 0 ? hoursText(left) : "target reached";
}

// 42 logs a computer out 30 minutes after its screen is locked.
function logoutLeft(countFrom, now) {
  return Math.ceil((countFrom + 30 * 60 * 1000 - now) / 1000); // seconds
}

// Always 5 characters, one for each tile of the clock.
function clockText(left) {
  if (left === null) return "--:--";
  const seconds = Math.max(left, 0);
  return [seconds / 60, seconds % 60].map((n) => String(Math.floor(n)).padStart(2, "0")).join(":");
}

// Chrome's badge fits about 4 characters, like "29m" or "9:59".
function badgeText(left) {
  return left >= 600 ? `${Math.floor(left / 60)}m` : clockText(left).slice(1);
}
