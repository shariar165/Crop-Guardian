import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { PHOTO_CROPS } from './crops'
import { SAMPLE_LEAVES, SAMPLE_NOTE, sampleById, samplesFor } from './samples'
import { parityDirOf, parityFixturesOf, QUALITY_EXCEPTIONS } from './__fixtures__'

// The samples are the parity images byte for byte, so parity.test.ts already checks that the app's
// model gives the notebook's decision on each, and this checks the decision is the one the button implies.
test('every sample is a parity image the notebook decided as its label says', () => {
  assert.equal(new Set(SAMPLE_LEAVES.map((s) => s.id)).size, SAMPLE_LEAVES.length)
  for (const s of SAMPLE_LEAVES) {
    assert.ok(PHOTO_CROPS.includes(s.crop), s.id)
    assert.ok(readFileSync(join('public', s.src)).equals(readFileSync(join(parityDirOf(s.crop), s.fixture))), s.id)
    // The camera check would turn it away: no farmer's photo looks like it.
    assert.ok(!QUALITY_EXCEPTIONS[`${s.crop}/${s.fixture}`], s.id)
    const e = parityFixturesOf(s.crop).find((x) => x.file === s.fixture)
    assert.ok(e, s.id)
    if (s.fixture.startsWith('unseen_disease')) assert.equal(e.decision, 'unknown', s.id)
    else assert.deepEqual([e.decision, e.candidates], ['confident', [e.group]], s.id)
  }
})

test('potato, maize and mango show a healthy leaf, a disease and an unseen disease; brinjal a healthy leaf and a disease', () => {
  const groups = (crop: 'potato' | 'brinjal' | 'maize' | 'mango') =>
    samplesFor(crop).map((s) => parityFixturesOf(crop).find((x) => x.file === s.fixture)?.group)
  assert.deepEqual(groups('potato'), ['healthy', 'late_blight', 'unseen_disease'])
  assert.deepEqual(groups('brinjal'), ['healthy', 'phomopsis_blight'])
  assert.deepEqual(groups('maize'), ['healthy', 'gray_leaf_spot', 'maize_chlorotic_mottle_virus'])
  assert.deepEqual(groups('mango'), ['healthy', 'anthracnose', 'sooty_mould'])
})

test('a sample result is labelled, and an unknown id is not a sample', () => {
  assert.match(SAMPLE_NOTE, /image from the model’s dataset/)
  assert.equal(sampleById(undefined), undefined)
  assert.equal(sampleById('nope'), undefined)
})
