import { useState, useCallback } from 'react'
import { translateApi } from '../api'

interface UseTranslationResult {
  translate: (text: string, sourceLang: string) => Promise<string>
  loading: boolean
  error: string | null
}

async function translateInBrowser(text: string, sourceLang: string): Promise<string | null> {
  const src = sourceLang.split('-')[0] || 'auto'
  try {
    const res = await fetch(
      `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(src)}&tl=en&dt=t&q=${encodeURIComponent(text)}`,
    )
    if (res.ok) {
      const data = await res.json()
      const translated = Array.isArray(data?.[0])
        ? data[0].map((part: any) => part?.[0] || '').join('').trim()
        : ''
      if (translated) return translated
    }
  } catch { /* fall through */ }

  try {
    const res = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(src)}|en`,
    )
    if (res.ok) {
      const data = await res.json()
      const translated = data?.responseData?.translatedText || ''
      if (translated && !translated.toUpperCase().includes('MYMEMORY WARNING')) {
        return translated
      }
    }
  } catch { /* fall through */ }

  return null
}

export function useTranslation(): UseTranslationResult {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const translate = useCallback(async (text: string, sourceLang: string): Promise<string> => {
    if (!text.trim() || sourceLang.startsWith('en')) return text
    setLoading(true)
    setError(null)
    try {
      const result = await translateApi.translate(text, sourceLang, 'en-IN')
      if (result.provider !== 'unavailable' && result.translated_text && result.translated_text !== '[Translation unavailable]') {
        return result.translated_text
      }
      const browserTranslated = await translateInBrowser(text, sourceLang)
      if (browserTranslated) return browserTranslated
      return '[Translation unavailable]'
    } catch {
      const browserTranslated = await translateInBrowser(text, sourceLang)
      if (browserTranslated) return browserTranslated
      setError('Translation unavailable')
      return '[Translation unavailable]'
    } finally {
      setLoading(false)
    }
  }, [])

  return { translate, loading, error }
}
