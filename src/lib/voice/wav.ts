// WAV in and out: 16-bit mono, what the phone records for /api/listen and what the voice models send back.

export function encodeWav(samples: Float32Array, rate: number): ArrayBuffer {
  const out = new DataView(new ArrayBuffer(44 + samples.length * 2))
  const ascii = (at: number, text: string) => [...text].forEach((ch, i) => out.setUint8(at + i, ch.charCodeAt(0)))
  ascii(0, 'RIFF')
  out.setUint32(4, 36 + samples.length * 2, true)
  ascii(8, 'WAVEfmt ')
  out.setUint32(16, 16, true)
  out.setUint16(20, 1, true) // PCM
  out.setUint16(22, 1, true)
  out.setUint32(24, rate, true)
  out.setUint32(28, rate * 2, true)
  out.setUint16(32, 2, true)
  out.setUint16(34, 16, true)
  ascii(36, 'data')
  out.setUint32(40, samples.length * 2, true)
  samples.forEach((s, i) => out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true))
  return out.buffer
}

export type Pcm = { samples: Int16Array; rate: number }

/** The samples of a 16-bit mono WAV, or null for anything else. */
export function decodeWav(bytes: Uint8Array): Pcm | null {
  if (bytes.length < 44) return null
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const tag = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4))
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return null
  let rate = 0
  for (let at = 12; at + 8 <= bytes.length; ) {
    const size = view.getUint32(at + 4, true)
    const body = at + 8
    if (tag(at) === 'fmt ') {
      if (body + 16 > bytes.length || view.getUint16(body, true) !== 1 || view.getUint16(body + 2, true) !== 1 || view.getUint16(body + 14, true) !== 16) return null
      rate = view.getUint32(body + 4, true)
    } else if (tag(at) === 'data') {
      if (!rate) return null
      // A streamed WAV doesn't know its length, and says 0 or far too much.
      const length = Math.min(size || Infinity, bytes.length - body) & ~1
      const samples = new Int16Array(length / 2)
      for (let i = 0; i < samples.length; i++) samples[i] = view.getInt16(body + i * 2, true)
      return samples.length ? { samples, rate } : null
    }
    at = body + size + (size & 1)
  }
  return null
}

/** Fewer samples a second, each the mean of those it stands for: speech needs no more than 16,000. */
export function downsample(samples: Float32Array, from: number, to: number): Float32Array {
  if (from <= to) return samples
  const ratio = from / to
  const out = new Float32Array(Math.floor(samples.length / ratio))
  for (let i = 0; i < out.length; i++) {
    const start = Math.floor(i * ratio)
    const end = Math.min(samples.length, Math.floor((i + 1) * ratio))
    let sum = 0
    for (let j = start; j < end; j++) sum += samples[j]
    out[i] = sum / (end - start)
  }
  return out
}
