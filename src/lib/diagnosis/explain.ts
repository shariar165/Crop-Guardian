// The words on the result screens, from real inputs only: the model's decisions, today's weather risk,
// and the farmer's answers.
import { bnGenitive } from '@/lib/bn'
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

// The classes this model can recognise, for the "can't identify" screen.
export const knownList = (config: DiagnosisConfig) => config.diseases.map((id) => labelOf(id, config)).join(', ')
