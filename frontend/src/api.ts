import type {
  AnswerRequest,
  CreateSessionResponse,
  Report,
  Score,
  SessionSummary,
  TranscribeResponse,
  VoiceLang,
} from './types'

const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8000'

export class ApiError extends Error {
  status: number
  /** True for network failures, 5xx and 429: the user can press Retry. */
  retryable: boolean
  constructor(message: string, status: number, retryable: boolean) {
    super(message)
    this.status = status
    this.retryable = retryable
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function request<T>(path: string, init: RequestInit = {}, retries = 1): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    let res: Response
    try {
      res = await fetch(BASE + path, {
        ...init,
        headers:
          init.body instanceof Blob
            ? { 'Content-Type': init.body.type || 'application/octet-stream' }
            : init.body
              ? { 'Content-Type': 'application/json' }
              : undefined,
      })
    } catch {
      if (attempt < retries) {
        await sleep(800)
        continue
      }
      throw new ApiError('Cannot reach the server. Check your connection and retry.', 0, true)
    }

    if (res.ok) return (res.status === 204 ? undefined : await res.json()) as T

    let detail = `Request failed (${res.status})`
    try {
      const body = await res.json()
      if (typeof body.detail === 'string') detail = body.detail
      else if (Array.isArray(body.detail)) detail = 'Please check what you entered.'
    } catch {
      /* not JSON */
    }
    if (res.status === 429) throw new ApiError(detail, 429, true)
    // The backend already retried Gemini once, so 502 goes straight to the user's Retry button.
    if (res.status >= 500 && res.status !== 502 && attempt < retries) {
      await sleep(800)
      continue
    }
    throw new ApiError(detail, res.status, res.status >= 500)
  }
}

export const api = {
  createSession: (student_name: string, submission_text: string) =>
    request<CreateSessionResponse>('/sessions', {
      method: 'POST',
      body: JSON.stringify({ student_name, submission_text }),
    }),
  submitAnswer: (sessionId: string, body: AnswerRequest) =>
    request<Score>(`/sessions/${encodeURIComponent(sessionId)}/answers`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getReport: (sessionId: string) => request<Report>(`/sessions/${encodeURIComponent(sessionId)}/report`),
  /** Send a WAV recording; the backend transcribes it with Wispr Flow. Not retried here:
   *  the voice hook keeps the audio and offers its own Retry. */
  transcribe: (sessionId: string, questionId: string, wav: Blob, lang: VoiceLang) =>
    request<TranscribeResponse>(
      `/sessions/${encodeURIComponent(sessionId)}/questions/${encodeURIComponent(questionId)}/transcribe?lang=${lang}`,
      { method: 'POST', body: wav },
      0,
    ),
  getConfig: () => request<{ transcriber: 'wispr' | 'gemini' | 'none' }>('/config'),
  listSessions: () => request<SessionSummary[]>('/sessions'),
  deleteSession: (sessionId: string) =>
    request<void>(`/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' }),
}
