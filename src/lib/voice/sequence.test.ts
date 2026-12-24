import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { clipsOf, type Speech } from '@/lib/voice/clip'
import { type Problem, readAll, type Segment, segmentsOf, textOf, type Voices } from '@/lib/voice/sequence'

const RECORDED = new Set(clipsOf(['এক।', 'দুই।']).map((c) => c.id))
const segments = (speech: string | Speech) => segmentsOf(clipsOf(speech), (id) => RECORDED.has(id))

describe('segmentsOf', () => {
  it('plays each recording as it is, and asks the server for the lines between in one go', () => {
    assert.deepEqual(segments(['এক।', 'আজ সোমবার।', 'কাল মঙ্গলবার।', 'দুই।', 'শেষ।']).map((s) => [textOf(s), s.recorded]), [
      ['এক।', true],
      ['আজ সোমবার। কাল মঙ্গলবার।', false],
      ['দুই।', true],
      ['শেষ।', false],
    ])
  })
  it('asks for something short first, then for longer pieces', () => {
    const long = Array.from({ length: 12 }, (_, i) => `${'পাতা দেখুন '.repeat(5)}বার${'ক'.repeat(i)}।`)
    const lengths = segments(long).map((s) => textOf(s).length)
    assert.ok(lengths[0] <= 120, `${lengths}`)
    assert.ok(lengths.slice(1).every((n) => n <= 400), `${lengths}`)
    assert.ok(lengths.length <= 4, `${lengths}`)
  })
  it('keeps the place apart, so a reading can go on without it', () => {
    assert.deepEqual(segments([{ ifHeard: 'কিচক।' }, 'বিপদ।']).map(textOf), ['কিচক।', 'বিপদ।'])
  })
})

// `can`: the texts that have a sound. Notes what happened, in order.
function voices(can: string[], { problem = null, stopAfter }: { problem?: Problem | null; stopAfter?: string } = {}) {
  const log: string[] = []
  let stopped = false
  const v: Voices = {
    prepare: (s: Segment) => void log.push(`get ${textOf(s)}`),
    play: async (s) => {
      const played = can.includes(textOf(s))
      log.push(`${played ? 'play' : 'no'} ${textOf(s)}`)
      if (stopAfter === textOf(s)) stopped = true
      return played
    },
    phone: async (clips) => {
      log.push(`phone ${clips.map((c) => c.said).join(' ')}`)
      return problem
    },
    stopped: () => stopped,
  }
  return { v, log }
}

describe('readAll', () => {
  it('fetches the next piece while one plays', async () => {
    const { v, log } = voices(['এক।', 'দুই।'])
    assert.equal(await readAll(segments(['এক।', 'দুই।']), v), 'done')
    assert.deepEqual(log, ['get এক।', 'play এক।', 'get দুই।', 'play দুই।'])
  })
  it('fetches recordings ahead, but only one clip from the server', async () => {
    const { v, log } = voices(['এক।', 'দুই।', 'নতুন কথা।'])
    await readAll(segments(['এক।', 'দুই।', 'নতুন কথা।', 'এক।']), v)
    assert.deepEqual(log.slice(0, 4), ['get এক।', 'play এক।', 'get দুই।', 'get নতুন কথা।'])
    assert.equal(log[4], 'play দুই।')
  })
  it("says a piece in the phone's voice when there is no sound for it, and goes on", async () => {
    const { v, log } = voices(['দুই।'])
    assert.equal(await readAll(segments(['এক।', 'দুই।']), v), 'done')
    assert.ok(log.includes('phone এক।') && log.includes('play দুই।'))
  })
  it("skips the place rather than say it in the phone's voice", async () => {
    const { v, log } = voices(['বিপদ।'])
    assert.equal(await readAll(segments([{ ifHeard: 'কিচক।' }, 'বিপদ।']), v), 'done')
    assert.ok(!log.some((l) => l.startsWith('phone')))
  })
  it('stops at once when stopped, and says why when nothing could be said', async () => {
    const { v, log } = voices(['এক।', 'দুই।'], { stopAfter: 'এক।' })
    assert.equal(await readAll(segments(['এক।', 'দুই।']), v), 'stopped')
    assert.ok(!log.includes('play দুই।'))
    assert.equal(await readAll(segments(['এক।', 'দুই।']), voices([], { problem: 'voice' }).v), 'voice')
    assert.equal(await readAll([], voices([]).v), 'done')
  })
})
