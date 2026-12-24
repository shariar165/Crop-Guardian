// What each screen says aloud, one string per clip (see clip.ts). The screens and the list of lines to
// record (lines.ts) both come here, so a line can't be recorded one way and said another. Texts that
// change from day to day are cut where a speaker would pause: "আগামী ৩ দিন," and "রোজ ১২ ঘণ্টা …" are each
// one of a few, and can be recorded; the whole sentence is one of hundreds.
import { BN_MONTHS, toBnDigits } from '@/lib/bn'
import type { Speech } from './clip'

export type { Speech } from './clip'

// Said by the app itself, around listening.
export const PROMPT = {
  thinking: 'একটু দাঁড়ান, উত্তর খুঁজছি।',
  // What was understood, so a farmer who can't read hears a mistake.
  yes: 'হ্যাঁ, আছে।',
  no: 'না, নেই।',
  unsure: 'জানি না।',
  sayAnswer: 'বুঝতে পারিনি। হ্যাঁ, না, বা জানি না বলুন।',
  sayYesNo: 'বুঝতে পারিনি। হ্যাঁ বা না বলুন।',
  sayCrop: 'বুঝতে পারিনি। ফসলের নাম বলুন।',
  silent: 'কিছু শোনা যায়নি। মাইক চেপে আবার বলুন।',
  denied: 'মাইক চালু করা যায়নি। ফোনে মাইকের অনুমতি দিন।',
  offline: 'মুখে বলতে নেট লাগে। নেট চালু করে আবার চেষ্টা করুন।',
  failed: 'কথা বোঝা গেল না। আবার বলুন।',
  // On /settings, to try the voice and its speed.
  sample: 'সবুজবিধি এই গতিতে পড়ে শোনাবে।',
} as const

// The screens say in writing that the app is experimental. A farmer who can't read must hear it.
const RISK_NOTE = 'এই হিসাব পরীক্ষামূলক, এখনো মাঠে যাচাই হয়নি।'
const RESULT_NOTE = 'এই ফলাফল পরীক্ষামূলক, সন্দেহ হলে কৃষি কর্মকর্তাকে দেখান।'

// Over an empty chat with the assistant.
export const askIntroSpeech = (crops: string): Speech => [`${crops} নিয়ে প্রশ্ন করুন।`, 'নিচের হলুদ মাইক বোতাম চেপে মুখে বলুন।', 'বলা শেষ হলে উত্তর পড়ে শোনাব।']

const stop = (text: string) => (/[।?!]$/.test(text) ? text : `${text}।`)

export const reasonSpeech = (reason: string): string[] => {
  const parts = reason.replace(' রোজ ', ', রোজ ').split(/(?:,| —) /)
  return parts.map((p, i) => (i < parts.length - 1 ? `${p},` : `${p}।`))
}

export const homeSpeech = (s: { place: string; riskTitle: string; word: string; reason: string; title: string; decision: string; experimental: boolean }): Speech => [
  { ifHeard: s.place },
  `${s.riskTitle}: ${s.word}।`,
  ...reasonSpeech(s.reason),
  `${s.title}।`,
  s.decision,
  ...(s.experimental ? [RISK_NOTE] : []),
]

// A crop without a weather rule.
export const noRuleSpeech = (s: { place: string; crop: string; title: string; advice: string }): Speech => [{ ifHeard: s.place }, `${s.crop}: ${s.title}।`, s.advice]

// "চারা গজালে, ১৪ জানুয়ারি ২০২৭ থেকে …": the year is plain when heard.
export const offSeasonSpeech = (s: { place: string; title: string; message: string }): Speech => {
  const parts = s.message.replace(/ [০-৯]{4}(?![০-৯])/g, '').split(', ')
  return [{ ifHeard: s.place }, `${s.title}।`, ...parts.map((p, i) => (i < parts.length - 1 ? `${p},` : stop(p)))]
}

const ORDINALS = ['প্রথম', 'দ্বিতীয়', 'তৃতীয়', 'চতুর্থ', 'পঞ্চম', 'ষষ্ঠ', 'সপ্তম', 'অষ্টম']
export const MAX_STEPS = ORDINALS.length

export const resultSpeech = (s: { word: string; name: string; banner: string; steps: string[] }): Speech => [
  `${s.word}: ${s.name}।`,
  `${s.banner}।`,
  'এখন কী করবেন, শুনুন।',
  ...s.steps.flatMap((step, i) => [`${ORDINALS[i]} কাজ।`, stop(step)]),
  RESULT_NOTE,
]

export const PRESS_YELLOW = 'নিচের হলুদ বোতাম চাপুন।'
export const SHOW_OFFICER = 'কৃষি কর্মকর্তাকে দেখান।'
export const uncertainSpeech = (s: { word: string; heading: string; names: string[]; lead: string; next: string }): Speech => [
  `${s.word}।`,
  `${s.heading}।`,
  ...s.names.map((n) => `${n} হতে পারে।`),
  s.lead,
  s.next,
]

export const unknownSpeech = (s: { known: string; photoNote: string | null }): Speech => [
  'এটা আমি চিনতে পারছি না।',
  'ভুল পরামর্শ দেওয়ার চেয়ে সৎভাবে না বলা ভালো।',
  `${s.known}।`,
  ...(s.photoNote ? [`${s.photoNote}।`] : []),
  'কৃষি কর্মকর্তাকে পাঠান, অথবা আবার ছবি তুলুন।',
]

