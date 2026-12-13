// Questions the farmer can answer by looking at the leaf, to narrow the candidates the photos left.
// Each answer rules out classes (by class id); "জানি না" rules out nothing. Each crop has its own,
// with ids unique across crops, since answers are stored by question id.
import type { Answer, AnswerRecord } from '@/lib/captureStore'
import type { CropId } from '@/lib/crops'
import { mustConfirm } from './crops'

export type AnswerArtKind =
  | 'rings' | 'plain' | 'spores' | 'noSpores'
  | 'riceSpots' | 'riceClean' | 'riceEye' | 'riceRound' | 'riceTipDry' | 'riceStunted' | 'riceTall' | 'riceSheath' | 'riceSheathClean'
  | 'brinjalSpots' | 'brinjalClean' | 'brinjalDots' | 'brinjalPlainSpot' | 'brinjalBored' | 'brinjalSound' | 'brinjalRings'
  | 'brinjalGrey' | 'brinjalPowder' | 'brinjalMosaic'

export type Question = {
  id: string
  text: string
  // What the answer is about, for "আপনার উত্তর: …".
  subject: string
  art: { yes: AnswerArtKind; no: AnswerArtKind }
  rulesOut: { yes: string[]; no: string[] }
  // The class whose hallmark the question asks about: asked only while that class is a candidate,
  // so a "yes" never points to a disease the question wasn't about.
  about?: string
  // The class a "yes" confirms, on a crop whose diseases the photos may not name alone
  // (`confirmDiseases` in crops.ts): its hallmark, which the farmer has seen on the leaf.
  confirms?: string
}

const POTATO: Question[] = [
  {
    id: 'rings',
    text: 'দাগের ভেতরে কি চাকতির মতো গোল গোল রিং আছে?',
    subject: 'দাগের ভেতরে চাকতির মতো রিং',
    art: { yes: 'rings', no: 'plain' },
    // Rings mean a spot (not healthy) of early blight, not late blight.
    rulesOut: { yes: ['late_blight', 'healthy'], no: ['early_blight'] },
    confirms: 'early_blight',
  },
  {
    id: 'spores',
    // At a patch's edge: potato leaves are hairy underneath, and a farmer could say "yes" to the hairs.
    text: 'পাতা উল্টে দেখুন: বাদামি বা কালো দাগের কিনারায় কি সাদা তুলার মতো আস্তরণ আছে?',
    subject: 'পাতার নিচে দাগের কিনারায় সাদা তুলার মতো আস্তরণ',
    art: { yes: 'spores', no: 'noSpores' },
    // White growth at a patch's edge underneath is late blight's; without it, it isn't late blight.
    rulesOut: { yes: ['early_blight', 'healthy'], no: ['late_blight'] },
    confirms: 'late_blight',
  },
]

// Each asks for one disease's hallmark (Rice Doctor fact sheets, BRRI). "No" rules that disease out;
// "yes" rules out only what can't show it. To review with BRRI or an agronomist.
const PADDY: Question[] = [
  {
    id: 'rice_symptom',
    text: 'পাতায় বা খোলে কি কোনো দাগ, হলুদ ভাব বা শুকানো অংশ আছে?',
    subject: 'পাতায় বা খোলে দাগ, হলুদ ভাব বা শুকানো অংশ',
    art: { yes: 'riceSpots', no: 'riceClean' },
    rulesOut: { yes: ['healthy'], no: ['blast', 'brown_spot', 'bacterial_leaf_blight', 'tungro', 'sheath_blight'] },
    about: 'healthy',
  },
  {
    id: 'rice_eye',
    text: 'দাগগুলো কি চোখের মতো লম্বাটে, দুই মাথা সরু, মাঝখানটা ছাই রঙের?',
    subject: 'চোখের মতো লম্বাটে, মাঝে ছাই রঙের দাগ',
    art: { yes: 'riceEye', no: 'riceRound' },
    // Brown spot's are round or oval; BLB and tungro discolour the leaf rather than spot it.
    rulesOut: { yes: ['healthy', 'brown_spot', 'bacterial_leaf_blight', 'tungro'], no: ['blast'] },
    about: 'blast',
  },
  {
    id: 'rice_tip',
    text: 'পাতা কি আগা থেকে কিনারা ধরে হলুদ-সাদাটে হয়ে খড়ের মতো শুকাচ্ছে?',
    subject: 'আগা থেকে কিনারা ধরে খড়ের মতো শুকানো',
    art: { yes: 'riceTipDry', no: 'riceClean' },
    rulesOut: { yes: ['healthy'], no: ['bacterial_leaf_blight'] },
    about: 'bacterial_leaf_blight',
  },
  {
    id: 'rice_stunt',
    text: 'গাছ কি খাটো হয়ে গেছে, কুশি কম, আর পাতা কমলা-হলুদ?',
    subject: 'খাটো গাছ, কম কুশি, কমলা-হলুদ পাতা',
    art: { yes: 'riceStunted', no: 'riceTall' },
    // Spot diseases don't stunt the plant or turn it orange.
    rulesOut: { yes: ['healthy', 'blast', 'brown_spot', 'sheath_blight'], no: ['tungro'] },
    about: 'tungro',
  },
  {
    id: 'rice_sheath',
    text: 'গাছের গোড়ায়, পানির ঠিক ওপরে খোলে কি ধূসর-সবুজ ছোপ ছোপ দাগ আছে?',
    subject: 'গোড়ার খোলে পানির ওপরে ধূসর-সবুজ ছোপ',
    art: { yes: 'riceSheath', no: 'riceSheathClean' },
    rulesOut: { yes: ['healthy', 'tungro'], no: ['sheath_blight'] },
    about: 'sheath_blight',
  },
]

