import React, { useEffect, useState } from 'react'
import api, { searchApi, meetingsApi, slackApi } from '../api'
import type { Meeting } from '../api'
import { LanguageBadge, getLangColor } from '../components/LanguageBadge'

interface Stats {
  total_meetings: number
  total_segments: number
  total_slack_messages: number
  language_distribution: Record<string, number>
}

function StatusChip({ status }: { status: string }) {
  return <span className={`status-badge ${status}`}>{status.toUpperCase()}</span>
}

export function OverviewPage({ onNavigate }: { onNavigate: (p: any) => void }) {
  const [stats, setStats] = useState<Stats | null>(null)
  const [meetings, setMeetings] = useState<Meeting[]>([])
  const [slackStatus, setSlackStatus] = useState<any>(null)
  const [apiOk, setApiOk] = useState<boolean | null>(null)
  const [speechSupported] = useState(
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)
  )

  useEffect(() => {
    searchApi.stats().then(setStats).catch(() => {})
    meetingsApi.list().then(m => setMeetings(m.slice(0, 5))).catch(() => {})
    slackApi.status().then(setSlackStatus).catch(() => {})

    // Health check using the same configured API client
    api.get('/health', { timeout: 30000 })
      .then(r => setApiOk(r.status === 200))
      .catch(() => setApiOk(false))
  }, [])

  const topLangs = stats
    ? Object.entries(stats.language_distribution)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 6)
    : []

  const totalLangItems = topLangs.reduce((s, [, v]) => s + v, 0)

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">Overview</h1>
        <p className="page-subtitle">Recent activity and integration status across your workspace.</p>
      </div>

      {/* Stats */}
      <div className="grid-3 mb-4">
        <div className="stat-card">
          <div className="stat-label">Meetings</div>
          <div className="stat-value">{stats?.total_meetings ?? '—'}</div>
          <div className="stat-sub">recorded sessions</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Transcript Segments</div>
          <div className="stat-value">{stats?.total_segments ?? '—'}</div>
          <div className="stat-sub">across all meetings</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Slack Messages</div>
          <div className="stat-value">{stats?.total_slack_messages ?? '—'}</div>
          <div className="stat-sub">demo workspace (no DMs)</div>
        </div>
      </div>

      <div className="grid-2 mb-4">
        {/* Recent Meetings */}
        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <div style={{ fontWeight: 600, fontSize: '14px' }}>Recent Meetings</div>
            <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('meetings')}>View all →</button>
          </div>
          {meetings.length === 0 && (
            <div className="text-muted text-sm">No meetings recorded yet.</div>
          )}
          {meetings.map(m => (
            <div key={m.id} className="flex items-center justify-between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
              <div>
                <div style={{ fontSize: '13.5px', fontWeight: 500 }}>{m.title}</div>
                <div className="text-muted text-sm">{new Date(m.started_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
              </div>
              <StatusChip status={m.status} />
            </div>
          ))}
        </div>

        {/* Language Distribution */}
        <div className="card">
          <div style={{ fontWeight: 600, fontSize: '14px', marginBottom: '14px' }}>Language Distribution</div>
          {topLangs.length === 0 && <div className="text-muted text-sm">No data yet.</div>}
          {topLangs.map(([code, count]) => {
            const pct = totalLangItems > 0 ? (count / totalLangItems) * 100 : 0
            const color = getLangColor(code)
            return (
              <div key={code} style={{ marginBottom: '10px' }}>
                <div className="flex items-center justify-between mb-2" style={{ marginBottom: '4px' }}>
                  <div className="flex items-center gap-2">
                    <LanguageBadge code={code} />
                    <span style={{ fontSize: '12px', color: 'var(--text-2)' }}>{code}</span>
                  </div>
                  <span style={{ fontSize: '12px', color: 'var(--text-3)' }}>{count}</span>
                </div>
                <div style={{ background: 'var(--bg-4)', borderRadius: '4px', height: '5px' }}>
                  <div style={{ background: color, borderRadius: '4px', height: '100%', width: `${pct}%`, transition: 'width 0.5s ease' }} />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Integration Status */}
      <div className="card">
        <div style={{ fontWeight: 600, fontSize: '14px', marginBottom: '4px' }}>Integration Status</div>
        <div className="text-muted text-sm mb-3">No secret keys required to run this prototype.</div>

        <div className="integration-row">
          <div>
            <div className="integration-name">Backend API</div>
            <div className="integration-desc">FastAPI + SQLite — local persistence</div>
          </div>
          <span className={`status-badge ${apiOk === null ? 'processing' : apiOk ? 'live' : 'error'}`}>
            {apiOk === null ? 'Checking…' : apiOk ? '✓ Connected' : '✗ Offline'}
          </span>
        </div>

        <div className="integration-row">
          <div>
            <div className="integration-name">Web Speech API</div>
            <div className="integration-desc">Browser-native STT — no key required</div>
          </div>
          <span className={`status-badge ${speechSupported ? 'live' : 'demo'}`}>
            {speechSupported ? '✓ Available' : '⚠ Demo Mode'}
          </span>
        </div>

        <div className="integration-row">
          <div>
            <div className="integration-name">Translation (MyMemory)</div>
            <div className="integration-desc">Free tier — 22 Indian languages, no key</div>
          </div>
          <span className="status-badge live">✓ Available</span>
        </div>

        <div className="integration-row">
          <div>
            <div className="integration-name">Slack Workspace</div>
            <div className="integration-desc">{slackStatus?.note || 'Demo workspace — not connected to real Slack'}</div>
          </div>
          <span className="status-badge demo">Demo Only</span>
        </div>

        <div className="integration-row">
          <div>
            <div className="integration-name">Wispr Flow API</div>
            <div className="integration-desc">Integration hook ready — set WISPR_FLOW_API_KEY in .env to enable</div>
          </div>
          <span className="status-badge completed">Hook Ready</span>
        </div>

        <div className="integration-row">
          <div>
            <div className="integration-name">OpenAI Whisper</div>
            <div className="integration-desc">Set OPENAI_API_KEY in .env to enable enhanced transcription</div>
          </div>
          <span className="status-badge completed">Key Not Set</span>
        </div>
      </div>
    </div>
  )
}
