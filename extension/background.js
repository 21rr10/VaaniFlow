async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument()) return
  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['USER_MEDIA', 'AUDIO_PLAYBACK'],
    justification: 'Capture active meeting tab audio and stream WAV chunks to VaaniFlow.',
  })
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === 'START_CAPTURE') {
    (async () => {
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
        if (!tab?.id) throw new Error('No active tab found.')

        const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tab.id })
        await ensureOffscreen()

        await chrome.runtime.sendMessage({
          type: 'OFFSCREEN_START',
          streamId,
          language: msg.language || 'hi-IN',
          apiBase: msg.apiBase || 'https://vaaniflow-api-gtv1.onrender.com',
          meetingTitle: msg.meetingTitle || tab.title || 'Browser Meeting',
        })
        sendResponse({ ok: true })
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || String(err) })
      }
    })()
    return true
  }

  if (msg.type === 'STOP_CAPTURE') {
    (async () => {
      try {
        if (await chrome.offscreen.hasDocument()) {
          await chrome.runtime.sendMessage({ type: 'OFFSCREEN_STOP' })
        }
        sendResponse({ ok: true })
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || String(err) })
      }
    })()
    return true
  }
})
