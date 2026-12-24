import { LOCAL_TZ, todayIn } from '@/lib/dates'

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast'
const ARCHIVE_URL = 'https://archive-api.open-meteo.com/v1/archive'
// The live forecast's own model, as it forecast each day at the time (from 2022), for the backtest.
const HISTORICAL_FORECAST_URL = 'https://historical-forecast-api.open-meteo.com/v1/forecast'
export const HISTORICAL_FORECAST_FROM = '2022-01-01'

export const FORECAST_TZ = LOCAL_TZ
export const FORECAST_DAYS = 5
export const FETCH_TIMEOUT_MS = 5000
// Many points in one request take Open-Meteo several seconds (3–4 s for an upazila's unions).
export const MANY_TIMEOUT_MS = 15_000
export const REVALIDATE_S = 3600
// Past weather barely changes once published.
export const ARCHIVE_REVALIDATE_S = 86400

// Weather since planting comes from the forecast API's `past_days`, which allows up to 92.
export const MAX_PAST_DAYS = 92

// Shibganj upazila, Bogura, when the farmer hasn't picked a union (and for the backtests).
export const DEFAULT_LOCATION = { lat: 25.02, lon: 89.32, name: 'শিবগঞ্জ, বগুড়া' }

export type HourlyForecast = {
  time: string[] // local time in FORECAST_TZ, e.g. "2026-10-18T05:00"
  temperature: (number | null)[]
  humidity: (number | null)[]
  // mm in the hour. Only the past-weather fetches ask for it (the backtests' JHULSACAST rule).
  precipitation?: (number | null)[]
}

type OpenMeteoResponse = {
  hourly?: { time?: unknown; temperature_2m?: unknown; relative_humidity_2m?: unknown; precipitation?: unknown }
}

// ~1 km precision is plenty for weather and lets nearby requests share a cache entry.
const coord = (n: number) => n.toFixed(2)

function hourlyParams(lat: number | number[], lon: number | number[]): URLSearchParams {
  return new URLSearchParams({
    // Several points, comma-separated, come back as an array of responses.
    latitude: [lat].flat().map(coord).join(','),
    longitude: [lon].flat().map(coord).join(','),
    hourly: 'temperature_2m,relative_humidity_2m',
    timezone: FORECAST_TZ,
  })
}

// `noStore` skips Next's data cache, for a forecast the cache answered with an old copy.
async function fetchJson(url: string, revalidate: number, timeoutMs: number, noStore = false): Promise<unknown> {
  // One signal for both tries, so the second only gets the time that is left.
  const signal = AbortSignal.timeout(timeoutMs)
  const get = () => fetch(url, noStore ? { cache: 'no-store', signal } : { next: { revalidate }, signal })
  const res = await retryOnce(get)
  if (!res.ok) throw new Error(`Open-Meteo responded ${res.status}`)
  return res.json()
}

// A dropped connection or a server error is often gone a moment later. A refusal (4xx, such as too many
// requests) is not, and neither is a request that ran out of time.
export async function retryOnce(get: () => Promise<Response>): Promise<Response> {
  try {
    const res = await get()
    if (res.status < 500) return res
  } catch (err) {
    if (err instanceof DOMException && err.name === 'TimeoutError') throw err
  }
  return get()
}

export function parseHourly(body: unknown): HourlyForecast {
  const { hourly } = (body ?? {}) as OpenMeteoResponse
  const time = hourly?.time
  const temperature = hourly?.temperature_2m
  const humidity = hourly?.relative_humidity_2m
  const precipitation = hourly?.precipitation
  if (
    !Array.isArray(time) ||
    !Array.isArray(temperature) ||
    !Array.isArray(humidity) ||
    temperature.length !== time.length ||
    humidity.length !== time.length ||
    (precipitation !== undefined && (!Array.isArray(precipitation) || precipitation.length !== time.length))
  ) {
    throw new Error('Open-Meteo returned malformed hourly data')
  }
  return precipitation === undefined ? { time, temperature, humidity } : { time, temperature, humidity, precipitation }
}

async function fetchHourly(url: string, revalidate: number, timeoutMs: number): Promise<HourlyForecast> {
  return parseHourly(await fetchJson(url, revalidate, timeoutMs))
}

// One response per point, in the same order. A single point comes back as an object, not an array.
export function parseHourlyMany(body: unknown, count: number): HourlyForecast[] {
  const list = Array.isArray(body) ? body : [body]
  if (list.length !== count) throw new Error(`Open-Meteo returned ${list.length} locations, expected ${count}`)
  return list.map(parseHourly)
}

// Whether a forecast starts before `today`: it was fetched on an earlier day.
export const startsBefore = (hourly: HourlyForecast, today: string) => (hourly.time[0] ?? '').slice(0, 10) < today

// Next's data cache (Vercel's too) answers a stale entry at once and refreshes it in the background.
// So the first request at a union nobody opened for days gets an old forecast, whose days may all be
// past (the risk rules then throw "Forecast has no days from today onward"), or a short 5-day strip.
// A forecast that doesn't start today is fetched again, past the cache. `load(true)` skips it.
export async function freshForecast(
  load: (noStore: boolean) => Promise<HourlyForecast[]>,
  today = todayIn(FORECAST_TZ),
): Promise<HourlyForecast[]> {
  const cached = await load(false)
  return cached.some((h) => startsBefore(h, today)) ? load(true) : cached
}

