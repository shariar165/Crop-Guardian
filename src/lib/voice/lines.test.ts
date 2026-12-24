import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import { CROP_IDS, CROPS, hasWeather, ruleOf, type SeasonId, SEASON_IDS, WEATHER_CROPS } from '@/lib/crops'
import { RISK_VIEW } from '@/lib/data'
import { addDays } from '@/lib/dates'
import { offSeasonMessage, seasonFor } from '@/lib/season'
import { buildDecision } from '@/lib/risk'
import { clipsOf } from '@/lib/voice/clip'
import { fixedLines } from '@/lib/voice/lines'
import { RECORDED_IDS, VOICE } from '@/lib/voice/recorded'
import { sayable } from '@/lib/voice/request'
import { homeSpeech, offSeasonSpeech } from '@/lib/voice/speeches'
import { FORECAST_DAYS } from '@/lib/weather'

const lines = fixedLines()
const known = new Set(lines.map((l) => l.id))
const missing = (speech: Parameters<typeof clipsOf>[0]) => clipsOf(speech).filter((c) => !c.optional && !known.has(c.id)).map((c) => c.said)

// The same numbers on every run.
function random(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

describe('fixedLines', () => {
  it('has each line once, short enough to say in one breath or two', () => {
    assert.equal(known.size, lines.length)
    for (const { said } of lines) assert.ok(said.length <= 200, said)
  })

  it('has only Bengali that a voice can read: no digits, Latin words or signs', () => {
    for (const { said } of lines) {
      assert.match(said, /^[\u0980-\u09E3 ,।?!:;'-]+$/, said)
      assert.equal(sayable(said), said)
    }
  })

  it('has every weather sentence that a real week can bring', () => {
    const next = random(7)
    const seen = new Set<string>()
    for (let week = 0; week < 400; week++) {
      const start = addDays('2026-11-01', week)
      // Winter to monsoon: 3 to 36 °C, and damp nights that last a few hours or all day.
      const warm = 7 + next() * 22
      const damp = Array.from({ length: FORECAST_DAYS }, () => 50 + next() * 50)
      const time = Array.from({ length: FORECAST_DAYS * 24 }, (_, h) => `${addDays(start, Math.floor(h / 24))}T${String(h % 24).padStart(2, '0')}:00`)
      const night = (h: number) => Math.cos(((h % 24) - 4) / 24 * 2 * Math.PI)
      const temperature = time.map((_, h) => Math.round((warm - 4 * night(h) + next() * 3) * 10) / 10)
      const humidity = time.map((_, h) => Math.min(100, Math.round(damp[Math.floor(h / 24)] + 18 * night(h) + next() * 8)))
      for (const crop of WEATHER_CROPS) {
        const rule = ruleOf(crop)
        const live = rule.assess({ time, temperature, humidity }, start)
        for (const alerts of [true, false]) {
          const decision = buildDecision(live.days, live.today, rule.decision, alerts)
          const view = RISK_VIEW[live.today]
          const speech = homeSpeech({ place: 'কিচক, শিবগঞ্জ', riskTitle: rule.riskTitle, word: view.word, reason: live.reason, title: view.title, decision, experimental: CROPS[crop].experimental })
          assert.deepEqual(missing(speech), [], live.reason)
          seen.add(live.reason)
        }
      }
    }
    assert.ok(seen.size > 100, `only ${seen.size} different reasons`)
  })

  it('has what Home says outside each season, for a farmer who has given no date', () => {
    for (const id of SEASON_IDS as SeasonId[]) {
      for (let month = 1; month <= 12; month++) {
        const season = seasonFor(`2027-${String(month).padStart(2, '0')}-15`, null, id)
        if (season.phase !== 'before') continue
        assert.deepEqual(missing(offSeasonSpeech({ place: 'কিচক', title: 'এখন মৌসুম নয়', message: offSeasonMessage(season, id) })).slice(1), [])
      }
    }
  })

  it('covers every crop', () => {
    for (const crop of CROP_IDS) assert.ok(lines.some((l) => l.crop === crop), crop)
    assert.ok(CROP_IDS.some((c) => !hasWeather(c)))
  })
})

describe('recordings', () => {
  const listed = Object.values(RECORDED_IDS).flatMap((ids) => ids.split(' ').filter(Boolean))
  const dir = `public/audio/${VOICE}`
  const files = existsSync(dir) ? readdirSync(dir).map((f) => f.replace(/\.mp3$/, '')) : []

  // After changing a text, or adding files: npx tsx scripts/audio-script.ts --write
  it('are the ones listed in recorded.ts, each for a line the app still says', () => {
    assert.deepEqual([...listed].sort(), [...files].sort())
    assert.deepEqual(listed.filter((id) => !known.has(id)), [])
  })

  it('are listed in docs/audio-script.md as they are now', () => {
    const doc = readFileSync('docs/audio-script.md', 'utf8')
    assert.ok(doc.includes(`${lines.length} lines, ${listed.length} recorded.`), 'run npx tsx scripts/audio-script.ts --write')
    for (const { id, said } of lines) assert.ok(doc.includes(`\`${id}\``) && doc.includes(said), said)
  })
})
