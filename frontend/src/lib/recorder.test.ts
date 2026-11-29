import { describe, expect, it } from 'vitest'
import { encodeWav, resample } from './recorder'

describe('WAV encoding for Wispr Flow', () => {
  it('writes a 16 kHz mono 16-bit PCM header', async () => {
    const blob = encodeWav(new Float32Array([0, 0.5, -0.5, 1, -1]), 16000)
    const buf = await new Promise<ArrayBuffer>((resolve) => {
      const r = new FileReader()
      r.onload = () => resolve(r.result as ArrayBuffer)
      r.readAsArrayBuffer(blob)
    })
    const v = new DataView(buf)
    const tag = (o: number) => String.fromCharCode(...[0, 1, 2, 3].map((i) => v.getUint8(o + i)))
    expect(tag(0)).toBe('RIFF')
    expect(tag(8)).toBe('WAVE')
    expect(v.getUint16(20, true)).toBe(1) // PCM
    expect(v.getUint16(22, true)).toBe(1) // mono
    expect(v.getUint32(24, true)).toBe(16000)
    expect(v.getUint16(34, true)).toBe(16) // bits
    expect(v.getUint32(40, true)).toBe(10) // 5 samples * 2 bytes
    expect(v.getInt16(44 + 3 * 2, true)).toBe(32767)
    expect(v.getInt16(44 + 4 * 2, true)).toBe(-32768)
    expect(blob.type).toBe('audio/wav')
  })

  it('downsamples 48 kHz to 16 kHz', () => {
    const out = resample(new Float32Array(48000).fill(0.25), 48000, 16000)
    expect(out.length).toBe(16000)
    expect(out[100]).toBeCloseTo(0.25)
  })
})
