import React from 'react'

const EXTENSION_REPO_URL = 'https://github.com/21rr10/VaaniFlow/tree/main/extension'

export function ExtensionPage() {
  return (
    <div className="page">
      <div className="page-header flex items-center justify-between">
        <div>
          <h1 className="page-title">VaaniFlow Chrome Extension</h1>
          <p className="page-subtitle">
            Transcribe any live Google Meet, Zoom Web, or browser call with one click.
          </p>
        </div>
        <a
          href={EXTENSION_REPO_URL}
          target="_blank"
          rel="noreferrer"
          className="btn btn-primary"
          style={{ textDecoration: 'none' }}
        >
          Try out the Extension ↗
        </a>
      </div>

      <div className="card mb-4">
        <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '8px' }}>
          How to Install (Developer Mode)
        </h2>
        <p className="text-muted" style={{ marginBottom: '16px' }}>
          The extension captures audio directly from your active meeting tab, detects speakers,
          translates to English, and saves every transcript straight to your VaaniFlow dashboard.
        </p>

        <ol style={{ paddingLeft: '20px', lineHeight: '1.9', color: 'var(--text-2)' }}>
          <li>
            Clone or download the{' '}
            <a
              href={EXTENSION_REPO_URL}
              target="_blank"
              rel="noreferrer"
              style={{ color: 'var(--accent)', fontWeight: 600 }}
            >
              extension/
            </a>{' '}
            folder from GitHub.
          </li>
          <li>
            Open <code>chrome://extensions</code> in Chrome or Edge and enable{' '}
            <strong>Developer mode</strong> (top right).
          </li>
          <li>
            Click <strong>Load unpacked</strong> and select the <code>extension/</code> folder.
          </li>
          <li>
            Join any meeting in a browser tab, click the <strong>VaaniFlow</strong> extension
            icon, choose your language, and press <strong>Start Transcribing Tab</strong>.
          </li>
        </ol>
      </div>
    </div>
  )
}
