import React, { useState } from 'react'
import './index.css'
import { Sidebar, type Page } from './components/Sidebar'
import { OverviewPage } from './pages/Overview'
import { MeetingsPage } from './pages/Meetings'
import { SlackPage } from './pages/Slack'
import { SearchPage } from './pages/Search'
import { ExtensionPage } from './pages/Extension'

export default function App() {
  const [page, setPage] = useState<Page>('overview')

  function navigate(p: Page) {
    setPage(p)
  }

  return (
    <div className="app-shell">
      <Sidebar activePage={page} onNavigate={navigate} />
      <main className="main-content">
        {page === 'overview' && <OverviewPage onNavigate={navigate} />}
        {page === 'meetings' && <MeetingsPage />}
        {page === 'slack' && <SlackPage />}
        {page === 'search' && <SearchPage onNavigate={navigate} />}
        {page === 'extension' && <ExtensionPage />}
      </main>
    </div>
  )
}
