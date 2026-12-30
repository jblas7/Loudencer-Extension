// Class for connect the interface with the audio engine
// Coordinates the popup and the offscreen audio engine
const OFFSCREEN_URL = "offscreen.html";

// Requests run one at a time, so a tab is never captured twice
let queue = Promise.resolve();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.target !== "background") return;

  queue = queue.then(() =>
    handle(message).then(sendResponse, (error) => sendResponse({ error: error.message }))
  );
  return true; // keep the channel open for the async response
});

async function handle({ type, tabId, percent }) {
  if (type === "get-volume") {
    if (!(await hasOffscreen())) return { percent: 100 };
    return sendToOffscreen({ type, tabId });
  }

  await ensureOffscreen();
  let response = await sendToOffscreen({ type, tabId, percent });

  if (response.needsCapture) {
    const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tabId });
    response = await sendToOffscreen({ type, tabId, percent, streamId });
  }

  if (!response.error) await updateBadge(tabId, percent);
  return response;
}

function sendToOffscreen(message) {
  return chrome.runtime.sendMessage({ ...message, target: "offscreen" });
}

async function hasOffscreen() {
  const contexts = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] });
  return contexts.length > 0;
}

async function ensureOffscreen() {
  if (await hasOffscreen()) return;
  await chrome.offscreen.createDocument({
    url: OFFSCREEN_URL,
    reasons: ["USER_MEDIA"],
    justification: "Process tab audio to change its volume.",
  });
}

function updateBadge(tabId, percent) {
  const text = percent === 100 ? "" : String(percent);
  return chrome.action.setBadgeText({ tabId, text });
}