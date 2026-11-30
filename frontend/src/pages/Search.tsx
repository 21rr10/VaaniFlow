import React, { useState } from 'react'
import { searchApi } from '../api'
import type { SearchResult } from '../api'
import { LanguageBadge } from '../components/LanguageBadge'

export function SearchPage({ onNavigate }: { onNavigate: (page: any, id?: number) => void }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSearch() {
    if (!query.trim()) return
    setLoading(true)
    setError(null)
    setSearched(true)
    try {
      const res = await searchApi.search(query.trim())
      setResults(res)
    } catch {
      setError('Search failed — is the API running?')
      setResults([])
    } finally {
      setLoading(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') handleSearch()
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">Unified Search</h1>
        <p className="page-subtitle">
          Search across meeting transcripts and Slack group conversations. One-to-one DMs excluded.
        </p>
      </div>

      <div className="search-bar">
        <input
          id="search-input"
          className="search-input"
          placeholder="Search in Hindi, English, Tamil, Telugu… e.g. deployment, Q4, meeting"
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          autoFocus
        />
        <button
          id="search-btn"
          className="btn btn-primary"
          onClick={handleSearch}
          disabled={loading || !query.trim()}
        >
          {loading ? '…' : '🔍 Search'}
        </button>
      </div>

      {error && <div className="info-banner error"><span>⚠️</span>{error}</div>}

      {searched && !loading && results.length === 0 && (
        <div className="empty-state">
          <div className="empty-icon">🔍</div>
          <div className="empty-title">No results found</div>
          <div className="empty-desc">Try searching in a different language or use a different keyword.</div>
        </div>
      )}

      {results.length > 0 && (
        <div style={{ marginBottom: '12px', fontSize: '12px', color: 'var(--text-3)' }}>
          {results.length} result{results.length !== 1 ? 's' : ''} for "<strong style={{ color: 'var(--text-2)' }}>{query}</strong>"
        </div>
      )}

      {results.map((r, idx) => (
        <div
          key={idx}
          className="search-result"
          onClick={() => onNavigate(r.source_type === 'meeting' ? 'meetings' : 'slack', r.source_id)}
        >
          <div className="search-result-meta">
            <span className="source-chip">
              {r.source_type === 'meeting' ? '🎙️' : '💬'}
              {r.source_type === 'meeting' ? 'Meeting' : 'Slack'}
            </span>
            <LanguageBadge code={r.detected_language} />
            <span style={{ fontWeight: 600, fontSize: '13px', color: 'var(--text)' }}>{r.source_title}</span>
            {r.is_demo && (
              <span className="status-badge demo" style={{ fontSize: '10px', padding: '2px 6px' }}>Demo</span>
            )}
            <span className="text-muted text-sm" style={{ marginLeft: 'auto' }}>
              {new Date(r.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
            </span>
          </div>

          <div style={{ fontSize: '13px', color: 'var(--text-2)', marginBottom: '4px' }}>
            <span style={{ color: 'var(--accent)', fontWeight: 500 }}>{r.speaker_or_sender}</span>
          </div>

          <div style={{ fontSize: '14px', color: 'var(--text)', lineHeight: 1.6 }}>
            {r.original_text}
          </div>

          {r.translation_en && !r.detected_language.startsWith('en') && (
            <div style={{ fontSize: '12.5px', color: 'var(--text-3)', fontStyle: 'italic', marginTop: '6px' }}>
              <span style={{ fontStyle: 'normal', fontWeight: 600, fontSize: '10px', color: 'var(--text-3)', textTransform: 'uppercase', marginRight: '5px' }}>EN</span>
              {r.translation_en}
            </div>
          )}

          <div style={{ fontSize: '11px', color: 'var(--accent)', marginTop: '8px' }}>
            Click to open source →
          </div>
        </div>
      ))}

      {!searched && (
        <div className="card" style={{ marginTop: '8px' }}>
          <div style={{ fontWeight: 600, fontSize: '13px', marginBottom: '10px' }}>Try searching for:</div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {['deployment', 'Q4', 'target', 'Chennai', 'HR', 'meeting', 'leave policy', 'design'].map(s => (
              <button
                key={s}
                className="channel-tab"
                onClick={() => { setQuery(s); }}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
