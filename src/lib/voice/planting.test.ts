import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { plantingIn } from '@/lib/voice/planting'

const TODAY = '2026-12-24'

describe('plantingIn', () => {
  const DATES: [string, string | null][] = [
    ['আজ', '2026-12-24'], ['আজকে লাগিয়েছি', '2026-12-24'], ['গতকাল', '2026-12-23'], ['পরশু', '2026-12-22'],
    ['দুই সপ্তাহ আগে', '2026-12-10'], ['২ সপ্তাহ আগে', '2026-12-10'], ['দশ দিন আগে', '2026-12-14'], ['20 দিন হলো', '2026-12-04'],
    ['এক মাস আগে', '2026-11-24'], ['দেড় মাস আগে', '2026-11-09'], ['সাড়ে তিন মাস আগে', '2026-09-10'], ['মাসখানেক আগে', '2026-11-24'], ['গত সপ্তাহে', '2026-12-17'],
    ['পনেরো নভেম্বর', '2026-11-15'], ['১৫ নভেম্বর', '2026-11-15'], ['১৫ই নভেম্বর', '2026-11-15'], ['একুশে নভেম্বর', '2026-11-21'], ['পহেলা ডিসেম্বর', '2026-12-01'],
    ['নভেম্বরের ৭ তারিখ', '2026-11-07'], ['নভেম্বর মাসের দশ তারিখে', '2026-11-10'], ['নভেম্বরের মাঝামাঝি', '2026-11-15'], ['অক্টোবরের শেষে', '2026-10-25'],
    // The last 30 December and 10 January that have been.
    ['৩০ ডিসেম্বর', '2025-12-30'], ['দশ জানুয়ারি', '2026-01-10'],
    // Not a date, not yet planted, no such day, or too long ago to be this season's.
    ['আলু', null], ['নভেম্বরে', null], ['দুই সপ্তাহ পরে', null], ['৩১ নভেম্বর', null], ['কুড়ি মাস আগে', null], ['বিশ মাস আগে', null], ['কী বললেন', null], ['', null],
  ]
  for (const [said, date] of DATES) it(`"${said}" is ${date}`, () => assert.equal(plantingIn(said, TODAY).date, date))

  it('hears the crop, with its season, and both at once', () => {
    assert.deepEqual(plantingIn('দুই সপ্তাহ আগে আলু লাগিয়েছি', TODAY), { season: 'potato', date: '2026-12-10' })
    assert.equal(plantingIn('বোরো ধান', TODAY).season, 'boro')
    assert.equal(plantingIn('আমন', TODAY).season, 'aman')
    // Plain "paddy" is the season of the month, as on a tap.
    assert.equal(plantingIn('ধান', TODAY).season, 'boro')
    assert.equal(plantingIn('ধান', '2026-08-01').season, 'aman')
    assert.equal(plantingIn('আমের বাগান', TODAY).season, 'mango')
    assert.equal(plantingIn('আলু আর বেগুন', TODAY).season, null)
    assert.equal(plantingIn('আমার জমি', TODAY).season, null)
  })
})
