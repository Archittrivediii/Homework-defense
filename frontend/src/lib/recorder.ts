// Records the microphone as 16 kHz mono 16-bit PCM WAV: the format the Wispr Flow API takes.
// (MediaRecorder only gives webm/ogg, so raw samples are captured and encoded here.)

export const TARGET_RATE = 16000

export type MicProblem = 'blocked' | 'no-device' | 'unsupported' | 'failed'

export class MicError extends Error {
  problem: MicProblem
  constructor(problem: MicProblem) {
    super(problem)
    this.problem = problem
  }
}

function toMicError(e: unknown): MicError {
  const name = (e as { name?: string })?.name
  if (name === 'NotAllowedError' || name === 'SecurityError') return new MicError('blocked')
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return new MicError('no-device')
  return new MicError('failed')
}

let sharedStream: MediaStream | null = null

/** Ask for mic permission once, early (on a click), so the first answer starts instantly. */
export async function getMicStream(): Promise<MediaStream> {
  if (sharedStream && sharedStream.getAudioTracks().some((t) => t.readyState === 'live'))
    return sharedStream
  if (!navigator.mediaDevices?.getUserMedia) throw new MicError('unsupported')
  try {
    sharedStream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    })
    return sharedStream
  } catch (e) {
    throw toMicError(e)
  }
}

export function releaseMic() {
  sharedStream?.getTracks().forEach((t) => t.stop())
  sharedStream = null
}

type AudioCtor = typeof AudioContext

export class Recorder {
  private ctx: AudioContext | null = null
  private node: ScriptProcessorNode | null = null
  private source: MediaStreamAudioSourceNode | null = null
  private chunks: Float32Array[] = []
  private rate = TARGET_RATE

  /** Called about 10 times a second with the input level, 0..1. */
  onLevel: (level: number) => void = () => {}

  get recording() {
    return this.ctx !== null
  }

  async start(): Promise<void> {
    if (this.ctx) return
    const stream = await getMicStream()
    const Ctor: AudioCtor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext: AudioCtor }).webkitAudioContext
    if (!Ctor) throw new MicError('unsupported')

    this.chunks = []
    let ctx: AudioContext
    let source: MediaStreamAudioSourceNode
    try {
      // Ask the browser to resample to 16 kHz for us (Chrome, Safari, Edge).
      ctx = new Ctor({ sampleRate: TARGET_RATE })
      source = ctx.createMediaStreamSource(stream)
    } catch {
      // Firefox refuses mixed sample rates: record at the device rate, resample on stop.
      ctx = new Ctor()
      source = ctx.createMediaStreamSource(stream)
    }
    this.rate = ctx.sampleRate
    const node = ctx.createScriptProcessor(4096, 1, 1)
    node.onaudioprocess = (e) => {
      const data = e.inputBuffer.getChannelData(0)
      this.chunks.push(new Float32Array(data))
      let sum = 0
      for (let i = 0; i < data.length; i++) sum += data[i] * data[i]
      this.onLevel(Math.min(1, Math.sqrt(sum / data.length) * 4))
    }
    source.connect(node)
    node.connect(ctx.destination) // required for processing to run; output stays silent
    if (ctx.state === 'suspended') await ctx.resume()
    this.ctx = ctx
    this.node = node
    this.source = source
  }

  /** Stop and return the WAV plus its duration. */
  async stop(): Promise<{ wav: Blob; ms: number }> {
    const ctx = this.ctx
    this.teardown()
    if (ctx) await ctx.close().catch(() => {})
    const samples = resample(concat(this.chunks), this.rate, TARGET_RATE)
    this.chunks = []
    this.onLevel(0)
    return { wav: encodeWav(samples, TARGET_RATE), ms: Math.round((samples.length / TARGET_RATE) * 1000) }
  }

  cancel() {
    const ctx = this.ctx
    this.teardown()
    ctx?.close().catch(() => {})
    this.chunks = []
  }

  private teardown() {
    this.node?.disconnect()
    this.source?.disconnect()
    if (this.node) this.node.onaudioprocess = null
    this.node = null
    this.source = null
    this.ctx = null
  }
}

function concat(chunks: Float32Array[]): Float32Array {
  const out = new Float32Array(chunks.reduce((n, c) => n + c.length, 0))
  let o = 0
  for (const c of chunks) {
    out.set(c, o)
    o += c.length
  }
  return out
}

/** Average-based downsampling; good enough for speech. */
export function resample(input: Float32Array, from: number, to: number): Float32Array {
  if (from === to) return input
  const ratio = from / to
  const out = new Float32Array(Math.floor(input.length / ratio))
  for (let i = 0; i < out.length; i++) {
    const start = Math.floor(i * ratio)
    const end = Math.min(input.length, Math.floor((i + 1) * ratio))
    let sum = 0
    for (let j = start; j < end; j++) sum += input[j]
    out[i] = end > start ? sum / (end - start) : 0
  }
  return out
}

/** 16-bit PCM mono WAV. */
export function encodeWav(samples: Float32Array, rate: number): Blob {
  const buf = new ArrayBuffer(44 + samples.length * 2)
  const v = new DataView(buf)
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  str(0, 'RIFF')
  v.setUint32(4, 36 + samples.length * 2, true)
  str(8, 'WAVE')
  str(12, 'fmt ')
  v.setUint32(16, 16, true) // PCM chunk size
  v.setUint16(20, 1, true) // PCM
  v.setUint16(22, 1, true) // mono
  v.setUint32(24, rate, true)
  v.setUint32(28, rate * 2, true) // byte rate
  v.setUint16(32, 2, true) // block align
  v.setUint16(34, 16, true) // bits per sample
  str(36, 'data')
  v.setUint32(40, samples.length * 2, true)
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true)
  }
  return new Blob([buf], { type: 'audio/wav' })
}
