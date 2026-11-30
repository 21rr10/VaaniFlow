import React from 'react'
import type { RecorderStatus } from '../hooks/useSpeechRecognition'

interface StatusBarProps {
  status: RecorderStatus
  supported: boolean
  permissionDenied?: boolean
  error?: string | null
  elapsedMs?: number
}

function formatMs(ms: number): string {
  const totalSec = Math.floor(ms / 1000)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function StatusBar({ status, supported, permissionDenied, error, elapsedMs = 0 }: StatusBarProps) {
  if (status === 'idle') {
    return (
      <div className="recorder-status-bar">
        <span>🎙️</span>
        <span>Ready to record. {!supported && '(Web Speech API not available in this browser)'}</span>
      </div>
    )
  }

  if (status === 'requesting') {
    return (
      <div className="recorder-status-bar">
        <span>⏳</span>
        <span>Requesting microphone permission…</span>
      </div>
    )
  }

  if (status === 'live') {
    return (
      <div className="recorder-status-bar">
        <div className="waveform">
          {[1,2,3,4,5,6].map(i => <div key={i} className="waveform-bar" />)}
        </div>
        <span className="status-badge live">
          <span className="pulse-dot" />
          LIVE
        </span>
        <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '12px' }}>
          {formatMs(elapsedMs)}
        </span>
        <span style={{ marginLeft: 'auto', color: 'var(--text-3)', fontSize: '12px' }}>
          Recording in progress. Click Stop when done.
        </span>
      </div>
    )
  }

  if (status === 'demo') {
    return (
      <div className="info-banner warning" style={{ marginBottom: 0, marginTop: '14px' }}>
        <span>⚠️</span>
        <div>
          <strong>Demo Mode</strong> — Web Speech API is not available in this browser or context. 
          Showing scripted sample transcript. This is not live audio. 
          Use Chrome/Edge on HTTPS for live transcription.
        </div>
      </div>
    )
  }

  if (status === 'unavailable' || error) {
    return (
      <div className="info-banner error" style={{ marginBottom: 0, marginTop: '14px' }}>
        <span>🚫</span>
        <div>
          {permissionDenied
            ? 'Microphone permission denied. Please allow microphone access in your browser settings and try again.'
            : (error || 'Speech recognition unavailable.')}
        </div>
      </div>
    )
  }

  if (status === 'stopping') {
    return (
      <div className="recorder-status-bar">
        <span>⏹️</span>
        <span>Stopping recording…</span>
      </div>
    )
  }

  return null
}
