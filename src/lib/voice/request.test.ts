import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { heardText, isRecording, sayable } from '@/lib/voice/request'
import { encodeMp3 } from '@/lib/voice/mp3'
import { decodeWav, encodeWav } from '@/lib/voice/wav'

describe('sayable', () => {
  it('lets the app say its own lines', () => {
    assert.equal(sayable('বিপদ, আজই পাতা দেখুন।'), 'বিপদ, আজই পাতা দেখুন।')
  })
  it('never passes on what a voice model would take as an instruction', () => {
    assert.equal(sayable('পাতা <sigh> দেখুন {x} [y]'), 'পাতা sigh দেখুন x y')
  })
  it('refuses nothing, too much and no Bengali', () => {
    for (const bad of [null, '', '   ', 'hello world', '১২৩', 'ক'.repeat(501)]) assert.equal(sayable(bad), null)
  })
})

describe('isRecording', () => {
  const wav = (seconds: number, rate = 16_000) => new Uint8Array(encodeWav(new Float32Array(Math.round(seconds * rate)), rate))
  it('takes a short recording and nothing else', () => {
    assert.ok(isRecording(wav(3)))
    assert.ok(isRecording(wav(20.5)))
    for (const bad of [wav(0.05), wav(40), wav(3, 4000), new TextEncoder().encode('not a recording'), new Uint8Array(0)]) assert.ok(!isRecording(bad))
  })
})

describe('heardText', () => {
  it("gives one line of words, and nothing for a model's dots and marks", () => {
    assert.equal(heardText(' আলুর পাতায়\n দাগ  কেন? '), 'আলুর পাতায় দাগ কেন?'.normalize('NFC'))
    for (const none of ['', ' ', '...', '।', '♪']) assert.equal(heardText(none), '')
    assert.ok(heardText('ক'.repeat(900)).length <= 300)
  })
})

describe('encodeMp3', () => {
  it("turns the voice model's WAV into an MP3 an eighth of its size", async () => {
    const seconds = 3
    const wav = encodeWav(Float32Array.from({ length: seconds * 24_000 }, (_, i) => Math.sin(i / 9) * 0.4), 24_000)
    const mp3 = await encodeMp3(decodeWav(new Uint8Array(wav))!)
    // MPEG-2 Layer III, 48 kbps, 24 kHz.
    assert.equal(mp3[0], 0xff)
    assert.equal(mp3[1] & 0b1111_1110, 0b1111_0010)
    assert.ok(Math.abs(mp3.length - seconds * 6000) < 800, `${mp3.length} bytes`)
  })
})
