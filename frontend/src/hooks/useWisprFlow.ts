/**
 * useWisprFlow — Wispr Flow Integration Hook (Stub)
 * 
 * This is a prepared integration hook for the Wispr Flow API.
 * Currently returns a no-op implementation.
 * 
 * To activate:
 * 1. Set VITE_WISPR_FLOW_API_KEY in your .env file
 * 2. Install the Wispr Flow SDK when available
 * 3. Replace the stub implementation with actual SDK calls
 * 
 * API surface designed based on Wispr Flow documentation:
 * https://wisprflow.com/api
 * 
 * Integration points:
 * - Voice capture: replace useSpeechRecognition with Wispr Flow's
 *   voice stream API for superior Indian language support
 * - Translation: set TRANSLATION_PROVIDER=wispr_flow in backend .env
 *   to route translation through Wispr Flow's translation engine
 */

import { useState, useCallback } from 'react'

export interface WisprFlowConfig {
  apiKey: string
  language?: string
  workspace?: string
}

export interface WisprFlowStatus {
  connected: boolean
  apiKeySet: boolean
  error: string | null
}

const API_KEY = import.meta.env.VITE_WISPR_FLOW_API_KEY || ''

export function useWisprFlow(): {
  status: WisprFlowStatus
  startCapture: (lang: string) => void
  stopCapture: () => void
} {
  const [status] = useState<WisprFlowStatus>({
    connected: false,
    apiKeySet: !!API_KEY,
    error: API_KEY
      ? null
      : 'VITE_WISPR_FLOW_API_KEY not set — using Web Speech API fallback',
  })

  const startCapture = useCallback((lang: string) => {
    if (!API_KEY) {
      console.info(
        '[VaaniFlow] Wispr Flow API key not set. ' +
        'Set VITE_WISPR_FLOW_API_KEY to enable Wispr Flow voice capture. ' +
        'Using Web Speech API fallback.'
      )
      return
    }
    // TODO: Initialize Wispr Flow SDK and start capture
    // wisprFlow.startCapture({ language: lang, apiKey: API_KEY })
    console.info('[VaaniFlow] Wispr Flow integration ready — SDK call goes here')
  }, [])

  const stopCapture = useCallback(() => {
    if (!API_KEY) return
    // TODO: Stop Wispr Flow SDK capture
    // wisprFlow.stopCapture()
  }, [])

  return { status, startCapture, stopCapture }
}
