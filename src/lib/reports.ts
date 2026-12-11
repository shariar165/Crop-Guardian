// Area reports («এলাকার খবর»): a farmer's own photo result, added with one tap and counted per
// union and upazila, shown on Home and the map and texted to farmers nearby. The pure rules live
// here; the table is in src/lib/reportDb.ts and the SMS run in src/lib/alertRun.ts.
//
// A report holds the date, union, crop and class, never the photo or anything finer than the union.
// Only signed-in phones report, each once per crop and class every REPORT_WINDOW_DAYS, so one
// phone can't make a number. Small numbers are never shown, so a count can't point at one farm.
// Every count is the app's (experimental) reading of farmers' photos: labelled «যাচাই হয়নি» and
// kept apart from the cases an officer confirmed.
import { cropsInField } from '@/lib/alerts'
import { unionById, upazilaOf } from '@/lib/areas'
import { toBnDigits } from '@/lib/bn'
import { type CropId, isCropId } from '@/lib/crops'
import { addDays, daysBetween, isIsoDate } from '@/lib/dates'
import { contentOf } from '@/lib/diagnosis/content'
import { PHOTO_SPECS, reportableClasses } from '@/lib/diagnosis/crops'
import type { Field } from '@/lib/fieldList'

// How long a report counts, and how long before the same phone can count again for that crop and
// class. Also the gap between two area SMS about the same thing.
export const REPORT_WINDOW_DAYS = 14
// The fewest phones a count is shown for: per union, and per upazila (also the SMS threshold).
export const MIN_UNION = 3
export const MIN_UPAZILA = 5

export const UNVERIFIED = 'যাচাই হয়নি'

// 'photo': the model was sure. 'answer': the farmer's answers narrowed the photos down to it.
export type ReportSource = 'photo' | 'answer'
const SOURCES: ReportSource[] = ['photo', 'answer']

// What the phone sends to POST /api/reports, and all that is kept of it besides who sent it.
export type Report = { date: string; unionId: string; crop: CropId; classId: string; source: ReportSource }

// Whether a report dated `date` counts on `today`: the last REPORT_WINDOW_DAYS days, today included.
export const inWindow = (date: string, today: string) => date <= today && date > addDays(today, -REPORT_WINDOW_DAYS)

// The parsed report, or why it was refused. Fields other than these five (a photo, a location) are
// dropped, so nothing finer than the union can be stored.
export function parseReport(json: unknown, today: string): Report | { error: string } {
  if (typeof json !== 'object' || json === null) return { error: 'report must be an object' }
  const r = json as Record<string, unknown>

  // A phone whose clock runs a little ahead may send tomorrow: that is today.
  const raw = typeof r.date === 'string' && isIsoDate(r.date) ? r.date : null
  const date = raw === addDays(today, 1) ? today : raw
  if (date === null || !inWindow(date, today)) return { error: 'bad date' }

  // Stored by its full id, also when the phone still has an old bare Shibganj one.
  const union = typeof r.unionId === 'string' ? unionById(r.unionId) : undefined
  if (!union) return { error: 'unknown unionId' }

  if (!isCropId(r.crop)) return { error: 'bad crop' }
  if (typeof r.classId !== 'string' || !reportableClasses(r.crop).includes(r.classId)) return { error: 'bad classId' }
  if (!SOURCES.includes(r.source as ReportSource)) return { error: 'bad source' }

  return { date, unionId: union.id, crop: r.crop, classId: r.classId, source: r.source as ReportSource }
}

// Whether a phone that reported this crop and class on `earlier` dates may not report `date`: one
// within REPORT_WINDOW_DAYS either way (a report kept offline can arrive late).
export const isRepeat = (earlier: string[], date: string) =>
  earlier.some((d) => Math.abs(daysBetween(d, date)) < REPORT_WINDOW_DAYS)

// A stored report, as counted.
export type ReportRow = { userId: string; crop: CropId; classId: string; unionId: string; date: string }

// The phones that reported a crop and class in an area (a union or upazila id) in the window.
export type AreaCount = { area: string; crop: CropId; classId: string; n: number }
export type AreaCounts = { unions: AreaCount[]; upazilas: AreaCount[] }

