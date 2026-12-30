// Main class for the audio processing
// opened pages and his audio info saved in a map
const tabs = new Map(); // tabId -> audio nodes

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.target !== "offscreen") return;

  handle(message).then(sendResponse, (error) => sendResponse({ error: error.message }));
  return true; // keep the channel open for the async response
});

async function handle({ type, tabId, percent, streamId }) {
  if (type === "get-volume") {
    return { percent: tabs.get(tabId)?.percent ?? 100 };
  }

  if (!tabs.has(tabId)) {
    if (!streamId) return { needsCapture: true };
    tabs.set(tabId, await createAudioChain(tabId, streamId));
  }

  applyVolume(tabs.get(tabId), percent);
  return { percent };
}

async function createAudioChain(tabId, streamId) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: streamId } },
  });

  const context = new AudioContext();
  const source = context.createMediaStreamSource(stream);
  const gain = context.createGain();
  const limiter = context.createDynamicsCompressor();

  source.connect(gain).connect(limiter).connect(context.destination);

  stream.getAudioTracks()[0].addEventListener("ended", () => {
    context.close();
    tabs.delete(tabId);
  });

  return { context, gain, limiter, percent: 100 };
}

function applyVolume(chain, percent) {
  const boosting = percent > 100;

  chain.percent = percent;
  chain.gain.gain.value = percent / 100;

  // Limit peaks only when boosting; otherwise leave the sound untouched
  chain.limiter.threshold.value = boosting ? -3 : 0;
  chain.limiter.ratio.value = boosting ? 20 : 1;
  chain.limiter.knee.value = 0;
}