// Popup UI. The first half of the slider covers 0-100%, the second 100-600%.
const MAX_PERCENT = 600;

const slider = document.querySelector("#slider");
const level = document.querySelector("#level");
const statusText = document.querySelector("#status");

let tabId;
let currentPercent = 100;

const toPercent = (position) =>
  Math.round(position <= 50 ? position * 2 : 100 + (position - 50) * 10);

const toPosition = (percent) =>
  percent <= 100 ? percent / 2 : 50 + (percent - 100) / 10;

function render(percent) {
  currentPercent = percent;
  slider.value = toPosition(percent);
level.value = `${percent}%`;
level.classList.toggle("boost", percent > 100);
level.classList.toggle("quiet", percent < 100);
}

async function send(type, percent) {
  const response = await chrome.runtime.sendMessage({ target: "background", type, tabId, percent });
  statusText.textContent = response.error
    ? "Can't control this tab. Try a normal web page with sound."
    : "";
  return response;
}

function setVolume(percent) {
  const clamped = Math.min(MAX_PERCENT, Math.max(0, percent));
  render(clamped);
  send("set-volume", clamped);
}

slider.step = "any";
slider.addEventListener("input", () => setVolume(toPercent(Number(slider.value))));

document.addEventListener("click", ({ target }) => {
  const { step, set } = target.dataset;
  if (step) setVolume(currentPercent + Number(step));
  if (set) setVolume(Number(set));
});

level.addEventListener("focus", () => level.select());

level.addEventListener("keydown", (event) => {
  if (event.key === "Enter") level.blur();
});

level.addEventListener("change", () => {
  const value = parseInt(level.value, 10);
  if (Number.isNaN(value)) render(currentPercent);
  else setVolume(value);
});

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  tabId = tab.id;
  const { percent } = await send("get-volume");
  render(percent ?? 100);
}

init();