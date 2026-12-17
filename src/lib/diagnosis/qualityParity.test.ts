// The camera's photo check must not turn away the notebook's own photos: every parity image of
// every crop passes it, with that crop's leaf limits, as a gallery upload would. The exceptions below
// (QUALITY_EXCEPTIONS) are dataset photos no farmer would take in the field; each must still fail, so
// the list can't hide a photo the check has come to pass, and none may be a showcase sample.
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { isAcceptable } from '@/lib/imageQuality'
import { qualityOfFile } from '@/lib/imageQualityNode'
import { leafLimitsOf, PHOTO_CROPS } from './crops'
import { parityDirOf, parityFixturesOf, QUALITY_EXCEPTIONS } from './__fixtures__'

for (const crop of PHOTO_CROPS) {
  const fixtures = parityFixturesOf(crop)
  describe(`the camera check on the ${crop} parity images`, () => {
    it('passes every one but the listed exceptions, which it still turns away', { skip: fixtures.length === 0 && `${crop} parity fixtures not exported yet` }, async () => {
      for (const f of fixtures) {
        const r = await qualityOfFile(join(parityDirOf(crop), f.file), leafLimitsOf(crop))
        const key = `${crop}/${f.file}`
        if (QUALITY_EXCEPTIONS[key]) assert.ok(!isAcceptable(r), `${key} passes now: take it off QUALITY_EXCEPTIONS`)
        else assert.ok(isAcceptable(r), `${key}: ${JSON.stringify(r)}`)
      }
    })
  })
}

it('lists only parity images that exist', () => {
  for (const key of Object.keys(QUALITY_EXCEPTIONS)) {
    const [crop, file] = key.split('/')
    assert.ok(
      PHOTO_CROPS.some((c) => c === crop && parityFixturesOf(c).some((f) => f.file === file)),
      key,
    )
  }
})
