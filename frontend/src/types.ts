export type QuestionType = 'why_this_choice' | 'counterfactual' | 'modify' | 'other'
export type Verdict = 'consistent' | 'partial' | 'cant_explain'
export type OverallStatus = 'needs_conversation' | 'recommend_follow_up' | 'looks_consistent'
export type InputSource = 'spoken' | 'spoken_edited' | 'typed'
export type Transcriber = 'wispr' | 'gemini'
/** 'auto' or a language code from lib/languages.ts */
export type VoiceLang = string

export interface Question {
  id: string
  position: number
  type: QuestionType
  text: string
}

export interface CreateSessionResponse {
  session_id: string
  questions: Question[]
}

export interface AnswerRequest {
  question_id: string
  answer_text: string
  first_word_ms: number | null
  total_ms: number | null
}

export interface Score {
  verdict: Verdict
  evidence_from_answer: string
  evidence_from_submission: string
  follow_up_question: string
  needs_review: boolean
}

export interface TranscribeResponse {
  text: string
  engine: Transcriber
  detected_language: string | null
  audio_ms: number
  transcribe_ms: number
}

export interface ReportAnswer {
  question: Question
  answer_text: string | null
  first_word_ms: number | null
  total_ms: number | null
  verdict: Verdict | null
  evidence_from_answer: string | null
  evidence_from_submission: string | null
  follow_up_question: string | null
  needs_review: boolean
  input_source: InputSource | null
  transcriber: Transcriber | null
  detected_language: string | null
  /** Language the student answered in, and the English translation for the teacher. */
  answer_language: string | null
  answer_text_en: string | null
  evidence_from_answer_en: string | null
}

export interface Report {
  session_id: string
  assignment_id: string | null
  assignment_title: string | null
  assignment_question: string | null
  student_name: string
  submission_text: string
  created_at: string
  overall_status: OverallStatus | null
  answers: ReportAnswer[]
}

export interface SessionSummary {
  session_id: string
  student_name: string
  created_at: string
  overall_status: OverallStatus | null
  assignment_title: string | null
  spoken_answers: number
  answered: number
}

export interface Progress {
  session_id: string
  assignment_title: string | null
  questions: Question[]
  answered_question_ids: string[]
}

export interface AssignmentPublic {
  title: string
  /** The task the teacher set; may be empty. */
  question: string
  teacher_name: string
}

export interface AssignmentSummary {
  id: string
  title: string
  question: string
  code: string
  created_at: string
  total: number
  needs_conversation: number
  recommend_follow_up: number
  looks_consistent: number
  in_progress: number
}

export interface AssignmentDetail extends AssignmentSummary {
  sessions: SessionSummary[]
}
