async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument()) return
  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['USER_MEDIA', 'AUDIO_PLAYBACK'],
    justification: 'Capture active meeting tab audio and stream WAV chunks to VaaniFlow.',
  })
}

async function closeOffscreenIfOpen() {
  if (!(await chrome.offscreen.hasDocument())) return
  try {
    await chrome.runtime.sendMessage({ type: 'OFFSCREEN_STOP' })
  } catch {}
  try {
    await chrome.offscreen.closeDocument()
  } catch {}
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === 'OFFSCREEN_STATE') {
    (async () => {
      const update = {}
      if ('vfRecording' in msg) update.vfRecording = msg.vfRecording
      if ('vfMeetingId' in msg) update.vfMeetingId = msg.vfMeetingId
      if ('vfError' in msg) update.vfError = msg.vfError
      if (msg.vfResetSegments) update.vfSegments = []
      if (msg.vfSegment) {
        const { vfSegments = [] } = await chrome.storage.local.get('vfSegments')
        vfSegments.push(msg.vfSegment)
        update.vfSegments = vfSegments.slice(-30)
      }
      await chrome.storage.local.set(update)
    })()
    return false
  }

  if (msg.type === 'START_CAPTURE') {
    (async () => {
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
        if (!tab?.id) throw new Error('No active tab found.')

        // Release any previous offscreen stream on this tab before capturing again
        await closeOffscreenIfOpen()

        const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tab.id })
        await ensureOffscreen()

        const res = await chrome.runtime.sendMessage({
          type: 'OFFSCREEN_START',
          streamId,
          language: msg.language || 'hi-IN',
          apiBase: msg.apiBase || 'https://vaaniflow-api-gtv1.onrender.com',
          meetingTitle: msg.meetingTitle || tab.title || 'Browser Meeting',
        })
        if (res && res.ok === false) {
          await closeOffscreenIfOpen()
          throw new Error(res.error || 'Failed to start capture in offscreen document.')
        }
        sendResponse({ ok: true })
      } catch (err) {
        await closeOffscreenIfOpen()
        sendResponse({ ok: false, error: err?.message || String(err) })
      }
    })()
    return true
  }

  if (msg.type === 'STOP_CAPTURE') {
    (async () => {
      try {
        await closeOffscreenIfOpen()
        await chrome.storage.local.set({ vfRecording: false })
        sendResponse({ ok: true })
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || String(err) })
      }
    })()
    return true
  }
})
