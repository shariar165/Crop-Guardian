import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { freshForecast, type HourlyForecast, parseHourly, parseHourlyMany, parseNasaPower, retryOnce, startsBefore } from '@/lib/weather'

const point = (rh: number) => ({
  latitude: 25,
  longitude: 89.3,
  hourly: { time: ['2026-10-20T00:00', '2026-10-20T01:00'], temperature_2m: [18, 17.5], relative_humidity_2m: [rh, null] },
})

describe('Open-Meteo responses', () => {
  it('reads the hourly arrays', () => {
    assert.deepEqual(parseHourly(point(91)), {
      time: ['2026-10-20T00:00', '2026-10-20T01:00'],
      temperature: [18, 17.5],
      humidity: [91, null],
    })
  })

  it('refuses hourly arrays of different lengths', () => {
    const bad = point(91)
    bad.hourly.temperature_2m = [18]
    assert.throws(() => parseHourly(bad), /malformed/)
  })

  it('reads hourly rain when the archive sends it, and refuses it at the wrong length', () => {
    const wet = { ...point(91), hourly: { ...point(91).hourly, precipitation: [0, 1.2] } }
    assert.deepEqual(parseHourly(wet).precipitation, [0, 1.2])
    assert.throws(() => parseHourly({ ...wet, hourly: { ...wet.hourly, precipitation: [0] } }), /malformed/)
  })

  it('keeps one response per point, in order, for several points', () => {
    const many = parseHourlyMany([point(80), point(95)], 2)
    assert.deepEqual(
      many.map((h) => h.humidity[0]),
      [80, 95],
    )
  })

  it('accepts a single point as an object, and refuses a wrong count', () => {
    assert.equal(parseHourlyMany(point(80), 1).length, 1)
    assert.throws(() => parseHourlyMany([point(80)], 13), /expected 13/)
  })
})

describe('retryOnce', () => {
  // Each step is what one try gives: a status, or an error to throw.
  const tries = (...steps: (number | Error)[]) => {
    let n = 0
    const get = async () => {
      const step = steps[n++]
      if (typeof step !== 'number') throw step
      return new Response(null, { status: step })
    }
    return { get, count: () => n }
  }

  it('tries again after a server error or a dropped connection', async () => {
    for (const first of [502, new TypeError('fetch failed')]) {
      const t = tries(first, 200)
      assert.equal((await retryOnce(t.get)).status, 200)
      assert.equal(t.count(), 2)
    }
  })

  it('gives the second failure as it is', async () => {
    assert.equal((await retryOnce(tries(502, 503).get)).status, 503)
    await assert.rejects(retryOnce(tries(502, new TypeError('fetch failed')).get), /fetch failed/)
  })

  it('does not ask again when refused or out of time', async () => {
    const refused = tries(429, 200)
    assert.equal((await retryOnce(refused.get)).status, 429)
    assert.equal(refused.count(), 1)
    const late = tries(new DOMException('too slow', 'TimeoutError'), 200)
    await assert.rejects(retryOnce(late.get), /too slow/)
    assert.equal(late.count(), 1)
  })
})

describe('NASA POWER responses', () => {
  const body = {
    properties: {
      parameter: {
        T2M: { '2025010101': 12.94, '2025010100': 13.33, '2025010102': -999 },
        RH2M: { '2025010100': 87.82, '2025010101': 89.84, '2025010102': 92.23 },
      },
    },
  }

  it('reads the hourly series in time order, as local times, with fill values missing', () => {
    assert.deepEqual(parseNasaPower(body), {
      time: ['2025-01-01T00:00', '2025-01-01T01:00', '2025-01-01T02:00'],
      temperature: [13.33, 12.94, null],
      humidity: [87.82, 89.84, 92.23],
    })
  })

  it('reads hourly rain when it is asked for', () => {
    const rain = { PRECTOTCORR: { '2025010100': 0, '2025010101': 0.4, '2025010102': -999 } }
    const wet = { properties: { parameter: { ...body.properties.parameter, ...rain } } }
    assert.deepEqual(parseNasaPower(wet).precipitation, [0, 0.4, null])
  })

  it('refuses a response without both series', () => {
    assert.throws(() => parseNasaPower({ properties: { parameter: { T2M: {} } } }), /malformed/)
    assert.throws(() => parseNasaPower({ messages: ['error'] }), /malformed/)
  })
})

// Next's data cache answers a stale entry first and refreshes it in the background, so a union
// nobody opened for days got a forecast whose days were all past.
describe('freshForecast', () => {
  const from = (day: string): HourlyForecast => ({ time: [`${day}T00:00`, `${day}T01:00`], temperature: [20, 19], humidity: [90, 91] })
  const loader = (cached: HourlyForecast[], fresh: HourlyForecast[]) => {
    const calls: boolean[] = []
    const load = async (noStore: boolean) => {
      calls.push(noStore)
      return noStore ? fresh : cached
    }
    return { load, calls }
  }

  it('keeps the cached forecast when it starts today', async () => {
    const { load, calls } = loader([from('2026-12-12')], [from('2026-12-12')])
    assert.deepEqual(await freshForecast(load, '2026-12-12'), [from('2026-12-12')])
    assert.deepEqual(calls, [false])
  })

  it('fetches again past the cache when the cached one is from an earlier day', async () => {
    for (const old of ['2026-12-03', '2026-12-11']) {
      const { load, calls } = loader([from(old)], [from('2026-12-12')])
      assert.deepEqual(await freshForecast(load, '2026-12-12'), [from('2026-12-12')], old)
      assert.deepEqual(calls, [false, true], old)
    }
  })

  it('fetches again when any of several points is old, and only once', async () => {
    const { load, calls } = loader([from('2026-12-12'), from('2026-12-07')], [from('2026-12-07'), from('2026-12-07')])
    assert.deepEqual(await freshForecast(load, '2026-12-12'), [from('2026-12-07'), from('2026-12-07')])
    assert.deepEqual(calls, [false, true])
  })

  it('reads the start from the first hour', () => {
    assert.equal(startsBefore(from('2026-12-11'), '2026-12-12'), true)
    assert.equal(startsBefore(from('2026-12-12'), '2026-12-12'), false)
    assert.equal(startsBefore({ time: [], temperature: [], humidity: [] }, '2026-12-12'), true)
  })
})
