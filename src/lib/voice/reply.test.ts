import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { type Reply, replyIn } from '@/lib/voice/reply'

const SAID: Record<Reply | 'unclear', string[]> = {
  yes: ['হ্যাঁ', 'হ্যাঁ, আছে।', 'আছে', 'হ আছে', 'জি', 'জ্বি আছে', 'হ্যাঁ হ্যাঁ', 'অল্প আছে', 'সাদা তুলার মতো আছে', 'হুম', 'হ্যাঁ ভাই আছে তো', 'হ্যাঁ, এটাই', 'এটাই ঠিক আছে'],
  no: ['না', 'না, নেই।', 'নাই', 'নাহ', 'জি না', 'জ্বি না ভাই', 'কোনো দাগ নাই', 'না এমন কিছু নেই', 'একদম না', 'এটা না'],
  unsure: ['জানি না', 'জানিনা', 'আমি জানি না', 'বুঝতে পারছি না', 'বুঝি না', 'কইতে পারি না', 'দেখি নাই', 'মনে হয় আছে', 'মনে হয় না', 'হতে পারে', 'নিশ্চিত না', 'ঠিক বুঝতেছি না'],
  // Both at once, or neither: "আছে না?" is a yes in one mouth and a no in another.
  unclear: ['', 'হ্যাঁ না', 'না আছে', 'আছে না', 'হ্যাঁ, নেই', 'আলু', 'কী বললেন', 'পাতা লাল'],
}

describe('replyIn', () => {
  for (const [meaning, lines] of Object.entries(SAID)) {
    for (const said of lines) it(`hears "${said}" as ${meaning}`, () => assert.equal(replyIn(said) ?? 'unclear', meaning))
  }

  // য় can be written as one character or two, and recognisers send either.
  it('reads both spellings of য়', () => {
    assert.equal(replyIn('মনে হ\u09df আছে'), 'unsure')
    assert.equal(replyIn('মনে হ\u09af\u09bc আছে'), 'unsure')
  })
})
