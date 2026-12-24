// The afternoon SMS run: every farmer with alerts on hears about danger today or tomorrow for the
// crops in their field, at their union, and about a disease many phones in their upazila reported
// (src/lib/reports.ts). Called by the cron route (src/app/api/cron/alerts).
import 'server-only'
import { claimAlert, listSubscribers, releaseAlert, type Subscriber } from '@/lib/alertDb'
import { alertMessage, cropsToAlert, nextAlert } from '@/lib/alerts'
import { type Place, placeOf, unionById } from '@/lib/areas'
import { type CropId, ruleOf } from '@/lib/crops'
import { todayIn } from '@/lib/dates'
import { claimReportSms, recentReports, releaseReportSms, sentReportSms } from '@/lib/reportDb'
import { countsByArea, reportAlertFor, reportSms, smsKey } from '@/lib/reports'
import type { RiskAssessment } from '@/lib/risk'
import { sendSms } from '@/lib/sms'
import { fetchHourlyForecastMany, type HourlyForecast } from '@/lib/weather'

// Unions per Open-Meteo request: one upazila's worth takes it 3–4 s.
const FORECAST_CHUNK = 50
// An alert sent late in the evening is still worth it; one the next morning is not.
const ALERT_TTL_S = 6 * 60 * 60
// Below sign-in codes, which use priority 100, so a farmer signing in isn't kept waiting.
const ALERT_PRIORITY = 0
// After this many SMS fail in a row, the gateway phone is off or out of credit. The rest aren't tried
// today: each would wait out its timeout, until the whole run is cut off.
const GIVE_UP_AFTER = 3

export type AlertRunResult = {
  subscribers: number
  sent: number
  skipped: number
  failed: number
  // Area-report SMS (one per farmer at most), counted apart from the weather alerts.
  // `unavailable`: the reports couldn't be read, so none was checked.
  reports: { sent: number; skipped: number; failed: number; unavailable?: true }
}

// The SMS gateway through one run. `send` says whether the SMS went out.
function gateway() {
  let failedInARow = 0
  return {
    isDown: () => failedInARow >= GIVE_UP_AFTER,
    async send(s: Subscriber, text: string): Promise<boolean> {
      try {
        await sendSms(s.phone, text, process.env, { ttlS: ALERT_TTL_S, priority: ALERT_PRIORITY })
        failedInARow = 0
        return true
      } catch (err) {
        failedInARow++
        console.error(`SMS failed for ${s.userId}`, err)
        return false
      }
    },
  }
}

// One forecast per place, keyed by placeKey. A failed request leaves its places out.
async function forecasts(places: Map<string, Place>): Promise<Map<string, HourlyForecast>> {
  const byPlace = new Map<string, HourlyForecast>()
  const keys = [...places.keys()]
  for (let i = 0; i < keys.length; i += FORECAST_CHUNK) {
    const chunk = keys.slice(i, i + FORECAST_CHUNK)
    try {
      const list = await fetchHourlyForecastMany(chunk.map((k) => places.get(k)!))
      chunk.forEach((k, j) => byPlace.set(k, list[j]))
    } catch (err) {
      // Those farmers are skipped today; the others still hear.
      console.error(`Alert forecasts failed for ${chunk.length} places`, err)
    }
  }
  return byPlace
}

// An unknown union (e.g. renamed since) falls back to the default place, as Home does.
const placeKey = (s: Subscriber) => placeOf(unionById(s.unionId)).union?.id ?? 'default'

export async function runAlerts(today = todayIn()): Promise<AlertRunResult> {
  const subscribers = await listSubscribers()
  const result: AlertRunResult = { subscribers: subscribers.length, sent: 0, skipped: 0, failed: 0, reports: { sent: 0, skipped: 0, failed: 0 } }
  const places = new Map(subscribers.map((s) => [placeKey(s), placeOf(unionById(s.unionId))]))
  const byPlace = await forecasts(places)

  const assessed = new Map<string, RiskAssessment | null>()
  const assess = (place: string, crop: CropId): RiskAssessment | null => {
    const key = `${place}:${crop}`
    if (!assessed.has(key)) {
      const hourly = byPlace.get(place)
      let risk: RiskAssessment | null = null
      try {
        risk = hourly ? ruleOf(crop).assess(hourly, today) : null
      } catch (err) {
        console.error(`Alert risk failed for ${key}`, err)
      }
      assessed.set(key, risk)
    }
    return assessed.get(key)!
  }

  // One at a time: the SMS gateway is a single phone.
  const sms = gateway()
  for (const s of subscribers) {
    for (const crop of cropsToAlert(s.fields, today)) {
      const risk = assess(placeKey(s), crop)
      if (!risk) {
        result.failed++
        continue
      }
      const previous = s.lastDanger[crop] ?? null
      const next = nextAlert(risk.days, previous)
      if (!next) continue
      const sending = next.send !== -1
      // Not claimed, so tomorrow's run warns them if the danger lasts.
      if (sending && sms.isDown()) {
        result.failed++
        continue
      }
      if (!(await claimAlert(s.userId, crop, previous, next.lastDanger, sending)) || !sending) {
        result.skipped++
        continue
      }
      if (await sms.send(s, alertMessage(crop, risk.days, next.send))) result.sent++
      else {
        await releaseAlert(s.userId, crop, previous).catch((e) => console.error('Alert release failed', e))
        result.failed++
      }
    }
  }
  await runReportAlerts(subscribers, today, sms, result.reports)
  return result
}

// After the weather alerts, which matter more: each farmer hears about at most one disease that
// reached the threshold in their upazila. A failure here leaves the weather alerts already sent.
async function runReportAlerts(subscribers: Subscriber[], today: string, sms: ReturnType<typeof gateway>, result: AlertRunResult['reports']) {
  const loaded = await Promise.all([recentReports(today).then((rows) => countsByArea(rows, today)), sentReportSms()]).catch((err) => {
    console.error('Area reports unavailable for SMS', err)
    return null
  })
  if (!loaded) {
    result.unavailable = true
    return
  }
  const [counts, sent] = loaded
  if (counts.upazilas.length === 0) return
  for (const s of subscribers) {
    const previousSent = sent.get(s.userId) ?? {}
    const alert = reportAlertFor(s, counts.upazilas, previousSent, today)
    if (!alert) continue
    if (sms.isDown()) {
      result.failed++
      continue
    }
    const slot = { userId: s.userId, upazilaId: alert.upazilaId, crop: alert.crop, classId: alert.classId }
    const previous = previousSent[smsKey(alert.upazilaId, alert.crop, alert.classId)] ?? null
    if (!(await claimReportSms(slot, previous, today))) {
      result.skipped++
      continue
    }
    if (await sms.send(s, reportSms(alert.crop, alert.classId, alert.n))) result.sent++
    else {
      await releaseReportSms(slot, previous).catch((e) => console.error('Area-report release failed', e))
      result.failed++
    }
  }
}
