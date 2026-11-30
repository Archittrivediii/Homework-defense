import { accessToken } from './lib/supabase'
import type {
  AnswerRequest,
  AssignmentDetail,
  AssignmentPublic,
  AssignmentSummary,
  Progress,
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

async function request<T>(
  path: string,
  init: RequestInit = {},
  retries = 1,
  /** Teacher endpoints send the Supabase access token; student endpoints never do. */
  asTeacher = false,
): Promise<T> {
  const headers: Record<string, string> = {}
  if (init.body instanceof Blob) headers['Content-Type'] = init.body.type || 'application/octet-stream'
  else if (init.body) headers['Content-Type'] = 'application/json'
  if (asTeacher) {
    const token = await accessToken()
    if (token) headers.Authorization = `Bearer ${token}`
  }
  for (let attempt = 0; ; attempt++) {
    let res: Response
    try {
      res = await fetch(BASE + path, { ...init, headers })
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
    if (res.status === 401) throw new ApiError(detail, 401, false)
    // The backend already retried Gemini once, so 502 goes straight to the user's Retry button.
    if (res.status >= 500 && res.status !== 502 && attempt < retries) {
      await sleep(800)
      continue
    }
    throw new ApiError(detail, res.status, res.status >= 500)
  }
}

export const api = {
  // ---- student: no sign-in; the random session id is the student's key
  getPublicAssignment: (code: string) =>
    request<AssignmentPublic>(`/assignments/public/${encodeURIComponent(code)}`),
  createSession: (assignmentCode: string, student_name: string, submission_text: string) =>
    request<CreateSessionResponse>('/sessions', {
      method: 'POST',
      body: JSON.stringify({ assignment_code: assignmentCode, student_name, submission_text }),
    }),
  getProgress: (sessionId: string) =>
    request<Progress>(`/sessions/${encodeURIComponent(sessionId)}/progress`),
  submitAnswer: (sessionId: string, body: AnswerRequest) =>
    request<Score>(`/sessions/${encodeURIComponent(sessionId)}/answers`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  /** Send a WAV recording; the backend transcribes it with Wispr Flow. Not retried here:
   *  the voice hook keeps the audio and offers its own Retry. */
  transcribe: (sessionId: string, questionId: string, wav: Blob, lang: VoiceLang) =>
    request<TranscribeResponse>(
      `/sessions/${encodeURIComponent(sessionId)}/questions/${encodeURIComponent(questionId)}/transcribe?lang=${lang}`,
      { method: 'POST', body: wav },
      0,
    ),
  getConfig: () => request<{ transcriber: 'wispr' | 'gemini' | 'none' }>('/config'),

  // ---- teacher: signed in with Supabase Auth
  getReport: (sessionId: string) =>
    request<Report>(`/sessions/${encodeURIComponent(sessionId)}/report`, {}, 1, true),
  listSessions: () => request<SessionSummary[]>('/sessions', {}, 1, true),
  deleteSession: (sessionId: string) =>
    request<void>(`/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' }, 1, true),
  listAssignments: () => request<AssignmentSummary[]>('/assignments', {}, 1, true),
  createAssignment: (title: string, question: string) =>
    request<AssignmentSummary>(
      '/assignments',
      { method: 'POST', body: JSON.stringify({ title, question }) },
      0,
      true,
    ),
  loadDemo: () => request<AssignmentSummary>('/assignments/demo', { method: 'POST' }, 0, true),
  getAssignment: (id: string) =>
    request<AssignmentDetail>(`/assignments/${encodeURIComponent(id)}`, {}, 1, true),
  deleteAssignment: (id: string) =>
    request<void>(`/assignments/${encodeURIComponent(id)}`, { method: 'DELETE' }, 1, true),
}
