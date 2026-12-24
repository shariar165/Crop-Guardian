import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { endpointer, rmsOf } from '@/lib/voice/endpoint'
import { joinResults } from '@/lib/voice/hear'
import { decodeWav, downsample, encodeWav } from '@/lib/voice/wav'

// Blocks of 85 ms, as the phone gives them; returns when it answered, in ms.
function run(levels: [rms: number, ms: number][]): [string, number] {
  const hear = endpointer()
  let at = 0
  for (const [rms, ms] of levels) {
    for (let t = 0; t < ms; t += 85) {
      at += 85
      const state = hear(rms, 85)
      if (state !== 'listening') return [state, at]
    }
  }
  return ['listening', at]
}

describe('endpointer', () => {
  it('ends the turn soon after the farmer stops, not in a breath between words', () => {
    const [state, at] = run([[0.003, 600], [0.12, 900], [0.004, 700], [0.1, 800], [0.003, 3000]])
    assert.equal(state, 'spoken')
    assert.ok(at > 4000 && at < 4800, `${at} ms`)
  })
  it('hears a quiet voice in a quiet room, and a voice over an engine', () => {
    assert.equal(run([[0.002, 500], [0.015, 700], [0.002, 2000]])[0], 'spoken')
    assert.equal(run([[0.03, 800], [0.15, 900], [0.03, 2000]])[0], 'spoken')
  })
  it('gives up on silence, steady noise and a single knock', () => {
    assert.deepEqual(run([[0.002, 9000]])[0], 'nothing')
    assert.deepEqual(run([[0.04, 9000]])[0], 'nothing')
    assert.deepEqual(run([[0.002, 1000], [0.3, 85], [0.002, 9000]])[0], 'nothing')
  })
  it('ends a turn that never pauses', () => {
    const [state, at] = run([[0.002, 300], [0.2, 30_000]])
    assert.equal(state, 'spoken')
    assert.ok(at <= 20_100)
  })
})

describe('joinResults', () => {
  it("joins Chrome's results, and doesn't say Android's repeated words twice", () => {
    assert.equal(joinResults(['আলুর পাতায়', ' দাগ কেন']), 'আলুর পাতায় দাগ কেন')
    assert.equal(joinResults(['আলুর', 'আলুর পাতায়', 'আলুর পাতায় দাগ কেন']), 'আলুর পাতায় দাগ কেন')
    assert.equal(joinResults([]), '')
  })
})

describe('WAV', () => {
  const tone = Float32Array.from({ length: 4800 }, (_, i) => Math.sin(i / 7) * 0.5)
  it('comes back as it went in', () => {
    const pcm = decodeWav(new Uint8Array(encodeWav(tone, 16_000)))!
    assert.equal(pcm.rate, 16_000)
    assert.equal(pcm.samples.length, tone.length)
    assert.ok(pcm.samples.every((s, i) => Math.abs(s / 0x7fff - tone[i]) < 1e-4))
  })
  it('is read when the length is missing, as in a stream, and refused when it is no WAV', () => {
    const bytes = new Uint8Array(encodeWav(tone, 24_000))
    new DataView(bytes.buffer).setUint32(40, 0xffffffff, true)
    assert.equal(decodeWav(bytes)?.samples.length, tone.length)
    for (const bad of [new Uint8Array(0), new Uint8Array(100), new TextEncoder().encode('RIFF'.padEnd(60, ' '))]) assert.equal(decodeWav(bad), null)
  })
  it('keeps the loudness of speech at a third of the samples', () => {
    const low = downsample(tone, 48_000, 16_000)
    assert.equal(low.length, tone.length / 3)
    assert.ok(Math.abs(rmsOf(low) - rmsOf(tone)) < 0.01)
  })
})
