let audioCtx = null
let processor = null
let sourceNode = null
let mediaStream = null
let flushTimer = null
let pcmChunks = []
let inFlight = false
let isRecording = false
let startTime = 0

let currentMeetingId = null
let currentApiBase = 'https://vaaniflow-api-gtv1.onrender.com'
let currentLanguage = 'hi-IN'

function encodeWav(samples, sampleRate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buffer)
  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i))
  }
  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, samples.length * 2, true)

  let offset = 44
  for (let i = 0; i < samples.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true)
  }
  return new Blob([buffer], { type: 'audio/wav' })
}

async function translateText(text, lang) {
  if (!text || lang.startsWith('en')) return null
  const src = lang.split('-')[0] || 'auto'
  try {
    const res = await fetch(
      `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(src)}&tl=en&dt=t&q=${encodeURIComponent(text)}`
    )
    if (res.ok) {
      const data = await res.json()
      const t = Array.isArray(data?.[0]) ? data[0].map((p) => p?.[0] || '').join('').trim() : ''
      if (t) return t
    }
  } catch {}
  try {
    const res = await fetch(`${currentApiBase}/api/translate/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, source_lang: lang, target_lang: 'en-IN' }),
    })
    if (res.ok) {
      const data = await res.json()
      if (data.translated_text && data.translated_text !== '[Translation unavailable]') {
        return data.translated_text
      }
    }
  } catch {}
  return null
}

async function appendStoredSegment(seg) {
  const { vfSegments = [] } = await chrome.storage.local.get('vfSegments')
  vfSegments.push(seg)
  await chrome.storage.local.set({ vfSegments: vfSegments.slice(-30) })
}

async function flushChunk(force = false) {
  if ((!force && (!isRecording || inFlight)) || !audioCtx) return
  if (pcmChunks.length === 0) return

  const chunks = pcmChunks
  pcmChunks = []
  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0)
  if (totalLen < audioCtx.sampleRate * 0.4) return

  const merged = new Float32Array(totalLen)
  let offset = 0
  let sumSq = 0
  for (const c of chunks) {
    merged.set(c, offset)
    offset += c.length
    for (let i = 0; i < c.length; i++) sumSq += c[i] * c[i]
  }
  if (Math.sqrt(sumSq / totalLen) < 0.0008) return

  inFlight = true
  try {
    const wavBlob = encodeWav(merged, audioCtx.sampleRate)
    const form = new FormData()
    form.append('file', wavBlob, 'chunk.wav')
    form.append('language', currentLanguage)
    form.append('meeting_id', String(currentMeetingId || 0))

    const res = await fetch(`${currentApiBase}/api/meetings/transcribe`, {
      method: 'POST',
      body: form,
    })
    if (!res.ok) return
    const data = await res.json()
    if (!data.text) return

    const translationEn = await translateText(data.text, data.language || currentLanguage)
    const segPayload = {
      meeting_id: currentMeetingId,
      speaker_label: data.speaker_label || 'Speaker 1',
      timestamp_ms: Date.now() - startTime,
      original_text: data.text,
      detected_language: data.language || currentLanguage,
      is_uncertain: false,
      is_demo: false,
      translation_en: translationEn,
    }

    if (currentMeetingId) {
      await fetch(`${currentApiBase}/api/meetings/${currentMeetingId}/segments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(segPayload),
      })
    }
    await appendStoredSegment(segPayload)
  } catch (err) {
    await chrome.storage.local.set({ vfError: err?.message || 'Transcription error' })
  } finally {
    inFlight = false
  }
}

async function startCapture({ streamId, language, apiBase, meetingTitle }) {
  await stopCapture()
  currentLanguage = language
  currentApiBase = apiBase
  startTime = Date.now()

  mediaStream = await navigator.mediaDevices.getUserMedia({
    audio: {
      mandatory: {
        chromeMediaSource: 'tab',
        chromeMediaSourceId: streamId,
      },
    },
    video: false,
  })

  try {
    audioCtx = new AudioContext({ sampleRate: 16000 })
  } catch {
    audioCtx = new AudioContext()
  }
  if (audioCtx.state === 'suspended') await audioCtx.resume()

  sourceNode = audioCtx.createMediaStreamSource(mediaStream)
  // Keep tab audio audible to the user
  sourceNode.connect(audioCtx.destination)

  processor = audioCtx.createScriptProcessor(4096, 1, 1)
  processor.onaudioprocess = (e) => {
    if (!isRecording) return
    pcmChunks.push(new Float32Array(e.inputBuffer.getChannelData(0)))
  }
  sourceNode.connect(processor)
  processor.connect(audioCtx.destination)

  const meetingRes = await fetch(`${currentApiBase}/api/meetings/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: meetingTitle, language_hint: currentLanguage, status: 'live' }),
  })
  if (meetingRes.ok) {
    const meeting = await meetingRes.json()
    currentMeetingId = meeting.id
  }

  isRecording = true
  await chrome.storage.local.set({
    vfRecording: true,
    vfMeetingId: currentMeetingId,
    vfSegments: [],
    vfError: null,
  })

  flushTimer = setInterval(() => { void flushChunk(false) }, 4000)
}

async function stopCapture() {
  if (!isRecording && !mediaStream) return
  isRecording = false
  if (flushTimer) {
    clearInterval(flushTimer)
    flushTimer = null
  }
  await flushChunk(true)

  if (currentMeetingId) {
    try {
      await fetch(`${currentApiBase}/api/meetings/${currentMeetingId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'completed', ended_at: new Date().toISOString() }),
      })
    } catch {}
  }

  if (processor) { try { processor.disconnect() } catch {} processor = null }
  if (sourceNode) { try { sourceNode.disconnect() } catch {} sourceNode = null }
  if (audioCtx) { try { await audioCtx.close() } catch {} audioCtx = null }
  if (mediaStream) { mediaStream.getTracks().forEach((t) => t.stop()); mediaStream = null }

  currentMeetingId = null
  pcmChunks = []
  await chrome.storage.local.set({ vfRecording: false })
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === 'OFFSCREEN_START') {
    startCapture(msg)
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }))
    return true
  }
  if (msg.type === 'OFFSCREEN_STOP') {
    stopCapture()
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }))
    return true
  }
})
