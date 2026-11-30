/**
 * useSpeechRecognition — Web Speech API + Server Mic Fallback hook
 *
 * Uses the browser's native SpeechRecognition API when available.
 * If the browser speech service is unreachable (e.g. "network" error in Brave/Edge/Chromium)
 * or unsupported (e.g. Firefox), automatically streams real microphone audio chunks (WAV)
 * to the backend `/api/meetings/transcribe` endpoint for live ongoing meeting transcription.
 *
 * Demo Mode is only triggered when explicitly requested via `startDemo()`.
 */

import { useState, useRef, useCallback, useEffect } from 'react'
import { meetingsApi } from '../api'

export interface SpeechSegment {
  text: string
  isFinal: boolean
  timestamp: number
  confidence: number
  language: string
  speaker_label?: string
}

export type RecorderStatus = 'idle' | 'requesting' | 'live' | 'demo' | 'stopping' | 'unavailable'

interface UseSpeechRecognitionOptions {
  language: string
  meetingId?: number
  onSegment: (seg: SpeechSegment) => void
  onError: (err: string) => void
}

const isSpeechSupported = () =>
  typeof window !== 'undefined' &&
  ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)

export function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buffer)

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i))
    }
  }

  writeString(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  writeString(8, 'WAVE')
  writeString(12, 'fmt ')
  view.setUint32(16, 16, true) // PCM
  view.setUint16(20, 1, true)  // Linear PCM
  view.setUint16(22, 1, true)  // Mono
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true) // 16-bit
  writeString(36, 'data')
  view.setUint32(40, samples.length * 2, true)

  let offset = 44
  for (let i = 0; i < samples.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true)
  }

  return new Blob([buffer], { type: 'audio/wav' })
}

