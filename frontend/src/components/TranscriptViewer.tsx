import React, { useState } from 'react'
import type { TranscriptSegment } from '../api'
import { LanguageBadge } from './LanguageBadge'
import { meetingsApi } from '../api'

function formatMs(ms: number): string {
  const totalSec = Math.floor(ms / 1000)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

interface TranscriptViewerProps {
  segments: TranscriptSegment[]
  meetingId: number
  onSegmentUpdated?: (seg: TranscriptSegment) => void
}

export function TranscriptViewer({ segments, meetingId, onSegmentUpdated }: TranscriptViewerProps) {
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editText, setEditText] = useState('')
  const [editSpeaker, setEditSpeaker] = useState('')
  const [saving, setSaving] = useState(false)

  if (segments.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-icon">📝</div>
        <div className="empty-title">No transcript yet</div>
        <div className="empty-desc">Start recording to see live transcription here.</div>
      </div>
    )
  }

  async function handleSave(seg: TranscriptSegment) {
    setSaving(true)
    try {
      const updated = await meetingsApi.editSegment(meetingId, seg.id, {
        original_text: editText,
        speaker_label: editSpeaker.trim() || seg.speaker_label,
      })
      onSegmentUpdated?.(updated)
      setEditingId(null)
    } catch {
      // show nothing on error — UI already shows saved state
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="transcript-container">
      {segments.map(seg => (
        <div
          key={seg.id}
          className={`transcript-segment ${seg.is_uncertain ? 'uncertain' : ''} ${seg.is_demo ? 'demo' : ''}`}
        >
          <div className="seg-meta">
            <span className="seg-speaker">{seg.speaker_label}</span>
            <span className="seg-time">{formatMs(seg.timestamp_ms)}</span>
            <LanguageBadge code={seg.detected_language} />
            {seg.is_uncertain && (
              <span className="seg-uncertain-marker" title="Low confidence — may be inaccurate">[?] Uncertain</span>
            )}
            {seg.is_demo && (
              <span className="status-badge demo" style={{ fontSize: '10px', padding: '2px 6px' }}>Demo</span>
            )}
            <button
              className="btn btn-ghost btn-sm"
              style={{ marginLeft: 'auto', fontSize: '11px' }}
              onClick={() => {
                setEditingId(seg.id)
                setEditText(seg.original_text)
                setEditSpeaker(seg.speaker_label)
              }}
            >
              ✏️ Edit
            </button>
          </div>

          {editingId === seg.id ? (
            <div>
              <input
                className="text-input"
                value={editSpeaker}
                onChange={e => setEditSpeaker(e.target.value)}
                placeholder="Speaker name"
                style={{ marginBottom: '8px', maxWidth: '240px' }}
              />
              <textarea
                className="text-input"
                value={editText}
                onChange={e => setEditText(e.target.value)}
                rows={3}
                style={{ marginBottom: '8px', resize: 'vertical' }}
              />
              <div className="flex gap-2">
                <button
                  className="btn btn-primary btn-sm"
                  disabled={saving}
                  onClick={() => handleSave(seg)}
                >
                  {saving ? 'Saving…' : 'Save'}
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => setEditingId(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="seg-original">{seg.original_text}</div>
          )}

          {seg.translation_en && seg.detected_language && !seg.detected_language.startsWith('en') && (
            <div className="seg-translation">
              <span className="seg-translation-label">EN</span>
              {seg.translation_en}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