// Counts each phone once per area, crop and class in the window, and leaves out every count below
// its area's threshold. Biggest first.
export function countsByArea(rows: ReportRow[], today: string): AreaCounts {
  const unions = new Map<string, Set<string>>()
  const upazilas = new Map<string, Set<string>>()
  const add = (m: Map<string, Set<string>>, key: string, user: string) => m.set(key, (m.get(key) ?? new Set()).add(user))
  for (const r of rows) {
    const union = unionById(r.unionId)
    if (!union || !inWindow(r.date, today)) continue
    add(unions, `${union.id}|${r.crop}|${r.classId}`, r.userId)
    add(upazilas, `${upazilaOf(union).id}|${r.crop}|${r.classId}`, r.userId)
  }
  const shown = (m: Map<string, Set<string>>, min: number): AreaCount[] =>
    [...m]
      .filter(([, users]) => users.size >= min)
      .map(([key, users]) => {
        const [area, crop, classId] = key.split('|')
        return { area, crop: crop as CropId, classId, n: users.size }
      })
      .sort((a, b) => b.n - a.n || a.area.localeCompare(b.area) || a.classId.localeCompare(b.classId))
  return { unions: shown(unions, MIN_UNION), upazilas: shown(upazilas, MIN_UPAZILA) }
}

// A count in Bengali digits. Three digits would not fit an SMS, and nowhere has that many yet.
export const countBn = (n: number) => (n > 99 ? '৯৯+' : toBnDigits(n))

const labelOf = (crop: CropId, classId: string) => PHOTO_SPECS[crop].labelsBn[classId] ?? classId

// "ব্লাস্ট ৫ জন, বাদামি দাগ ৬ জন": one area's counts for a crop, biggest first.
export const countList = (counts: AreaCount[]) => counts.map((c) => `${labelOf(c.crop, c.classId)} ${countBn(c.n)} জন`).join(', ')

// Home's line for the farmer's upazila and the crop shown, or null when nothing reached the threshold:
// «আপনার উপজেলায় ১৪ দিনে: ব্লাস্ট ৫ জন (যাচাই হয়নি)».
export function upazilaLine(counts: AreaCount[], upazilaId: string, crop: CropId): string | null {
  const here = counts.filter((c) => c.area === upazilaId && c.crop === crop)
  if (here.length === 0) return null
  return `আপনার উপজেলায় ${toBnDigits(REPORT_WINDOW_DAYS)} দিনে: ${countList(here)} (${UNVERIFIED})`
}

// The area SMS, one Bengali SMS long (≤ 70, tested for every crop and class):
// «সবুজবিধি: উপজেলায় ৫ জনের ধানে ব্লাস্ট (যাচাই হয়নি, পরীক্ষামূলক)».
export function reportSms(crop: CropId, classId: string, n: number): string {
  const name = contentOf(crop, classId)?.smsName
  if (!name) throw new Error(`${crop}.${classId} has no smsName`)
  return `সবুজবিধি: উপজেলায় ${countBn(n)} জনের ${name} (${UNVERIFIED}, পরীক্ষামূলক)`
}

// The key of an area SMS already sent to a farmer, with the date it was sent.
export const smsKey = (upazilaId: string, crop: CropId, classId: string) => `${upazilaId}|${crop}|${classId}`

export type ReportAlert = { upazilaId: string; crop: CropId; classId: string; n: number }

// The one area SMS a farmer gets today, or null: the biggest count in their upazila that reached the
// threshold, for a crop in their fields, that they haven't been texted about in REPORT_WINDOW_DAYS.
// One a day at most; any other waits for the next run.
export function reportAlertFor(
  subscriber: { unionId: string; fields: Field[] },
  upazilaCounts: AreaCount[],
  sent: Record<string, string>,
  today: string,
): ReportAlert | null {
  const union = unionById(subscriber.unionId)
  if (!union) return null
  const upazilaId = upazilaOf(union).id
  const crops = cropsInField(subscriber.fields, today)
  const due = upazilaCounts.filter((c) => {
    if (c.area !== upazilaId || c.n < MIN_UPAZILA || !crops.includes(c.crop)) return false
    const last = sent[smsKey(upazilaId, c.crop, c.classId)]
    return last === undefined || daysBetween(last, today) >= REPORT_WINDOW_DAYS
  })
  const top = due.sort((a, b) => b.n - a.n)[0]
  return top ? { upazilaId, crop: top.crop, classId: top.classId, n: top.n } : null
}
