import React, { useEffect, useState } from 'react'
import { slackApi } from '../api'
import type { SlackMessage } from '../api'
import { LanguageBadge } from '../components/LanguageBadge'

interface Channel {
  channel: string
  channel_type: 'channel' | 'group'
  workspace: string
}

function SlackMsgCard({ msg }: { msg: SlackMessage }) {
  const [showTranslation, setShowTranslation] = useState(false)
  return (
    <div className="slack-msg">
      <div className="slack-msg-meta">
        <span className="slack-sender">{msg.sender}</span>
        <span className="slack-channel">{msg.channel}</span>
        <LanguageBadge code={msg.detected_language} />
        {msg.is_demo && (
          <span className="status-badge demo" style={{ fontSize: '10px', padding: '2px 6px' }}>Demo</span>
        )}
        <span className="slack-time">
          {new Date(msg.sent_at).toLocaleString('en-IN', { 
            day: 'numeric', month: 'short',
            hour: '2-digit', minute: '2-digit'
          })}
        </span>
      </div>
      <div className="slack-original">{msg.original_text}</div>
      {msg.translation_en && !msg.detected_language.startsWith('en') && (
        <>
          <button
            className="btn btn-ghost btn-sm"
            style={{ marginTop: '8px', fontSize: '11px' }}
            onClick={() => setShowTranslation(!showTranslation)}
          >
            {showTranslation ? 'Hide' : 'Show'} Translation
          </button>
          {showTranslation && (
            <div className="slack-translation">
              <span style={{ fontSize: '10px', color: 'var(--text-3)', fontWeight: 600, letterSpacing: '0.5px', textTransform: 'uppercase', fontStyle: 'normal' }}>EN</span>
              {' '}{msg.translation_en}
            </div>
          )}
        </>
      )}
    </div>
  )
}

export function SlackPage() {
  const [channels, setChannels] = useState<Channel[]>([])
  const [messages, setMessages] = useState<SlackMessage[]>([])
  const [activeChannel, setActiveChannel] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setLoading(true)
    Promise.all([slackApi.channels(), slackApi.messages()])
      .then(([chs, msgs]) => {
        setChannels(chs as Channel[])
        setMessages(msgs)
      })
      .catch(() => setError('Could not load Slack demo data.'))
      .finally(() => setLoading(false))
  }, [])

  const filtered = activeChannel
    ? messages.filter(m => m.channel === activeChannel)
    : messages

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">Slack</h1>
        <p className="page-subtitle">Multilingual team and group conversations.</p>
      </div>

      <div className="info-banner warning">
        <span>⚠️</span>
        <div>
          <strong>Demo Workspace</strong> — Not connected to real Slack. 
          No messages are sent, edited, or read from any real workspace. 
          One-to-one DMs are excluded from this view by design.
          Set <code style={{ background: 'rgba(0,0,0,0.3)', padding: '1px 5px', borderRadius: '3px' }}>SLACK_BOT_TOKEN</code> in .env to enable real Slack integration.
        </div>
      </div>

      {error && <div className="info-banner error"><span>⚠️</span>{error}</div>}

      {/* Channel tabs */}
      <div className="channel-tabs">
        <button
          className={`channel-tab ${activeChannel === null ? 'active' : ''}`}
          onClick={() => setActiveChannel(null)}
        >
          All
        </button>
        {channels.map(ch => (
          <button
            key={ch.channel}
            className={`channel-tab ${activeChannel === ch.channel ? 'active' : ''}`}
            onClick={() => setActiveChannel(ch.channel)}
          >
            {ch.channel_type === 'group' ? '👥 ' : '#'}{ch.channel.replace('Group: ', '')}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-muted text-sm" style={{ padding: '24px 0' }}>Loading messages…</div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">💬</div>
          <div className="empty-title">No messages</div>
          <div className="empty-desc">Select a different channel or check the API connection.</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {filtered.map(msg => (
            <SlackMsgCard key={msg.id} msg={msg} />
          ))}
        </div>
      )}

      {/* Future integration note */}
      <div className="card" style={{ marginTop: '24px' }}>
        <div style={{ fontWeight: 600, fontSize: '13px', marginBottom: '8px', color: 'var(--text-2)' }}>
          🔗 Wispr Flow + Real Slack Integration
        </div>
        <div className="text-muted text-sm" style={{ lineHeight: '1.7' }}>
          This prototype uses demo data. To connect a real Slack workspace:<br/>
          1. Set <code style={{ background: 'var(--bg-4)', padding: '1px 4px', borderRadius: '3px' }}>SLACK_BOT_TOKEN</code> in your <code style={{ background: 'var(--bg-4)', padding: '1px 4px', borderRadius: '3px' }}>.env</code> file.<br/>
          2. Set <code style={{ background: 'var(--bg-4)', padding: '1px 4px', borderRadius: '3px' }}>WISPR_FLOW_API_KEY</code> to enable Wispr Flow voice capture in Slack channels.<br/>
          3. The backend <code style={{ background: 'var(--bg-4)', padding: '1px 4px', borderRadius: '3px' }}>routes/slack_demo.py</code> includes the integration hook.
        </div>
      </div>
    </div>
  )
}