export function useSpeechRecognition({ language, meetingId = 0, onSegment, onError }: UseSpeechRecognitionOptions) {
  const [status, setStatus] = useState<RecorderStatus>('idle')
  const [permissionDenied, setPermissionDenied] = useState(false)
  const recognizerRef = useRef<any>(null)
  const statusRef = useRef<RecorderStatus>('idle')
  const startTimeRef = useRef<number>(0)
  const demoTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Server-side mic streaming refs
  const streamRef = useRef<MediaStream | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const flushTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const pcmChunksRef = useRef<Float32Array[]>([])
  const inFlightRef = useRef<boolean>(false)

  const onSegmentRef = useRef(onSegment)
  const onErrorRef = useRef(onError)
  const languageRef = useRef(language)
  const meetingIdRef = useRef(meetingId)

  useEffect(() => { onSegmentRef.current = onSegment }, [onSegment])
  useEffect(() => { onErrorRef.current = onError }, [onError])
  useEffect(() => { languageRef.current = language }, [language])
  useEffect(() => { meetingIdRef.current = meetingId }, [meetingId])

  const updateStatus = useCallback((next: RecorderStatus) => {
    statusRef.current = next
    setStatus(next)
  }, [])

  const supported = isSpeechSupported()

  const cleanupMicStream = useCallback(() => {
    if (flushTimerRef.current) {
      clearInterval(flushTimerRef.current)
      flushTimerRef.current = null
    }
    if (processorRef.current) {
      try { processorRef.current.disconnect() } catch { /* ignore */ }
      processorRef.current = null
    }
    if (audioCtxRef.current) {
      try { audioCtxRef.current.close() } catch { /* ignore */ }
      audioCtxRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
    pcmChunksRef.current = []
    inFlightRef.current = false
  }, [])

  const startServerMicTranscription = useCallback(async (existingStream?: MediaStream) => {
    if (existingStream && streamRef.current === existingStream) {
      streamRef.current = null
    }
    cleanupMicStream()
    try {
      const stream = existingStream || await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
      let audioCtx: AudioContext
      try {
        audioCtx = new AudioCtx({ sampleRate: 16000 })
      } catch {
        audioCtx = new AudioCtx()
      }
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume()
      }
      audioCtxRef.current = audioCtx

      const source = audioCtx.createMediaStreamSource(stream)
      const processor = audioCtx.createScriptProcessor(4096, 1, 1)
      processorRef.current = processor

      processor.onaudioprocess = (e) => {
        if (statusRef.current !== 'live') return
        const input = e.inputBuffer.getChannelData(0)
        pcmChunksRef.current.push(new Float32Array(input))
      }

      source.connect(processor)
      processor.connect(audioCtx.destination)

      updateStatus('live')
      if (!startTimeRef.current) {
        startTimeRef.current = Date.now()
      }

      const flushChunk = async (force = false) => {
        if (!force && (statusRef.current !== 'live' || inFlightRef.current)) return
        const chunks = pcmChunksRef.current
        if (chunks.length === 0) return

        pcmChunksRef.current = []
        const totalLen = chunks.reduce((acc, c) => acc + c.length, 0)
        if (totalLen < audioCtx.sampleRate * 0.4) return // < 0.4s

        const merged = new Float32Array(totalLen)
        let offset = 0
        let sumSq = 0
        for (const c of chunks) {
          merged.set(c, offset)
          offset += c.length
          for (let i = 0; i < c.length; i++) {
            sumSq += c[i] * c[i]
          }
        }

        const rms = Math.sqrt(sumSq / totalLen)
        if (rms < 0.0005) return // silence

        inFlightRef.current = true
        try {
          const wavBlob = encodeWav(merged, audioCtx.sampleRate)
          const res = await meetingsApi.transcribeChunk(wavBlob, languageRef.current, meetingIdRef.current)
          if (res.text) {
            onSegmentRef.current({
              text: res.text,
              isFinal: true,
              timestamp: Date.now() - startTimeRef.current,
              confidence: 0.85,
              language: res.language || languageRef.current,
              speaker_label: res.speaker_label,
            })
          } else if (res.error) {
            onErrorRef.current(`Transcription service error: ${res.error}`)
          }
        } catch {
          onErrorRef.current('Could not reach backend transcription endpoint.')
        } finally {
          inFlightRef.current = false
        }
      }

      // Send accumulated audio every 3 seconds
      flushTimerRef.current = setInterval(() => { void flushChunk(false) }, 3000)
      ;(audioCtx as any)._flushChunk = () => flushChunk(true)
    } catch {
      setPermissionDenied(true)
      updateStatus('unavailable')
      onErrorRef.current('Microphone permission denied. Please allow mic access and try again.')
    }
  }, [cleanupMicStream, updateStatus])

  // ── Demo Mode: scripted Hinglish/Hindi transcript (explicitly invoked) ─────
  const DEMO_SEGMENTS = [
    { text: 'Okay toh, aaj ki meeting mein kya discuss karna hai?', lang: 'hi-IN' },
    { text: 'First, let me share the Q4 targets with everyone.', lang: 'en-IN' },
    { text: 'Haan, please share your screen bhi karo.', lang: 'hi-IN' },
    { text: 'Pipeline mein kaafi progress hai, but we need to close two more deals.', lang: 'hi-IN' },
    { text: 'Chennai region ne 90% target achieve kar liya hai.', lang: 'hi-IN' },
    { text: 'That is excellent! Baaki regions ke baare mein?', lang: 'hi-IN' },
    { text: 'Hyderabad is at 75%, Mumbai at 68%.', lang: 'en-IN' },
    { text: 'Okay, let us set a deadline — this Friday end of day.', lang: 'en-IN' },
  ]

  const startDemoMode = useCallback(() => {
    if (demoTimerRef.current) {
      clearInterval(demoTimerRef.current)
      demoTimerRef.current = null
    }
    updateStatus('demo')
    startTimeRef.current = Date.now()
    let idx = 0
    demoTimerRef.current = setInterval(() => {
      if (idx >= DEMO_SEGMENTS.length) {
        clearInterval(demoTimerRef.current!)
        demoTimerRef.current = null
        return
      }
      const d = DEMO_SEGMENTS[idx]
      onSegmentRef.current({
        text: d.text,
        isFinal: true,
        timestamp: Date.now() - startTimeRef.current,
        confidence: 0.0,  // 0 = demo/simulated
        language: d.lang,
      })
      idx++
    }, 2500)
  }, [updateStatus])

  const start = useCallback(async () => {
    updateStatus('requesting')
    startTimeRef.current = Date.now()

    // Check mic permission and keep stream ready
    let micStream: MediaStream
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      setPermissionDenied(true)
      updateStatus('unavailable')
      onErrorRef.current('Microphone permission denied. Please allow mic access and try again.')
      return
    }

    if (!supported) {
      await startServerMicTranscription(micStream)
      return
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition

    const rec = new SpeechRecognition()
    rec.continuous = true
    rec.interimResults = true
    rec.maxAlternatives = 1
    rec.lang = language

    rec.onresult = (event: any) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]
        const alt = result[0]
        const seg: SpeechSegment = {
          text: alt.transcript,
          isFinal: result.isFinal,
          timestamp: Date.now() - startTimeRef.current,
          confidence: alt.confidence ?? 0.8,
          language,
        }
        onSegmentRef.current(seg)
      }
    }

    rec.onerror = (event: any) => {
      if (event.error === 'not-allowed') {
        micStream.getTracks().forEach(t => t.stop())
        setPermissionDenied(true)
        updateStatus('unavailable')
        onErrorRef.current('Microphone permission denied.')
      } else if (event.error === 'no-speech' || event.error === 'aborted') {
        // non-fatal
      } else if (event.error === 'network' || event.error === 'service-not-allowed') {
        // Browser speech endpoint unreachable — seamlessly switch to real server-side mic transcription
        try { rec.stop() } catch { /* ignore */ }
        recognizerRef.current = null
        startServerMicTranscription(micStream)
      } else {
        micStream.getTracks().forEach(t => t.stop())
        updateStatus('unavailable')
        onErrorRef.current(`Speech recognition error: ${event.error}`)
      }
    }

    rec.onend = () => {
      if (statusRef.current === 'live' && recognizerRef.current === rec) {
        // auto-restart for continuous recording
        try { rec.start() } catch { /* already stopped */ }
      }
    }

    recognizerRef.current = rec
    streamRef.current = micStream
    rec.start()
    updateStatus('live')
  }, [language, supported, startServerMicTranscription, updateStatus])

  const stop = useCallback(async () => {
    updateStatus('idle')
    if (recognizerRef.current) {
      try { recognizerRef.current.stop() } catch { /* ignore */ }
      recognizerRef.current = null
    }
    if (demoTimerRef.current) {
      clearInterval(demoTimerRef.current)
      demoTimerRef.current = null
    }
    const flush = (audioCtxRef.current as any)?._flushChunk
    if (typeof flush === 'function') {
      try { await flush() } catch { /* ignore */ }
    }
    cleanupMicStream()
  }, [updateStatus, cleanupMicStream])

  useEffect(() => {
    return () => {
      stop()
    }
  }, [stop])

  return { status, supported, permissionDenied, start, startDemo: startDemoMode, stop }
}
