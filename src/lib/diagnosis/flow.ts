// Which screen a diagnosis belongs on, and its final answer once the farmer has answered questions.
import type { DiagnosisRecord } from '@/lib/captureStore'
import { contentOf } from './content'
import { cropOfRecord, mustConfirm } from './crops'
import { confirmedBy, type Question, QUESTIONS, remainingAfter } from './questions'

// `confirmed`: the farmer said "yes" to the class's hallmark question. Advice that destroys plants
// (`confirmedSteps` in content.ts) is shown only then.
export type Final = { id: string; via: 'model' | 'questions'; confirmed: boolean }

// The photos were sure, but of a disease this crop's photos may not name alone (`confirmDiseases`
// in crops.ts): it goes to the questions as one candidate, and the screens don't name it yet.
export function toConfirm(record: DiagnosisRecord): boolean {
  const { decision, candidates } = record.result
  return decision === 'confident' && mustConfirm(cropOfRecord(record), candidates[0])
}

const asksQuestions = (record: DiagnosisRecord) => record.result.decision === 'uncertain' || toConfirm(record)

// The one class left: from the model, or from the farmer's answers when the photos were uncertain
// or needed confirming. A class that needs confirming is final only after the farmer's "yes".
export function finalOf(record: DiagnosisRecord): Final | null {
  const { result, answers } = record
  const crop = cropOfRecord(record)
  if (result.decision === 'unknown') return null
  if (result.decision === 'confident' && !toConfirm(record)) return { id: result.candidates[0], via: 'model', confirmed: false }
  const left = remainingAfter(result.candidates, answers, crop)
  if (left.length !== 1) return null
  const confirmed = confirmedBy(left[0], answers, crop)
  return confirmed || !mustConfirm(crop, left[0]) ? { id: left[0], via: 'questions', confirmed } : null
}

// After the farmer didn't confirm a class ("no" or "জানি না" to its hallmark): what to look for
// next, from that class's `notConfirmed`.
export function notConfirmedHints(record: DiagnosisRecord): string[] {
  const crop = cropOfRecord(record)
  const doubted = (q: Question) => record.answers.some((a) => a.question === q.id && a.answer !== 'yes')
  return QUESTIONS[crop].flatMap((q) => (q.confirms && doubted(q) ? (contentOf(crop, q.confirms)?.notConfirmed ?? []) : []))
}

export function belongsOn(path: string, record: DiagnosisRecord): boolean {
  if (path === '/result') return finalOf(record) !== null
  if (path === '/questions' || path === '/result/uncertain') return asksQuestions(record)
  return path === '/unknown' && record.result.decision === 'unknown'
}

// Where a diagnosis opens, straight after the photos or later.
export const screenFor = (record: DiagnosisRecord) =>
  finalOf(record) ? '/result' : asksQuestions(record) ? '/result/uncertain' : '/unknown'
