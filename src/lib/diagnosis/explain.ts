// The words on the result screens, from real inputs only: the model's decisions, today's weather risk,
// and the farmer's answers.
import { bnGenitive, toBnDigits } from '@/lib/bn'
import type { CropId } from '@/lib/crops'
import { DAY_STATE, type Risk } from '@/lib/data'
import type { DiagnosisRecord } from '@/lib/captureStore'
import type { CombinedResult } from './combine'
import type { DiagnosisConfig } from './config'
import { cropOfRecord, mustConfirm, PHOTO_SPECS } from './crops'
import type { PhotoResult } from './decide'
import { finalOf } from './flow'

// "ছবিতে মিলেছে", not "নিশ্চিত": it sits next to "পরীক্ষামূলক", and the model can be wrong.
export const CONFIDENCE_WORD = { confident: 'ছবিতে মিলেছে', uncertain: 'নিশ্চিত নই', unknown: 'চিনতে পারিনি' } as const

// A disease the photos were sure of on a crop where the farmer must confirm it (`confirmDiseases` in
// crops.ts): the model's guess, shown to the officer, never "ছবিতে মিলেছে".
export const GUESS_WORD = 'ছবিতে মনে হচ্ছে'

export const sureWord = (crop: CropId, id: string) => (mustConfirm(crop, id) ? GUESS_WORD : CONFIDENCE_WORD.confident)

type Labels = Pick<DiagnosisConfig, 'labelsBn'>

export const labelOf = (id: string, config: Labels) => config.labelsBn[id] ?? id

// A whole diagnosis in a word or two, for the link back to it: the final answer's name, or why there is
// none. A disease still waiting for the farmer's "yes" isn't named.
export function resultWord(record: DiagnosisRecord): string {
  const final = finalOf(record)
  return final ? labelOf(final.id, PHOTO_SPECS[cropOfRecord(record)]) : CONFIDENCE_WORD[record.result.decision === 'unknown' ? 'unknown' : 'uncertain']
}

// "নাবি ধসা বা আগাম ধসা"
export const orList = (ids: string[], config: Labels) => ids.map((id) => labelOf(id, config)).join(' বা ')

function photoWord(photo: PhotoResult, config: DiagnosisConfig, crop: CropId): string {
  if (photo.decision === 'unknown') return CONFIDENCE_WORD.unknown
  if (photo.decision === 'uncertain') return `${orList(photo.candidates, config)} (${CONFIDENCE_WORD.uncertain})`
  const id = photo.candidates[0]
  return `${labelOf(id, config)} (${sureWord(crop, id)})`
}

// One photo's result inside a sentence: "নাবি ধসার মতো".
function photoPhrase(photo: PhotoResult, config: DiagnosisConfig): string {
  if (photo.decision === 'unknown') return 'কিছু চেনা যায়নি'
  if (photo.decision === 'uncertain') return `${orList(photo.candidates, config)} (${CONFIDENCE_WORD.uncertain})`
  return `${bnGenitive(labelOf(photo.candidates[0], config))} মতো`
}

// What each photo showed: "দুই ছবিতেই একই ফল: ব্লাস্ট (ছবিতে মিলেছে)", or when they differ
// "উপরের ছবিতে নাবি ধসার মতো, নিচেরটায় সুস্থের মতো".
export function photoLine(result: CombinedResult, config: DiagnosisConfig, crop: CropId): string {
  const { top, under } = result.photos
  if (photoWord(top, config, crop) === photoWord(under, config, crop)) return `দুই ছবিতেই একই ফল: ${photoWord(top, config, crop)}`
  const names = PHOTO_SPECS[crop].photos
  return `${names.top.inPhoto} ${photoPhrase(top, config)}, ${names.under.inPhoto} ${photoPhrase(under, config)}`
}

export type TodayRisk = { today: Risk; reason: string } | 'unavailable'

export function riskLine(risk: TodayRisk, crop: CropId): string {
  if (risk === 'unavailable') return 'আজকের আবহাওয়ার তথ্য পাওয়া যায়নি (নেট নেই)'
  return `আজ এলাকায় ${PHOTO_SPECS[crop].riskLabel ?? 'আবহাওয়া-ঝুঁকি'}: ${DAY_STATE[risk.today].word}। ${risk.reason}`
}

// The words under a result the farmer's answers narrowed down: they aren't calibrated like the model, so
// it isn't called "sure".
export const BY_ANSWERS = 'ছবি আর আপনার উত্তর মিলিয়ে'
export const NARROWED = { confirmed: 'আপনার উত্তরে লক্ষণ মিলেছে', other: 'তালিকা ছোট হয়ে একটায় এসেছে' }
export const DONT_GUESS = 'আন্দাজে ওষুধ না দিয়ে কৃষি কর্মকর্তাকে দেখানোই ভালো'

// /result/uncertain. `neutral`: one disease the farmer must confirm, which isn't named yet.
export function uncertainWords({ neutral, candidates, asks }: { neutral: boolean; candidates: number; asks: number }) {
  const ask = `${toBnDigits(asks)}টা প্রশ্নের উত্তর দিন`
  return neutral
    ? { ask, heading: 'ছবি দেখে নিশ্চিত হওয়া যায় না', lead: `${ask}, তারপর করণীয় বলব।` }
    : { ask, heading: `${toBnDigits(candidates)}টার যেকোনোটা হতে পারে`, lead: 'ভুল ওষুধ এড়াতে আমি আন্দাজে একটা নাম বলব না।' }
}

// /unknown: whether the photos were good enough to blame something else.
export const PHOTO_NOTE = {
  clear: 'ছবি পরিষ্কার ছিল, তাই এটা অন্য কোনো সমস্যা হতে পারে',
  unclear: 'ছবি পুরো পরিষ্কার ছিল না — আলোয় স্থির হাতে আবার তুলে দেখুন',
}

// The classes this model can recognise, for the "can't identify" screen.
export const knownWords = (config: Pick<DiagnosisConfig, 'diseases' | 'labelsBn'>) => `আমি শুধু চিনি: ${knownList(config)}`
export const knownList = (config: Pick<DiagnosisConfig, 'diseases' | 'labelsBn'>) => config.diseases.map((id) => labelOf(id, config)).join(', ')
