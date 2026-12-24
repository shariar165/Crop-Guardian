import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { numberWords, spoken } from '@/lib/voice/spoken'

describe('numberWords', () => {
  it('says Bengali numbers, which have a word of their own up to 99', () => {
    const cases: [number, string][] = [
      [0, 'শূন্য'], [9, 'নয়'], [19, 'উনিশ'], [29, 'ঊনত্রিশ'], [55, 'পঞ্চান্ন'], [99, 'নিরানব্বই'],
      [100, 'একশ'], [250, 'দুইশ পঞ্চাশ'], [1000, 'এক হাজার'], [1250, 'এক হাজার দুইশ পঞ্চাশ'], [2026, 'দুই হাজার ছাব্বিশ'],
      [150_000, 'এক লাখ পঞ্চাশ হাজার'], [30_000_005, 'তিন কোটি পাঁচ'],
    ]
    for (const [n, words] of cases) assert.equal(numberWords(n), words)
    assert.equal(new Set(Array.from({ length: 100 }, (_, n) => numberWords(n))).size, 100)
  })
})

describe('spoken', () => {
  const CASES: [string, string][] = [
    ['রোজ ১২ ঘণ্টা ভেজা', 'রোজ বারো ঘণ্টা ভেজা'],
    ['২–৩ দিন পর', 'দুই থেকে তিন দিন পর'],
    ['৫-৭ দিন', 'পাঁচ থেকে সাত দিন'],
    ['১.৫ সেমি', 'এক দশমিক পাঁচ সেমি'],
    ['৯০% আর্দ্রতা', 'নব্বই শতাংশ আর্দ্রতা'],
    ['২৮°সে', 'আটাশ ডিগ্রি সেলসিয়াস'],
    ['৳১,২৫০', 'এক হাজার দুইশ পঞ্চাশ টাকা'],
    ['16123 নম্বরে', 'ষোলো হাজার একশ তেইশ নম্বরে'],
    ['০১৭১২৩৪৫৬৭৮', 'শূন্য এক সাত এক দুই তিন চার পাঁচ ছয় সাত আট'],
    ['«শুনুন» চাপুন', 'শুনুন চাপুন'],
    ['দাগ (গোল) আছে।', 'দাগ, গোল, আছে।'],
    ['ধসা (পরীক্ষামূলক)।', 'ধসা, পরীক্ষামূলক।'],
    ['সেটিংস → অ্যাকাউন্ট', 'সেটিংস, তারপর অ্যাকাউন্ট'],
    ['পাতা/ডগা', 'পাতা বা ডগা'],
    ['SMS-এ জানাব', 'এসএমএসে জানাব'],
    ['Google-এর কণ্ঠ', 'গুগলের কণ্ঠ'],
    ['ডাই-ব্যাক', 'ডাই ব্যাক'],
  ]
  for (const [written, said] of CASES) it(`says "${written}"`, () => assert.equal(spoken(written.normalize('NFC')), said.normalize('NFC')))
})