export async function fetchHourlyForecast(lat: number, lon: number): Promise<HourlyForecast> {
  const params = hourlyParams(lat, lon)
  params.set('forecast_days', String(FORECAST_DAYS))
  const url = `${FORECAST_URL}?${params}`
  const [hourly] = await freshForecast(async (noStore) => [parseHourly(await fetchJson(url, REVALIDATE_S, FETCH_TIMEOUT_MS, noStore))])
  return hourly
}

// The 5-day forecast for several points in one request (the map's unions).
export async function fetchHourlyForecastMany(points: { lat: number; lon: number }[]): Promise<HourlyForecast[]> {
  const params = hourlyParams(
    points.map((p) => p.lat),
    points.map((p) => p.lon),
  )
  params.set('forecast_days', String(FORECAST_DAYS))
  const url = `${FORECAST_URL}?${params}`
  return freshForecast(async (noStore) => parseHourlyMany(await fetchJson(url, REVALIDATE_S, MANY_TIMEOUT_MS, noStore), points.length))
}

// The last `pastDays` days (modelled, no archive delay) through today, for the season ledger.
export function fetchHourlyPast(lat: number, lon: number, pastDays: number): Promise<HourlyForecast> {
  const params = hourlyParams(lat, lon)
  params.set('past_days', String(Math.min(Math.max(pastDays, 0), MAX_PAST_DAYS)))
  params.set('forecast_days', '1')
  return fetchHourly(`${FORECAST_URL}?${params}`, REVALIDATE_S, FETCH_TIMEOUT_MS)
}

// Observed weather for start..end inclusive, as YYYY-MM-DD local dates, with hourly rain.
// Days not yet in the archive come back as nulls.
export function fetchHourlyArchive(
  lat: number,
  lon: number,
  start: string,
  end: string,
  timeoutMs = FETCH_TIMEOUT_MS,
): Promise<HourlyForecast> {
  const params = hourlyParams(lat, lon)
  params.set('hourly', 'temperature_2m,relative_humidity_2m,precipitation')
  params.set('start_date', start)
  params.set('end_date', end)
  return fetchHourly(`${ARCHIVE_URL}?${params}`, ARCHIVE_REVALIDATE_S, timeoutMs)
}

// What the live app's forecast model gave for start..end (YYYY-MM-DD local dates), with hourly rain:
// the same source as Home's risk, replayed. Only from HISTORICAL_FORECAST_FROM.
export function fetchHourlyHistoricalForecast(
  lat: number,
  lon: number,
  start: string,
  end: string,
  timeoutMs = FETCH_TIMEOUT_MS,
): Promise<HourlyForecast> {
  const params = hourlyParams(lat, lon)
  params.set('hourly', 'temperature_2m,relative_humidity_2m,precipitation')
  params.set('start_date', start)
  params.set('end_date', end)
  return fetchHourly(`${HISTORICAL_FORECAST_URL}?${params}`, ARCHIVE_REVALIDATE_S, timeoutMs)
}

// NASA POWER (MERRA-2 reanalysis, ~50 km), a second source of past weather for the backtest, to
// check the rule against more than one model. Its "LST" is local solar time: at 89–90°E within a
// few minutes of Bangladesh time, so hours line up with Open-Meteo's.
const NASA_POWER_URL = 'https://power.larc.nasa.gov/api/temporal/hourly/point'
const NASA_FILL = -999

type NasaPowerResponse = { properties?: { parameter?: { T2M?: unknown; RH2M?: unknown; PRECTOTCORR?: unknown } } }

const isSeries = (v: unknown): v is Record<string, number> => typeof v === 'object' && v !== null && !Array.isArray(v)

// Hourly series keyed "YYYYMMDDHH" become the same shape as Open-Meteo's. Fill values are missing.
export function parseNasaPower(body: unknown): HourlyForecast {
  const parameter = (body as NasaPowerResponse)?.properties?.parameter
  const t2m = parameter?.T2M
  const rh = parameter?.RH2M
  // Rain (mm/hour, bias-corrected) is optional: older calls didn't ask for it.
  const rain = parameter?.PRECTOTCORR
  if (!isSeries(t2m) || !isSeries(rh) || (rain !== undefined && !isSeries(rain))) throw new Error('NASA POWER returned malformed hourly data')
  const reading = (v: unknown) => (typeof v === 'number' && v !== NASA_FILL ? v : null)
  const keys = Object.keys(t2m).sort()
  const hourly: HourlyForecast = {
    time: keys.map((k) => `${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6, 8)}T${k.slice(8, 10)}:00`),
    temperature: keys.map((k) => reading(t2m[k])),
    humidity: keys.map((k) => reading(rh[k])),
  }
  if (isSeries(rain)) hourly.precipitation = keys.map((k) => reading(rain[k]))
  return hourly
}

// Reanalysis weather for start..end inclusive (YYYY-MM-DD local dates), with hourly rain. Slow: allow ~30 s a winter.
export async function fetchHourlyNasaPower(
  lat: number,
  lon: number,
  start: string,
  end: string,
  timeoutMs = FETCH_TIMEOUT_MS,
): Promise<HourlyForecast> {
  const params = new URLSearchParams({
    parameters: 'T2M,RH2M,PRECTOTCORR',
    community: 'AG',
    latitude: coord(lat),
    longitude: coord(lon),
    start: start.replaceAll('-', ''),
    end: end.replaceAll('-', ''),
    format: 'JSON',
    'time-standard': 'LST',
  })
  return parseNasaPower(await fetchJson(`${NASA_POWER_URL}?${params}`, ARCHIVE_REVALIDATE_S, timeoutMs))
}
