// The phone's side of area reports (src/lib/reports.ts): what a result may add, sending it to
// POST /api/reports, and what became of it, kept in localStorage so the result screen remembers and
// a report made offline is sent later (src/components/CaseSync.tsx). Never the photo.
import type { DiagnosisRecord } from '@/lib/captureStore'
import type { CropId } from '@/lib/crops'
import { dateOf } from '@/lib/dates'
import { store } from '@/lib/deviceStore'
import { cropOfRecord, reportableClasses } from '@/lib/diagnosis/crops'
import { finalOf } from '@/lib/diagnosis/flow'

export const REPORTS_KEY = 'crop-guardian:area-reports'
// Enough to remember the last few results; older ones can't count any more anyway.
const KEEP = 30

export type ReportPayload = { date: string; unionId: string; crop: CropId; classId: string; source: 'photo' | 'answer' }

// 'counted': on the server. 'repeat': this phone had already counted for it. 'offline': waiting to be sent.
export type ReportState = 'counted' | 'repeat' | 'offline'
export type SavedReport = ReportPayload & { diagnosedAt: number; state: ReportState }

// The crop and class a result may add: a disease or pest the model was sure of, or the farmer's
// answers narrowed it to. Never a healthy leaf, an unsure result, or a showcase sample leaf.
export function reportableOf(record: DiagnosisRecord): { crop: CropId; classId: string; source: ReportPayload['source'] } | null {
  if (record.sample) return null
  const final = finalOf(record)
  const crop = cropOfRecord(record)
  if (!final || !reportableClasses(crop).includes(final.id)) return null
  return { crop, classId: final.id, source: final.via === 'model' ? 'photo' : 'answer' }
}

// What the phone sends: the diagnosis date and the farmer's union, nothing finer.
export function reportPayload(record: DiagnosisRecord, unionId: string): ReportPayload | null {
  const what = reportableOf(record)
  return what && { date: dateOf(record.createdAt), unionId, ...what }
}

const STATES: ReportState[] = ['counted', 'repeat', 'offline']

export function parseSaved(raw: string | null): SavedReport[] {
  try {
    const list: unknown = JSON.parse(raw ?? '[]')
    return Array.isArray(list)
      ? list.filter((r): r is SavedReport => typeof r?.diagnosedAt === 'number' && STATES.includes(r.state) && typeof r.classId === 'string')
      : []
  } catch {
    return []
  }
}

const readSaved = (): SavedReport[] => {
  try {
    return parseSaved(localStorage.getItem(REPORTS_KEY))
  } catch {
    return []
  }
}

// The saved report of this diagnosis, if any.
export const savedFor = (list: SavedReport[], record: DiagnosisRecord) => list.find((r) => r.diagnosedAt === record.createdAt)

function save(report: SavedReport | { diagnosedAt: number; remove: true }) {
  const rest = readSaved().filter((r) => r.diagnosedAt !== report.diagnosedAt)
  const list = 'remove' in report ? rest : [...rest, report]
  store(REPORTS_KEY, JSON.stringify(list.slice(-KEEP)))
}

// Only the five fields leave the phone.
const payloadOf = ({ date, unionId, crop, classId, source }: ReportPayload): ReportPayload => ({ date, unionId, crop, classId, source })

export type SendOutcome = 'counted' | 'repeat' | 'signedOut' | 'refused' | 'failed'

export async function sendReport(payload: ReportPayload): Promise<SendOutcome> {
  try {
    const res = await fetch('/api/reports', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payloadOf(payload)) })
    if (res.status === 401) return 'signedOut'
    // Too old by now, or a class the server doesn't take: trying again won't help.
    if (res.status === 400) return 'refused'
    if (!res.ok) return 'failed'
    return (await res.json()).counted ? 'counted' : 'repeat'
  } catch (err) {
    console.error('Could not send the area report', err)
    return 'failed'
  }
}

// Sends a result's report and remembers the outcome. Signed out, nothing is kept: the screen asks
// the farmer to sign in and tap again.
export async function addReport(record: DiagnosisRecord, payload: ReportPayload): Promise<SendOutcome> {
  const outcome = await sendReport(payload)
  const diagnosedAt = record.createdAt
  if (outcome === 'counted' || outcome === 'repeat') save({ ...payload, diagnosedAt, state: outcome })
  else if (outcome === 'failed') save({ ...payload, diagnosedAt, state: 'offline' })
  return outcome
}

// Sends the reports made offline. Stops at the first that can't go: the rest wait for the next try.
export async function syncReports(): Promise<void> {
  for (const r of readSaved().filter((x) => x.state === 'offline')) {
    const outcome = await sendReport(payloadOf(r))
    if (outcome === 'counted' || outcome === 'repeat') save({ ...r, state: outcome })
    else if (outcome === 'refused') save({ diagnosedAt: r.diagnosedAt, remove: true })
    else return
  }
}
