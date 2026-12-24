import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { clipId, clipsOf } from '@/lib/voice/clip'

const said = (...args: Parameters<typeof clipsOf>) => clipsOf(...args).map((c) => c.said)

describe('clipsOf', () => {
  it('makes one clip of each sentence, ended as a sentence', () => {
    assert.deepEqual(said('আলু লাগান। দাগ আছে? পাতা দেখুন'), ['আলু লাগান।', 'দাগ আছে?', 'পাতা দেখুন।'])
    assert.deepEqual(said('এক\nদুই'), ['এক।', 'দুই।'])
  })
  it("doesn't end a sentence at the «?» button's name, or after a colon", () => {
    assert.deepEqual(said('হোমে «?» চাপুন।'), ['হোমে প্রশ্ন চিহ্ন চাপুন।'])
    assert.deepEqual(said(['সবচেয়ে কাছের অংশ:']), ['সবচেয়ে কাছের অংশ,'])
  })
  it('leaves out what has no words, and marks what may be skipped', () => {
    assert.deepEqual(clipsOf('। … —'), [])
    assert.deepEqual(clipsOf([{ ifHeard: '' }]), [])
    assert.deepEqual(clipsOf([{ ifHeard: 'কিচক, শিবগঞ্জ' }, 'বিপদ।']).map((c) => c.optional), [true, false])
  })
})

describe('clipId', () => {
  it('names a clip by its words alone', () => {
    // The recordings in public/audio/ have these names: a change here would lose them all.
    assert.equal(clipId('হ্যাঁ, আছে।'), 'ncklbfud')
    assert.notEqual(clipId('না, নেই।'), clipId('না, নেই'))
    assert.match(clipId(''), /^[0-9a-z]{8}$/)
  })
})
