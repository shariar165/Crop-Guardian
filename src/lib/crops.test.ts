import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CROP_IDS, CROPS, hasWeather, ruleOf, SEASON_IDS, SEASONS, seasonsOf, WEATHER_CROPS } from '@/lib/crops'

test('WEATHER_CROPS are exactly the crops with a weather rule, in registry order', () => {
  assert.deepEqual(WEATHER_CROPS, CROP_IDS.filter((c) => CROPS[c].weather !== null))
  for (const c of CROP_IDS) assert.equal(hasWeather(c), WEATHER_CROPS.includes(c), c)
  assert.equal(hasWeather('mango'), false)
  assert.equal(hasWeather(null), false)
})

test('ruleOf gives the rule, and refuses a crop without one', () => {
  for (const c of WEATHER_CROPS) assert.equal(ruleOf(c), CROPS[c].weather)
  const saved = CROPS.paddy.weather
  try {
    CROPS.paddy.weather = null
    assert.throws(() => ruleOf('paddy'), /paddy has no weather rule/)
  } finally {
    CROPS.paddy.weather = saved
  }
})

test('every season belongs to a crop, and every crop has a season', () => {
  for (const s of SEASON_IDS) assert.ok(CROP_IDS.includes(SEASONS[s].crop), s)
  for (const c of CROP_IDS) assert.ok(seasonsOf(c).length > 0, c)
  assert.deepEqual(seasonsOf('paddy'), ['boro', 'aman'])
})

// Every crop is experimental until validated in the field, and every rule's SMS says so.
test('every crop is labelled experimental', () => {
  for (const c of CROP_IDS) assert.equal(CROPS[c].experimental, true, c)
  for (const c of WEATHER_CROPS) assert.match(ruleOf(c).smsWarning, /পরীক্ষামূলক/, c)
})
