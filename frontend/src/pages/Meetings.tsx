import React, { useEffect, useRef, useState } from 'react'
import { meetingsApi, translateApi } from '../api'
import type { Meeting, TranscriptSegment, Language } from '../api'
import { useSpeechRecognition } from '../hooks/useSpeechRecognition'
import { useTranslation } from '../hooks/useTranslation'
import { TranscriptViewer } from '../components/TranscriptViewer'
import { StatusBar } from '../components/StatusBar'
import { LanguageBadge } from '../components/LanguageBadge'
import { decodeAudioToWavChunks } from '../utils/audioChunks'

type View = 'list' | 'record' | 'detail'

export function MeetingsPage() {
  const [view, setView] = useState<View>('list')
  const [meetings, setMeetings] = useState<Meeting[]>([])
  const [activeMeeting, setActiveMeeting] = useState<Meeting | null>(null)
  const [segments, setSegments] = useState<TranscriptSegment[]>([])
  const [languages, setLanguages] = useState<Language[]>([])
  const [selectedLang, setSelectedLang] = useState('hi-IN')
  const [meetingTitle, setMeetingTitle] = useState('New Meeting')
  const [interimText, setInterimText] = useState('')
  const [elapsedMs, setElapsedMs] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [activeSpeaker, setActiveSpeaker] = useState<string>('auto')
  const [uploadProgress, setUploadProgress] = useState<{ fileName: string; current: number; total: number } | null>(null)
  const activeSpeakerRef = useRef<string>('auto')
  const activeMeetingRef = useRef<Meeting | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const startTimeRef = useRef<number>(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const { translate } = useTranslation()

  useEffect(() => {
    activeSpeakerRef.current = activeSpeaker
  }, [activeSpeaker])

  useEffect(() => {
    meetingsApi.list().then(setMeetings).catch(() => setError('Could not load meetings from API.'))
    translateApi.languages().then(r => setLanguages(r.languages)).catch(() => {})
  }, [])

  // ── Shared segment translator & saver ──────────────────────────────────────
  const saveTranscribedSegment = async (
    meetingId: number,
    text: string,
    lang: string,
    timestampMs: number,
    speakerFromBackend?: string,
    confidence = 0.85,
  ) => {
    const isDemo = confidence === 0
    const isUncertain = confidence > 0 && confidence < 0.5
    let translationEn: string | null = null
    if (!lang.startsWith('en')) {
      translationEn = await translate(text, lang)
    }

    const speakerLabel =
      activeSpeakerRef.current === 'auto'
        ? (speakerFromBackend || 'Speaker 1')
        : activeSpeakerRef.current

    const newSeg = await meetingsApi.addSegment(meetingId, {
      meeting_id: meetingId,
      speaker_label: speakerLabel,
      timestamp_ms: timestampMs,
      original_text: text,
      detected_language: lang,
      is_uncertain: isUncertain,
      is_demo: isDemo,
      translation_en: translationEn,
    })
    setSegments(prev => [...prev, newSeg])
  }

  // ── Speech recognition callbacks ───────────────────────────────────────────
  const handleSegment = async (seg: any) => {
    if (!seg.isFinal) {
      setInterimText(seg.text)
      return
    }
    setInterimText('')
    const currentMeeting = activeMeetingRef.current
    if (!currentMeeting) return

    await saveTranscribedSegment(
      currentMeeting.id,
      seg.text,
      seg.language,
      seg.timestamp,
      seg.speaker_label,
      seg.confidence,
    )
  }

  const { status, supported, permissionDenied, start, startDemo, stop } = useSpeechRecognition({
    language: selectedLang,
    meetingId: activeMeeting?.id,
    onSegment: handleSegment,
    onError: msg => setError(msg),
  })

  // ── Timer ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (status === 'live' || status === 'demo') {
      startTimeRef.current = Date.now() - elapsedMs
      timerRef.current = setInterval(() => {
        setElapsedMs(Date.now() - startTimeRef.current)
      }, 500)
    } else {
      if (timerRef.current) clearInterval(timerRef.current)
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [status])

  async function handleStartRecording(demoOnly = false) {
    setError(null)
    setSegments([])
    setElapsedMs(0)
    setInterimText('')

    const meeting = await meetingsApi.create({
      title: meetingTitle,
      language_hint: selectedLang,
      status: demoOnly ? 'demo' : 'live',
    })
    activeMeetingRef.current = meeting
    setActiveMeeting(meeting)
    setMeetings(prev => [meeting, ...prev])
    if (demoOnly) {
      startDemo()
    } else {
      start()
    }
  }

  async function handleStopRecording() {
    const finalStatus = status === 'demo' ? 'demo' : 'completed'
    await stop()
    const currentMeeting = activeMeetingRef.current
    if (currentMeeting) {
      const updated = await meetingsApi.update(currentMeeting.id, {
        status: finalStatus,
        ended_at: new Date().toISOString(),
      })
      activeMeetingRef.current = updated
      setActiveMeeting(updated)
      setMeetings(prev => prev.map(m => m.id === updated.id ? updated : m))
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setError(null)
    setSegments([])
    setInterimText('')
    setElapsedMs(0)

    const baseName = file.name.replace(/\.[^/.]+$/, '')
    const titleToUse = meetingTitle.trim() && meetingTitle !== 'New Meeting' ? meetingTitle : baseName
    setMeetingTitle(titleToUse)
    setUploadProgress({ fileName: file.name, current: 0, total: 1 })

    try {
      const chunks = await decodeAudioToWavChunks(file, 10)
      if (chunks.length === 0) {
        setError('No audible speech found in the uploaded audio file.')
        setUploadProgress(null)
        return
      }

      const meeting = await meetingsApi.create({
        title: titleToUse,
        language_hint: selectedLang,
        status: 'processing',
      })
      activeMeetingRef.current = meeting
      setActiveMeeting(meeting)
      setMeetings(prev => [meeting, ...prev])

      for (let i = 0; i < chunks.length; i++) {
        setUploadProgress({ fileName: file.name, current: i + 1, total: chunks.length })
        const res = await meetingsApi.transcribeChunk(chunks[i].wavBlob, selectedLang, meeting.id)
        if (res.text) {
          await saveTranscribedSegment(
            meeting.id,
            res.text,
            res.language || selectedLang,
            chunks[i].timestampMs,
            res.speaker_label,
            0.85,
          )
        } else if (res.error) {
          setError(`Transcription service error: ${res.error}`)
        }
      }

      const updated = await meetingsApi.update(meeting.id, {
        status: 'completed',
        ended_at: new Date().toISOString(),
      })
      activeMeetingRef.current = updated
      setActiveMeeting(updated)
      setMeetings(prev => prev.map(m => m.id === updated.id ? updated : m))
    } catch {
      setError('Could not decode or transcribe the audio file. Please try WAV, MP3, M4A, or WebM.')
    } finally {
      setUploadProgress(null)
    }
  }

  async function openMeeting(meeting: Meeting) {
    setActiveMeeting(meeting)
    const segs = await meetingsApi.getSegments(meeting.id)
    setSegments(segs)
    setView('detail')
  }

  async function deleteMeeting(id: number, e: React.MouseEvent) {
    e.stopPropagation()
    await meetingsApi.delete(id)
    setMeetings(prev => prev.filter(m => m.id !== id))
  }

  // ── List View ──────────────────────────────────────────────────────────────
  if (view === 'list') {
    return (
      <div className="page">
        <div className="page-header flex items-center justify-between">
          <div>
            <h1 className="page-title">Meetings</h1>
            <p className="page-subtitle">Record and review multilingual meeting transcripts.</p>
          </div>
          <button className="btn btn-primary" onClick={() => setView('record')}>
            🎙️ New Recording
          </button>
        </div>

        {error && <div className="info-banner error"><span>⚠️</span>{error}</div>}

        {meetings.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">🎙️</div>
            <div className="empty-title">No meetings yet</div>
            <div className="empty-desc">Start a new recording to capture your first meeting.</div>
          </div>
        ) : (
          <div className="transcript-container">
            {meetings.map(m => (
              <div
                key={m.id}
                className="card card-sm"
                style={{ cursor: 'pointer', transition: 'border-color 0.15s' }}
                onClick={() => openMeeting(m)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <LanguageBadge code={m.language_hint} />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '14px' }}>{m.title}</div>
                      <div className="text-muted text-sm">
                        {new Date(m.started_at).toLocaleString('en-IN', { 
                          day: 'numeric', month: 'short', year: 'numeric',
                          hour: '2-digit', minute: '2-digit'
                        })}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`status-badge ${m.status}`}>{m.status.toUpperCase()}</span>
                    <button
                      className="btn btn-ghost btn-sm"
                      style={{ color: 'var(--error)', fontSize: '12px' }}
                      onClick={(e) => deleteMeeting(m.id, e)}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  // ── Record View ────────────────────────────────────────────────────────────
  if (view === 'record') {
    const isRecording = status === 'live' || status === 'demo'

    return (
      <div className="page">
        <div className="page-header flex items-center justify-between">
          <div>
            <h1 className="page-title">New Recording</h1>
            <p className="page-subtitle">Start recording — microphone permission will be requested.</p>
          </div>
          <button className="btn btn-ghost" onClick={() => { stop(); setView('list') }}>← Back</button>
        </div>

        <div className="recorder-panel">
          <div className="mb-3">
            <label style={{ fontSize: '12px', color: 'var(--text-3)', display: 'block', marginBottom: '5px' }}>Meeting Title</label>
            <input
              className="text-input"
              value={meetingTitle}
              onChange={e => setMeetingTitle(e.target.value)}
              disabled={isRecording}
              style={{ maxWidth: '400px' }}
            />
          </div>

          <div className="mb-3">
            <label style={{ fontSize: '12px', color: 'var(--text-3)', display: 'block', marginBottom: '5px' }}>Primary Language</label>
            <select
              className="select"
              value={selectedLang}
              onChange={e => setSelectedLang(e.target.value)}
              disabled={isRecording}
            >
              {languages.length > 0
                ? languages.map(l => (
                    <option key={l.code} value={l.code}>{l.name} ({l.code})</option>
                  ))
                : (
                  <>
                    <option value="hi-IN">Hindi</option>
                    <option value="en-IN">Indian English</option>
                    <option value="ta-IN">Tamil</option>
                    <option value="te-IN">Telugu</option>
                    <option value="mr-IN">Marathi</option>
                    <option value="bn-IN">Bengali</option>
                  </>
                )
              }
            </select>
          </div>

          <div className="mb-3">
            <label style={{ fontSize: '12px', color: 'var(--text-3)', display: 'block', marginBottom: '5px' }}>
              Active Speaker (Auto voice detection or manual switch)
            </label>
            <div className="flex items-center gap-2" style={{ flexWrap: 'wrap' }}>
              {['auto', 'Speaker 1', 'Speaker 2', 'Speaker 3', 'Speaker 4'].map(sp => (
                <button
                  key={sp}
                  type="button"
                  className={`btn btn-sm ${activeSpeaker === sp ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => setActiveSpeaker(sp)}
                >
                  {sp === 'auto' ? 'Auto (Voice)' : sp}
                </button>
              ))}
            </div>
          </div>

          <div className="recorder-controls">
            {!isRecording ? (
              <>
                <button
                  id="start-recording-btn"
                  className="btn btn-primary"
                  onClick={() => handleStartRecording(false)}
                  disabled={status === 'requesting' || Boolean(uploadProgress)}
                >
                  🎙️ Start Recording
                </button>
                <button
                  id="upload-audio-btn"
                  className="btn btn-ghost"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={status === 'requesting' || Boolean(uploadProgress)}
                >
                  📁 Upload Audio File
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*"
                  style={{ display: 'none' }}
                  onChange={handleFileUpload}
                />
                <button
                  id="start-demo-btn"
                  className="btn btn-ghost"
                  onClick={() => handleStartRecording(true)}
                  disabled={status === 'requesting' || Boolean(uploadProgress)}
                >
                  🎬 Run Demo Recording
                </button>
              </>
            ) : (
              <button
                id="stop-recording-btn"
                className="btn btn-danger"
                onClick={handleStopRecording}
              >
                ⏹️ Stop Recording
              </button>
            )}
            {isRecording && (
              <button
                className="btn btn-ghost"
                onClick={() => setView('detail')}
              >
                View Transcript →
              </button>
            )}
          </div>

          <StatusBar
            status={status}
            supported={supported}
            permissionDenied={permissionDenied}
            error={error}
            elapsedMs={elapsedMs}
          />
          {uploadProgress && (
            <div className="info-banner" style={{ marginTop: '10px' }}>
              <span>⏳</span>
              Transcribing <strong>{uploadProgress.fileName}</strong> — chunk {uploadProgress.current} of {uploadProgress.total}…
            </div>
          )}
        </div>

        {/* Live transcript preview */}
        {(segments.length > 0 || interimText) && (
          <>
            <div style={{ fontWeight: 600, fontSize: '14px', marginBottom: '12px' }}>
              Live Transcript
            </div>
            <TranscriptViewer
              segments={segments}
              meetingId={activeMeeting?.id || 0}
              onSegmentUpdated={updated => setSegments(prev => prev.map(s => s.id === updated.id ? updated : s))}
            />
            {interimText && (
              <div className="transcript-segment" style={{ opacity: 0.6, fontStyle: 'italic', marginTop: '8px' }}>
                <span className="text-muted text-sm">Listening… </span>{interimText}
              </div>
            )}
          </>
        )}
      </div>
    )
  }

  // ── Detail View ────────────────────────────────────────────────────────────
  if (view === 'detail' && activeMeeting) {
    return (
      <div className="page">
        <div className="page-header flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <button className="btn btn-ghost btn-sm" onClick={() => setView('list')}>← Meetings</button>
              <span className={`status-badge ${activeMeeting.status}`}>{activeMeeting.status.toUpperCase()}</span>
              {activeMeeting.status === 'demo' && (
                <span className="info-banner warning" style={{ padding: '4px 10px', margin: 0, fontSize: '11px' }}>
                  Demo Mode — scripted transcript
                </span>
              )}
            </div>
            <h1 className="page-title">{activeMeeting.title}</h1>
            <p className="page-subtitle">
              {new Date(activeMeeting.started_at).toLocaleString('en-IN')}
              {activeMeeting.ended_at && ` → ${new Date(activeMeeting.ended_at).toLocaleString('en-IN')}`}
            </p>
          </div>
        </div>

        {segments.length === 0 && (
          <div className="info-banner info">
            <span>ℹ️</span>
            No transcript segments found for this meeting.
          </div>
        )}

        <TranscriptViewer
          segments={segments}
          meetingId={activeMeeting.id}
          onSegmentUpdated={updated => setSegments(prev => prev.map(s => s.id === updated.id ? updated : s))}
        />
      </div>
    )
  }

  return null
}
