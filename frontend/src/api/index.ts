import axios from 'axios'

const API_ENV = import.meta.env.VITE_API_URL as string | undefined
// In Docker, VITE_API_URL is empty — Nginx proxies /api to backend
// In local dev, VITE_API_URL=http://localhost:8000
const BASE_URL = API_ENV || ''

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
})

// ── Types ─────────────────────────────────────────────────────────────────────

export interface Meeting {
  id: number
  title: string
  started_at: string
  ended_at: string | null
  status: 'live' | 'demo' | 'processing' | 'completed'
  language_hint: string
}

export interface TranscriptSegment {
  id: number
  meeting_id: number
  speaker_label: string
  timestamp_ms: number
  original_text: string
  detected_language: string
  is_uncertain: boolean
  is_demo: boolean
  translation_en: string | null
}

export interface SlackMessage {
  id: number
  workspace: string
  channel: string
  channel_type: 'channel' | 'group'
  sender: string
  sent_at: string
  original_text: string
  detected_language: string
  translation_en: string | null
  is_demo: boolean
}

export interface SearchResult {
  source_type: 'meeting' | 'slack'
  source_id: number
  source_title: string
  date: string
  detected_language: string
  original_text: string
  translation_en: string | null
  speaker_or_sender: string
  is_demo: boolean
}

export interface Language {
  code: string
  name: string
}

// ── Meetings API ──────────────────────────────────────────────────────────────

export const meetingsApi = {
  list: () => api.get<Meeting[]>('/api/meetings/').then(r => r.data),
  create: (data: { title: string; language_hint: string; status: string }) =>
    api.post<Meeting>('/api/meetings/', data).then(r => r.data),
  get: (id: number) => api.get<Meeting>(`/api/meetings/${id}`).then(r => r.data),
  update: (id: number, data: Partial<Meeting>) =>
    api.patch<Meeting>(`/api/meetings/${id}`, data).then(r => r.data),
  delete: (id: number) => api.delete(`/api/meetings/${id}`).then(r => r.data),
  getSegments: (id: number) =>
    api.get<TranscriptSegment[]>(`/api/meetings/${id}/segments`).then(r => r.data),
  addSegment: (id: number, seg: Omit<TranscriptSegment, 'id'>) =>
    api.post<TranscriptSegment>(`/api/meetings/${id}/segments`, seg).then(r => r.data),
  editSegment: (meetingId: number, segId: number, data: Partial<TranscriptSegment>) =>
    api.patch<TranscriptSegment>(`/api/meetings/${meetingId}/segments/${segId}`, data).then(r => r.data),
  transcribeChunk: (wavBlob: Blob, language: string, meetingId = 0) => {
    const form = new FormData()
    form.append('file', wavBlob, 'chunk.wav')
    form.append('language', language)
    form.append('meeting_id', String(meetingId))
    return api.post<{ text: string; language: string; speaker_label?: string; provider: string; error?: string }>(
      '/api/meetings/transcribe',
      form,
      { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 20000 },
    ).then(r => r.data)
  },
}

// ── Slack API ─────────────────────────────────────────────────────────────────

export const slackApi = {
  messages: (params?: { channel?: string; channel_type?: string }) =>
    api.get<SlackMessage[]>('/api/slack/messages', { params }).then(r => r.data),
  channels: () => api.get<{ channel: string; channel_type: string; workspace: string }[]>('/api/slack/channels').then(r => r.data),
  status: () => api.get('/api/slack/status').then(r => r.data),
}

// ── Search API ────────────────────────────────────────────────────────────────

export const searchApi = {
  search: (q: string) => api.get<SearchResult[]>('/api/search/', { params: { q } }).then(r => r.data),
  stats: () => api.get('/api/search/stats').then(r => r.data),
}

// ── Translation API ───────────────────────────────────────────────────────────

export const translateApi = {
  translate: (text: string, source_lang: string, target_lang = 'en-IN') =>
    api.post('/api/translate/', { text, source_lang, target_lang }).then(r => r.data),
  languages: () => api.get<{ languages: Language[]; total: number }>('/api/translate/languages').then(r => r.data),
}

export default api
