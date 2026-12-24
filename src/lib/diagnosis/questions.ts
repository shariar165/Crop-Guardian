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
  | 'maizeSpots' | 'maizeClean' | 'maizeEaten' | 'maizeCigar' | 'maizePlain' | 'maizeBoxes' | 'maizePustules' | 'maizeStreak'
  | 'mangoSpots' | 'mangoClean' | 'mangoPowder' | 'mangoCanker' | 'mangoBlotch' | 'mangoGalls' | 'mangoDieback' | 'mangoTwig' | 'mangoPlain'

export type Question = {
  id: string
  text: string
  // What the answer is about, for "আপনার উত্তর: …" (answerLine).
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

// Drafts from the BWMRI–CIMMYT brochure (fall armyworm, leaf blight) and textbook signs for the rest,
// to review with BWMRI or an agronomist. Each "no" rules its class out; "yes" rules out only what
// can't show that sign. Fall armyworm comes first: it is the costliest, and both leaf blight parity
// photos look like its feeding holes.
const MAIZE: Question[] = [
  {
    id: 'maize_symptom',
    text: 'পাতায় কি কোনো দাগ, রেখা, ফুসকুড়ি বা খাওয়া ফুটো আছে?',
    subject: 'পাতায় দাগ, রেখা, ফুসকুড়ি বা খাওয়া ফুটো',
    art: { yes: 'maizeSpots', no: 'maizeClean' },
    rulesOut: {
      yes: ['healthy'],
      no: ['fall_armyworm', 'leaf_blight', 'gray_leaf_spot', 'common_rust', 'bacterial_leaf_streak'],
    },
    about: 'healthy',
  },
  {
    id: 'maize_armyworm',
    text: 'পাতায় কি জানালার মতো পাতলা স্বচ্ছ দাগ বা খাওয়া ফুটো আছে? বা গাছের মাথার পাকানো কচি পাতার ভেতর কাঠের গুঁড়ার মতো বিষ্ঠা বা পোকা?',
    subject: 'পাতায় স্বচ্ছ জানালার মতো দাগ বা খাওয়া ফুটো, বা মাথার পাতায় বিষ্ঠা',
    art: { yes: 'maizeEaten', no: 'maizeClean' },
    rulesOut: { yes: ['healthy'], no: ['fall_armyworm'] },
    about: 'fall_armyworm',
    confirms: 'fall_armyworm',
  },
  {
    id: 'maize_cigar',
    text: 'পাতায় কি লম্বা, চুরুটের মতো ধূসর-বাদামি দাগ আছে, যা শিরা বরাবর বড় হয়েছে?',
    subject: 'শিরা বরাবর লম্বা, চুরুটের মতো ধূসর-বাদামি দাগ',
    art: { yes: 'maizeCigar', no: 'maizePlain' },
    // Rust makes pustules and the armyworm holes, not long spots.
    rulesOut: { yes: ['healthy', 'common_rust', 'fall_armyworm'], no: ['leaf_blight'] },
    about: 'leaf_blight',
    confirms: 'leaf_blight',
  },
  {
    id: 'maize_boxes',
    text: 'দাগগুলো কি সরু আর চারকোনা, ধার সোজা, দুই শিরার মাঝে আটকে থাকা?',
    subject: 'দুই শিরার মাঝে আটকে থাকা সরু, চারকোনা দাগ',
    art: { yes: 'maizeBoxes', no: 'maizePlain' },
    rulesOut: { yes: ['healthy', 'common_rust', 'fall_armyworm'], no: ['gray_leaf_spot'] },
    about: 'gray_leaf_spot',
    confirms: 'gray_leaf_spot',
  },
  {
    id: 'maize_rust',
    text: 'পাতায় কি ছোট, উঁচু, লালচে-বাদামি ফুসকুড়ি আছে, যা আঙুলে ঘষলে মরিচার মতো গুঁড়া লাগে?',
    subject: 'আঙুলে মরিচার মতো গুঁড়া লাগা ছোট উঁচু ফুসকুড়ি',
    art: { yes: 'maizePustules', no: 'maizeClean' },
    rulesOut: { yes: ['healthy'], no: ['common_rust'] },
    about: 'common_rust',
    confirms: 'common_rust',
  },
  {
    id: 'maize_streak',
    text: 'পাতাটা আলোর দিকে ধরুন: শিরার মাঝে সরু লম্বা রেখা দিয়ে কি আলো আসে, আর রেখার কিনারা ঢেউখেলানো?',
    subject: 'শিরার মাঝে আলো আসা সরু রেখা, কিনারা ঢেউখেলানো',
    art: { yes: 'maizeStreak', no: 'maizePlain' },
    rulesOut: { yes: ['healthy', 'common_rust', 'fall_armyworm'], no: ['bacterial_leaf_streak'] },
    about: 'bacterial_leaf_streak',
    confirms: 'bacterial_leaf_streak',
  },
]

// Signs from the BARI/BAU mango nursery study (2016) and, for gall midge, textbook ones: to review
// with BARI's fruit researchers. Powdery mildew comes first and asks for WHITE powder: the unseen sooty
// mould, a black coating, came out as powdery mildew 59 of 492 times.
const MANGO: Question[] = [
  {
    id: 'mango_symptom',
    text: 'পাতায় কি কোনো দাগ, গুঁড়া, গোটা বা শুকানো অংশ আছে?',
    subject: 'পাতায় দাগ, গুঁড়া, গোটা বা শুকানো অংশ',
    art: { yes: 'mangoSpots', no: 'mangoClean' },
    rulesOut: { yes: ['healthy'], no: ['anthracnose', 'powdery_mildew', 'bacterial_canker', 'die_back', 'gall_midge'] },
    about: 'healthy',
  },
  {
    id: 'mango_powder',
    text: 'কচি পাতায় কি সাদা বা ধূসর পাউডারের মতো গুঁড়া আছে, যা আঙুলে ঘষলে উঠে আসে?',
    subject: 'কচি পাতায় আঙুলে উঠে আসা সাদা বা ধূসর গুঁড়া',
    art: { yes: 'mangoPowder', no: 'mangoClean' },
    rulesOut: { yes: ['healthy'], no: ['powdery_mildew'] },
    about: 'powdery_mildew',
    confirms: 'powdery_mildew',
  },
  {
    id: 'mango_canker',
    text: 'পাতায় কি ছোট ছোট কালো, কোনাচে দাগ আছে, শিরার মাঝে আটকে থাকা, চারপাশে হলুদ বলয়?',
    subject: 'শিরার মাঝে আটকে থাকা ছোট কালো কোনাচে দাগ, চারপাশে হলুদ বলয়',
    art: { yes: 'mangoCanker', no: 'mangoPlain' },
    rulesOut: { yes: ['healthy', 'powdery_mildew'], no: ['bacterial_canker'] },
    about: 'bacterial_canker',
    confirms: 'bacterial_canker',
  },
  {
    id: 'mango_blotch',
    text: 'পাতার আগা বা কিনারা থেকে কি এলোমেলো বাদামি-কালো দাগ ছড়িয়েছে, যাতে পাতা ফুটো বা ছেঁড়া-ছেঁড়া হয়ে গেছে?',
    subject: 'আগা বা কিনারা থেকে ছড়ানো বাদামি-কালো দাগ, পাতা ফুটো বা ছেঁড়া',
    art: { yes: 'mangoBlotch', no: 'mangoPlain' },
    rulesOut: { yes: ['healthy', 'powdery_mildew'], no: ['anthracnose'] },
    about: 'anthracnose',
    confirms: 'anthracnose',
  },
  {
    id: 'mango_galls',
    text: 'পাতার দুই পিঠে কি ছোট ছোট উঁচু গোটা আছে, আঁচিলের মতো?',
    subject: 'পাতার দুই পিঠে আঁচিলের মতো ছোট উঁচু গোটা',
    art: { yes: 'mangoGalls', no: 'mangoClean' },
    rulesOut: { yes: ['healthy'], no: ['gall_midge'] },
    about: 'gall_midge',
    confirms: 'gall_midge',
  },
  {
    id: 'mango_dieback',
    text: 'ডালের আগা থেকে কি পাতা বাদামি হয়ে শুকিয়ে নিচের দিকে নামছে, আর পাতার কিনারা ওপরে গুটিয়ে গেছে?',
    subject: 'ডালের আগা থেকে শুকিয়ে নামা বাদামি, গুটানো পাতা',
    art: { yes: 'mangoDieback', no: 'mangoTwig' },
    rulesOut: { yes: ['healthy', 'powdery_mildew', 'gall_midge'], no: ['die_back'] },
    about: 'die_back',
    confirms: 'die_back',
  },
]

export const QUESTIONS: Record<CropId, Question[]> = { potato: POTATO, paddy: PADDY, brinjal: BRINJAL, maize: MAIZE, mango: MANGO }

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

// `reader`: the farmer reads "আপনার উত্তর", and the officer they send it to "কৃষকের উত্তর".
export function answerLine({ question, answer }: AnswerRecord, crop: CropId, reader: 'farmer' | 'officer' = 'farmer'): string | null {
  const q = QUESTIONS[crop].find((q) => q.id === question)
  return q ? `${reader === 'farmer' ? 'আপনার' : 'কৃষকের'} উত্তর: ${q.subject} ${ANSWER_TAIL[answer]}` : null
}
