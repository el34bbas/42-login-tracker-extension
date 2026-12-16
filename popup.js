const form = document.querySelector("form");
const inputs = document.querySelectorAll("input");
const stopButton = document.getElementById("stop");

async function render() {
  const { user, status } = await chrome.storage.local.get(["user", "status"]);
  document.getElementById("status").textContent = status ?? "Not tracking anyone.";
  stopButton.disabled = !user;
}

// Save while typing: Chrome closes the popup when the user leaves it to copy a key.
form.addEventListener("input", (e) => chrome.storage.local.set({ [e.target.id]: e.target.value.trim() }));
form.addEventListener("submit", (e) => {
  e.preventDefault();
  chrome.runtime.sendMessage({ user: form.login.value.toLowerCase() });
});
stopButton.addEventListener("click", () => chrome.runtime.sendMessage({}));
chrome.storage.onChanged.addListener(render);

render();
chrome.storage.local.get(["login", "uid", "secret"]).then((saved) => {
  for (const input of inputs) input.value = saved[input.id] ?? "";
});
