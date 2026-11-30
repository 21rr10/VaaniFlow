import React from 'react'

type LangCode = string

const LANG_LABELS: Record<string, { short: string; color: string }> = {
  'hi-IN':  { short: 'HI',  color: '#f97316' },
  'en-IN':  { short: 'EN',  color: '#3b82f6' },
  'ta-IN':  { short: 'TA',  color: '#8b5cf6' },
  'te-IN':  { short: 'TE',  color: '#06b6d4' },
  'mr-IN':  { short: 'MR',  color: '#ec4899' },
  'bn-IN':  { short: 'BN',  color: '#10b981' },
  'pa-IN':  { short: 'PA',  color: '#f59e0b' },
  'ml-IN':  { short: 'ML',  color: '#6366f1' },
  'gu-IN':  { short: 'GU',  color: '#14b8a6' },
  'kn-IN':  { short: 'KN',  color: '#a855f7' },
  'or-IN':  { short: 'OR',  color: '#f43f5e' },
  'ur-IN':  { short: 'UR',  color: '#84cc16' },
  'as-IN':  { short: 'AS',  color: '#06b6d4' },
  'sa-IN':  { short: 'SA',  color: '#d97706' },
  'ne-IN':  { short: 'NE',  color: '#7c3aed' },
}

interface LanguageBadgeProps {
  code: LangCode
  showFull?: boolean
}

export function LanguageBadge({ code, showFull }: LanguageBadgeProps) {
  const info = LANG_LABELS[code] || { short: code.split('-')[0].toUpperCase(), color: '#64748b' }
  return (
    <span
      className="lang-badge"
      style={{
        background: `${info.color}18`,
        color: info.color,
        border: `1px solid ${info.color}35`,
      }}
      title={code}
    >
      {info.short}
    </span>
  )
}

export function getLangColor(code: string): string {
  return LANG_LABELS[code]?.color || '#64748b'
}
