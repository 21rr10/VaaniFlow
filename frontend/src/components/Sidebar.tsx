import React from 'react'

export type Page = 'overview' | 'meetings' | 'slack' | 'search' | 'extension'

interface SidebarProps {
  activePage: Page
  onNavigate: (page: Page) => void
}

const NAV_ITEMS: { id: Page; icon: string; label: string }[] = [
  { id: 'overview', icon: '◉', label: 'Overview' },
  { id: 'meetings', icon: '🎙️', label: 'Meetings' },
  { id: 'slack', icon: '💬', label: 'Slack' },
  { id: 'search', icon: '🔍', label: 'Search' },
]

export function Sidebar({ activePage, onNavigate }: SidebarProps) {
  return (
    <nav className="sidebar">
      <div className="sidebar-logo">
        <div className="sidebar-logo-mark">
          <div className="logo-icon">🎙</div>
          <div>
            <div className="logo-text">VaaniFlow</div>
            <div className="logo-sub">Multilingual Workplace</div>
          </div>
        </div>
      </div>

      <div className="sidebar-nav">
        <div className="nav-label">Workspace</div>
        {NAV_ITEMS.map(item => (
          <button
            key={item.id}
            className={`nav-item ${activePage === item.id ? 'active' : ''}`}
            onClick={() => onNavigate(item.id)}
          >
            <span className="nav-icon">{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      <div className="sidebar-footer">
        <button
          className={`nav-item ${activePage === 'extension' ? 'active' : ''}`}
          style={{ width: '100%', marginBottom: '10px', justifyContent: 'flex-start' }}
          onClick={() => onNavigate('extension')}
        >
          <span className="nav-icon">🧩</span>
          <span>Try out the Extension</span>
        </button>
        <div className="demo-badge">
          <span>⚡</span>
          Prototype
        </div>
        <div style={{ fontSize: '11px', color: 'var(--text-3)', marginTop: '8px', lineHeight: '1.4' }}>
          No secret keys required.<br/>
          Wispr Flow hook ready.
        </div>
      </div>
    </nav>
  )
}
