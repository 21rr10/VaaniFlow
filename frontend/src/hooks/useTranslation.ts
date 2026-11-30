import { useState, useCallback } from 'react'
import { translateApi } from '../api'

interface UseTranslationResult {
  translate: (text: string, sourceLang: string) => Promise<string>
  loading: boolean
  error: string | null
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
      return result.translated_text || text
    } catch (e: any) {
      setError('Translation unavailable')
      return '[Translation unavailable]'
    } finally {
      setLoading(false)
    }
  }, [])

  return { translate, loading, error }
}