// The end of the questions: one disease left, or why there is none.
export const NOT_MATCHING = 'আপনার উত্তর ছবির সাথে মিলছে না। কৃষি কর্মকর্তাকে দেখানোই ভালো।'
export const STILL_UNSURE = 'এখনও নিশ্চিত নই। আন্দাজে ওষুধ না দিয়ে কৃষি কর্মকর্তাকে দেখানোই ভালো।'
export const HEAR_RESULT = 'এখন কী করবেন, তা জানতে নিচের হলুদ বোতাম চাপুন।'
export const narrowedSpeech = (s: { narrowed: string; name: string }): Speech => [`${s.narrowed}: ${s.name}।`, HEAR_RESULT]
export const notConfirmedSpeech = (advice: string[]): Speech => ['এটা আমি চিনতে পারছি না।', ...advice.map(stop)]

export const cameraSpeech = (s: { hint: string | null; title: string; sub: string; step: 1 | 2 }): Speech => [
  ...(s.hint ? [`${s.hint}।`] : []),
  `${s.title}।`,
  `${s.sub}।`,
  s.step === 1 ? 'দুইটা ছবি লাগবে, এটা প্রথম।' : 'এটা দ্বিতীয় ছবি, এরপর ফলাফল।',
]

// The button under «শুনুন» on the first card (FirstRunIntro.tsx).
export const AUTO_READ_HINT = 'সব পাতা নিজে থেকে পড়ে শোনাতে চাইলে শুনুন বোতামের নিচের সাদা বোতামটা চাপুন।'

// A guide's section or an intro card.
export const sectionSpeech = (s: { title: string; lines?: string[]; text?: string }): Speech => [s.title, ...(s.lines ?? []), ...(s.text ? [s.text] : [])].map(stop)

const weeks = (n: number) => `${toBnDigits(n)} সপ্তাহে`

export const ledgerSpeech = (s: { danger: number; ofDisease: string; onTime: number; sprays: number; missed: number }): Speech => [
  `এই মৌসুমে ${weeks(s.danger)} ${s.ofDisease} বিপদ ছিল।`,
  `${weeks(s.onTime)} সময়মতো স্প্রে করেছেন।`,
  `মোট ${toBnDigits(s.sprays)}টা স্প্রে লেখা আছে।`,
  ...(s.missed ? [`${weeks(s.missed)} বিপদ ছিল, কিন্তু স্প্রে লেখা নেই।`] : []),
]

export const plantingSpeech = (crops: string[]): Speech => [
  'প্রথমে আপনার এলাকা বেছে নিন: আমার অবস্থান বোতাম চাপুন, অথবা জেলা, তারপর উপজেলা, তারপর ইউনিয়নের নাম চাপুন।',
  `তারপর ফসল বেছে নিন: ${crops.join(', ')}।`,
  'ধান হলে বোরো না আমন, সেটাও বেছে নিন।',
  'তারপর কবে লাগিয়েছেন: আজ, কয়েক সপ্তাহ আগে, এক মাস আগে, বা অন্য তারিখ চাপুন, তারপর তারিখ রাখুন চাপুন।',
  'আমের তারিখ লাগে না, শুধু জমি যোগ করুন চাপুন।',
  'একাধিক ফসলের জমি রাখা যায়।',
  'চাপার বদলে মুখেও বলা যায়: মাইক বোতাম চেপে বলুন, দুই সপ্তাহ আগে আলু লাগিয়েছি।',
]

// «আমার অবস্থান» found a union, and asks «এটাই?».
export const foundUnionSpeech = (name: string): Speech => ['আপনার অবস্থানের সবচেয়ে কাছের ইউনিয়ন,', `${name}।`, 'এটাই হলে হ্যাঁ বলুন, বা হলুদ বোতাম চাপুন।']

// /planting by voice: what is still missing, and what was understood. The day and the month are said apart:
// 31 and 12 recordings instead of 366.
export const WHEN_PLANTED = ['কবে লাগিয়েছেন?', 'যেমন বলুন: দুই সপ্তাহ আগে, বা দশ নভেম্বর।']
export const plantedSpeech = (s: { season: string; date: string | null }): Speech => {
  const [, month, day] = (s.date ?? '').split('-').map(Number)
  return [`${s.season}।`, ...(day ? [`${toBnDigits(day)},`, `${BN_MONTHS[month - 1]}।`] : []), 'ঠিক থাকলে নিচের হলুদ বোতাম চাপুন।']
}

// Signing in needs reading an SMS, but the way there can be heard.
export const signInSpeech = (step: 'phone' | 'code'): Speech =>
  step === 'phone'
    ? ['আপনার মোবাইল নম্বর লিখুন, তারপর হলুদ বোতাম চাপুন।', 'নম্বরে একটা কোড যাবে।', 'ছবি দেখে রোগ চেনার জন্য ঢুকতে হয় না।']
    : ['আপনার ফোনে এসএমএসে একটা কোড গেছে।', 'কোডের সংখ্যাগুলো লিখুন, তারপর হলুদ বোতাম চাপুন।']

export const accountSpeech = (s: { alerts: boolean; needsUnion: boolean }): Speech =>
  s.alerts
    ? ['এসএমএসে ঝুঁকির খবর চালু আছে।', 'রোগের বিপদ এলে আগের দিন বিকেলে এসএমএস পাবেন।']
    : [
        'বিপদের আগের দিন বিকেলে আপনার ফোনে এসএমএস যেতে পারে, অ্যাপ না খুললেও।',
        s.needsUnion ? 'তার আগে আমার জমি পাতায় আপনার ইউনিয়ন বেছে নিন।' : 'চালু করতে নিচের গাঢ় রঙের বোতাম চাপুন।',
      ]

export const OFFLINE_PAGE = ['নেট নেই, তাই আবহাওয়ার ঝুঁকি দেখা যাচ্ছে না।', 'নেট ছাড়াও পাতার ছবি দেখে রোগ চেনা যায়, হলুদ বোতাম চাপুন।', 'নেট ফিরলে আবার খুলুন।']