// Drafts, to review with BARI or an agronomist. Each disease and pest has one question asking for its
// hallmark, whose "yes" confirms it (brinjal confirms before naming, see crops.ts); "no" rules it out,
// "yes" only what can't show that sign. Phomopsis comes first: the unseen verticillium wilt came out as
// phomopsis 128 of 160 times, and only phomopsis has the black pinpoint dots.
const BRINJAL: Question[] = [
  {
    id: 'brinjal_symptom',
    text: 'পাতা, ডগা বা ফলে কি কোনো দাগ, ছোপ, সাদা গুঁড়া বা ফুটো আছে?',
    subject: 'পাতা, ডগা বা ফলে দাগ, ছোপ, গুঁড়া বা ফুটো',
    art: { yes: 'brinjalSpots', no: 'brinjalClean' },
    rulesOut: {
      yes: ['healthy'],
      no: ['phomopsis_blight', 'shoot_fruit_borer', 'alternaria_leaf_spot', 'cercospora_leaf_spot', 'powdery_mildew', 'mosaic_virus'],
    },
    about: 'healthy',
  },
  {
    id: 'brinjal_dots',
    text: 'বাদামি দাগের ভেতরে কি আলপিনের মাথার মতো ছোট ছোট কালো বিন্দু আছে? বা ফল পচে তাতে কালো বিন্দু?',
    subject: 'বাদামি দাগে বা পচা ফলে আলপিনের মাথার মতো কালো বিন্দু',
    art: { yes: 'brinjalDots', no: 'brinjalPlainSpot' },
    // Powdery mildew and mosaic make no brown spots to hold the dots.
    rulesOut: { yes: ['healthy', 'powdery_mildew', 'mosaic_virus'], no: ['phomopsis_blight'] },
    about: 'phomopsis_blight',
    confirms: 'phomopsis_blight',
  },
  {
    id: 'brinjal_borer',
    text: 'ডগার আগা কি নেতিয়ে ঝুলে পড়েছে? বা ফলে ছোট ফুটো, ভেতরে পোকার বিষ্ঠা?',
    subject: 'নেতানো ডগা, বা ফলে ফুটো আর পোকার বিষ্ঠা',
    art: { yes: 'brinjalBored', no: 'brinjalSound' },
    rulesOut: { yes: ['healthy'], no: ['shoot_fruit_borer'] },
    about: 'shoot_fruit_borer',
    confirms: 'shoot_fruit_borer',
  },
  {
    id: 'brinjal_rings',
    text: 'পাতার দাগের ভেতরে কি চাকতির মতো গোল গোল রিং আছে?',
    subject: 'পাতার দাগের ভেতরে চাকতির মতো রিং',
    art: { yes: 'brinjalRings', no: 'brinjalPlainSpot' },
    rulesOut: { yes: ['healthy', 'powdery_mildew', 'mosaic_virus', 'shoot_fruit_borer'], no: ['alternaria_leaf_spot'] },
    about: 'alternaria_leaf_spot',
    confirms: 'alternaria_leaf_spot',
  },
  {
    id: 'brinjal_grey',
    text: 'পাতার দাগগুলো কি এলোমেলো আকারের, হলদে-বাদামি, আর পাতা উল্টালে দাগের ওপর ধূসর আস্তরণ?',
    subject: 'এলোমেলো হলদে-বাদামি দাগ, নিচে ধূসর আস্তরণ',
    art: { yes: 'brinjalGrey', no: 'brinjalPlainSpot' },
    rulesOut: { yes: ['healthy', 'mosaic_virus', 'shoot_fruit_borer'], no: ['cercospora_leaf_spot'] },
    about: 'cercospora_leaf_spot',
    confirms: 'cercospora_leaf_spot',
  },
  {
    id: 'brinjal_powder',
    text: 'পাতায় কি সাদা পাউডারের মতো গুঁড়া আছে, যা আঙুলে ঘষলে উঠে আসে?',
    subject: 'পাতায় আঙুলে উঠে আসা সাদা গুঁড়া',
    art: { yes: 'brinjalPowder', no: 'brinjalClean' },
    rulesOut: { yes: ['healthy'], no: ['powdery_mildew'] },
    about: 'powdery_mildew',
    confirms: 'powdery_mildew',
  },
  {
    id: 'brinjal_mosaic',
    text: 'পাতায় কি হালকা আর গাঢ় সবুজের ছোপ ছোপ নকশা, আর পাতা কুঁচকানো বা ছোট?',
    subject: 'পাতায় হালকা-গাঢ় সবুজের ছোপ, কুঁচকানো বা ছোট পাতা',
    art: { yes: 'brinjalMosaic', no: 'brinjalClean' },
    rulesOut: { yes: ['healthy'], no: ['mosaic_virus'] },
    about: 'mosaic_virus',
    confirms: 'mosaic_virus',
  },
]

export const QUESTIONS: Record<CropId, Question[]> = { potato: POTATO, paddy: PADDY, brinjal: BRINJAL }

const after = (candidates: string[], q: Question, answer: Answer) =>
  answer === 'unsure' ? candidates : candidates.filter((id) => !q.rulesOut[answer].includes(id))

// The candidates left after the answers, in their original order.
export function remainingAfter(candidates: string[], answers: AnswerRecord[], crop: CropId): string[] {
  return answers.reduce((left, a) => {
    const q = QUESTIONS[crop].find((q) => q.id === a.question)
    return q ? after(left, q, a.answer) : left
  }, candidates)
}

// Worth asking only about a class still in the running, if either answer leaves something, and at
// least one answer removes something.
export function splits(q: Question, candidates: string[]): boolean {
  if (q.about && !candidates.includes(q.about)) return false
  const [yes, no] = [after(candidates, q, 'yes'), after(candidates, q, 'no')]
  return yes.length > 0 && no.length > 0 && (yes.length < candidates.length || no.length < candidates.length)
}

const asked = (q: Question, answers: AnswerRecord[]) => answers.some((a) => a.question === q.id)

// Whether the farmer said "yes" to the hallmark of this class.
export const confirmedBy = (id: string, answers: AnswerRecord[], crop: CropId): boolean =>
  QUESTIONS[crop].some((q) => q.confirms === id && answers.some((a) => a.question === q.id && a.answer === 'yes'))

// The one class left still needs the farmer's "yes": the question that confirms it, if not yet asked.
function confirming(id: string, answers: AnswerRecord[], crop: CropId): Question | null {
  if (!mustConfirm(crop, id)) return null
  return QUESTIONS[crop].find((q) => q.confirms === id && !asked(q, answers)) ?? null
}

export function nextQuestion(candidates: string[], answers: AnswerRecord[], crop: CropId): Question | null {
  const left = remainingAfter(candidates, answers, crop)
  if (left.length === 1) return confirming(left[0], answers, crop)
  if (left.length === 0) return null
  return QUESTIONS[crop].find((q) => !asked(q, answers) && splits(q, left)) ?? null
}

// How many questions this run will ask at most, given what is left now.
export function questionCount(candidates: string[], answers: AnswerRecord[], crop: CropId): number {
  const left = remainingAfter(candidates, answers, crop)
  const confirm = left.length === 1 ? confirming(left[0], answers, crop) : null
  const open = left.length > 1 ? QUESTIONS[crop].filter((q) => !asked(q, answers) && splits(q, left)) : confirm ? [confirm] : []
  return answers.length + open.length
}

const ANSWER_TAIL: Record<Answer, string> = { yes: 'আছে', no: 'নেই', unsure: 'আছে কি না জানা নেই' }

export function answerLine({ question, answer }: AnswerRecord, crop: CropId): string | null {
  const q = QUESTIONS[crop].find((q) => q.id === question)
  return q ? `আপনার উত্তর: ${q.subject} ${ANSWER_TAIL[answer]}` : null
}
