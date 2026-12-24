// Checks around the assistant's model calls. They run on the server before anything reaches the
// farmer, which is why answers aren't streamed: a dose or an unsourced claim is caught first.
import { fromBnDigits } from '@/lib/bn'

export const MAX_QUESTION = 300
// Two short paragraphs on a phone; the prompt asks for less.
export const MAX_ANSWER = 700
// Turns of earlier chat sent back with a question (a sliding window: older ones are dropped), and
// how much of each answer: enough to tell what "এটা" refers to.
export const HISTORY_TURNS = 2
export const MAX_HISTORY_ANSWER = 200

export const EXPERIMENTAL_NOTE = 'পরীক্ষামূলক: অ্যাপের পরামর্শ থেকে লেখা। সন্দেহ হলে উপসহকারী কৃষি কর্মকর্তাকে জিজ্ঞেস করুন।'
export const DOSE_LINE = 'ওষুধের মাত্রা: বোতলের লেবেল অনুযায়ী।'
export const OUT_OF_SCOPE = 'আমি শুধু আলু, ধান, বেগুন, ভুট্টা আর আমের রোগ, চাষ আর এই অ্যাপ নিয়ে বলতে পারি। অন্য বিষয়ে উপজেলা কৃষি অফিসে জিজ্ঞেস করুন।'
export const NO_SOURCE = 'এ বিষয়ে অ্যাপের পরামর্শে কিছু পাইনি। উপসহকারী কৃষি কর্মকর্তাকে জিজ্ঞেস করুন, বা পাতার ছবি তুলে পাঠান।'
// Said before a passage shown as it stands: it is the closest advice, not an answer to the question.
export const PASSAGE_INTRO = 'এখন উত্তর লেখা যাচ্ছে না। অ্যাপের পরামর্শের সবচেয়ে কাছের অংশ:'
// Asked when no crop is known; the screen answers it with a button per crop.
export const ASK_CROP = 'কোন ফসলের কথা বলছেন?'
export const LIMIT_REACHED = 'আজকের প্রশ্নের সীমা শেষ। কাল আবার জিজ্ঞেস করুন, বা উপসহকারী কৃষি কর্মকর্তার সাথে কথা বলুন।'
// On the phone, when the question didn't get to the server or back.
export const OFFLINE = 'নেট নেই। নেট এলে আবার পাঠান। নির্দেশিকা আর ফসল চাষের পরামর্শের পাতা নেট ছাড়াও খোলে।'
export const FAILED = 'উত্তর আনা গেল না। একটু পরে আবার পাঠান।'
export const UNAVAILABLE = 'এখন উত্তর দিতে পারছি না। একটু পরে আবার চেষ্টা করুন, বা নির্দেশিকা আর ফসল চাষের পরামর্শের পাতা দেখুন।'

export type QuestionCheck = { ok: true; text: string } | { ok: false; reason: 'empty' | 'long' }

export function checkQuestion(raw: unknown): QuestionCheck {
  const text = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : ''
  if (!text) return { ok: false, reason: 'empty' }
  if (text.length > MAX_QUESTION) return { ok: false, reason: 'long' }
  return { ok: true, text: redactPhones(text) }
}

// A model may call a short question a greeting and skip it; a farmer's question must never get the
// welcome text instead of an answer. A greeting is short and asks nothing.
const QUESTION_WORD = /[?？]|কী|কি\b|কত|কেন|কীভাবে|কিভাবে|কখন|কোন|কোথায়|কে\b|নাকি|দেব|করব|how|what|why|when|which/i
export const looksLikeQuestion = (text: string): boolean => text.length > 40 || QUESTION_WORD.test(text)

// Models have called "ডাইথেন না সিকিউর, কোনটা ভালো?" off topic, which tells a farmer holding a bottle
// that the app can't help. A question about medicine is always answered, or sent to the officer.
const MEDICINE_WORD = /ওষুধ|ছত্রাকনাশক|কীটনাশক|স্প্রে|fungicide|pesticide|insecticide|spray/i
export const aboutMedicine = (text: string): boolean => MEDICINE_WORD.test(text) || hasBrand(text)

// The same mistake on the app's own words ("হোমে লাল রং মানে কী?"). A wrong "off topic" turns a farmer
// away, while a wrong "question" only costs one more model call that can still say out of scope.
const APP_WORD = /রং|রঙ|ঝুঁকি|অ্যাপ/
export const neverOffTopic = (text: string): boolean => aboutMedicine(text) || APP_WORD.test(text)

// Which company or product to buy: the officer's to say for every crop, so no crop need be asked first.
const PRODUCT_WORD = /কোম্পানি|ব্র্যান্ড|ব্রান্ড|\bbrand|\bcompany/i
export const asksForProduct = (text: string): boolean => hasBrand(text) || (MEDICINE_WORD.test(text) && PRODUCT_WORD.test(text))

// How to get the alerts is the same for every crop.
export const aboutSms = (text: string): boolean => /\bsms\b|এসএমএস|মেসেজ/i.test(text)

// What a colour means, or what to do on it, is never the rule question, though the prompt says so
// with this very example: a model still set wantsRule on "হোমে লাল রং মানে কী?" once, and the farmer
// got the rule's sentence (humidity, hours) instead of what red means. Only the quoted rule obeys this.
const COLOUR_WORD = /রং|রঙ|লাল|হলুদ|সবুজ/
const MEANING_WORD = /মানে|বোঝায়|কী করব|করতে হবে/
export const asksColourMeaning = (text: string): boolean => COLOUR_WORD.test(text) && MEANING_WORD.test(text)

// A farmer may type their number ("আমাকে ০১৭… নম্বরে ফোন দিন"); it never goes to a model provider.
// Often it is written in parts: 01712-345678, +880 1712 345 678.
const PHONE = /(?:(?:\+?88[\s-]?)?0|\+?880[\s-])1[3-9](?:[\s-]?\d){8}/g
export const PHONE_MASK = '[ফোন নম্বর]'

export function redactPhones(text: string): string {
  // Bengali digits are read as ASCII to find the number, but only the number is replaced.
  const ascii = fromBnDigits(text)
  let out = ''
  let last = 0
  for (const m of ascii.matchAll(PHONE)) {
    out += text.slice(last, m.index) + PHONE_MASK
    last = m.index + m[0].length
  }
  return out + text.slice(last)
}

// A number with a unit of amount, or an amount per area or per litre: what a dose looks like.
// Percentages are allowed: "৯০% আর্দ্রতা" and "ফলন ৩০% কমে" are not doses.
const AMOUNT = /[\d০-৯]+(?:[.,][\d০-৯]+)?\s*(?:গ্রাম|গ্রা\.|মিলি|মি\.লি|কেজি|লিটার|সিসি|চামচ|ছটাক|mg\b|gm?\b|ml\b|kg\b|l\b|cc\b)/i
const PER = /(?:প্রতি|per)\s*(?:লিটার|বিঘা|শতক|একর|হেক্টর|litre|liter|acre|hectare)/i

export const hasDose = (text: string): boolean => AMOUNT.test(text) || PER.test(text)

// Fungicide and insecticide brands sold in Bangladesh. The app leaves the choice of medicine to the
// officer, so an answer naming one is never shown, whatever it says about it. Chemical groups that
// BRRI or BARI name (ট্রাইসাইক্লাজোল, কার্বেন্ডাজিম) are allowed. Add names as officers report them.
const BRANDS_EN = [
  'dithane', 'ridomil', 'indofil', 'autostin', 'bavistin', 'curzate', 'antracol', 'amistar', 'nativo',
  'folicur', 'melody duo', 'acrobat', 'cabrio', 'sunvit', 'trooper', 'filia', 'contaf', 'rovral',
  // Insecticides farmers use on brinjal.
  'ripcord', 'cymbush', 'sevin', 'imitaf', 'coragen', 'virtako', 'suntap', 'dursban', 'basudin',
  // Named in the BWMRI–CIMMYT maize brochure (2024).
  'fortenza', 'provax', 'biotrin', 'bio-shield', 'biocure', 'phytomax',
  // Named in the BARI/BAU mango nursery study (2016); its others are listed above.
  'decis',
]
// Bengali spellings, with the common variants. Secure, Score, Tilt, Companion, Karate, Marshal,
// Admire, Tracer, Proclaim and Success are everyday English words, so only their Bengali spellings are matched.
const BRANDS_BN = [
  'ডাইথেন', 'ডায়থেন', 'রিডোমিল', 'রিডমিল', 'ইন্ডোফিল', 'ইনডোফিল', 'অটোস্টিন', 'ব্যাভিস্টিন', 'বাভিস্টিন',
  'কারজেট', 'এন্ট্রাকল', 'অ্যান্ট্রাকল', 'এমিস্টার', 'অ্যামিস্টার', 'নাটিভো', 'নেটিভো', 'ফলিকুর',
  'মেলোডি ডুও', 'অ্যাক্রোব্যাট', 'এক্রোবেট', 'ক্যাব্রিও', 'সানভিট', 'ট্রুপার', 'ফিলিয়া', 'কম্প্যানিয়ন',
  'কনটাফ', 'রোভরাল', 'সিকিউর', 'স্কোর', 'টিল্ট',
  'রিপকর্ড', 'সিমবুশ', 'সিমবাস', 'সেভিন', 'ইমিটাফ', 'কোরাজেন', 'ভিরতাকো', 'ভারটাকো', 'সানটাপ', 'ডারসবান', 'বাসুডিন',
  'ক্যারাটে', 'কারাটে', 'মার্শাল', 'এডমায়ার', 'অ্যাডমায়ার', 'ট্রেসার', 'প্রোক্লেম',
  'ফরতেনজা', 'ফোরটেনজা', 'সাকসেস', 'প্রোভ্যাক্স', 'প্রোভেক্স', 'বায়োট্রিন', 'বায়ো-শিল্ড', 'বায়োশিল্ড', 'বায়োকিউর', 'ফাইটোম্যাক্স',
  'ডেসিস',
]
const BRAND_EN = new RegExp(`\\b(?:${BRANDS_EN.map((b) => b.replace(/ /g, '\\s*')).join('|')})\\b`, 'i')
// A zero-width joiner or non-joiner can sit inside a Bengali word without changing how it looks.
const ZERO_WIDTH = new RegExp('[\\u200c\\u200d]', 'g')

export const hasBrand = (text: string): boolean => {
  const plain = text.replace(ZERO_WIDTH, '')
  return BRAND_EN.test(plain) || BRANDS_BN.some((b) => plain.includes(b))
}

// The weather rule isn't validated against outbreaks (docs/rule-comparison.md), so nothing the app
// says may tell a farmer that spraying isn't needed, or that money is saved by not spraying. Late
// blight is sprayed before it shows, so a dry forecast or one healthy leaf can't promise either.
const NO_NEED = [
  /(?:স্প্রে|ওষুধ|ছত্রাকনাশক|কীটনাশক|বালাইনাশক)(?:ের|র)?\s*(?:(?:করা|করার|দেওয়া|দেওয়ার|দেয়ার)\s*)?(?:লাগবে না|লাগেনি|লাগে না|দরকার নেই|দরকার হবে না|প্রয়োজন নেই|দেবেন না|দিবেন না|দিতে হবে না|করবেন না|করতে হবে না)/,
  /(?:টাকা|খরচ|স্প্রে)\S*\s*(?:বাঁচ|নষ্ট)|অপ্রয়োজনীয় স্প্রে/,
  /\b(?:no need to spray|(?:don't|do not|doesn't|does not) need (?:to )?spray|save[sd]? money|money saved)\b/i,
]

export const saysNoNeed = (text: string): boolean => {
  const plain = text.replace(ZERO_WIDTH, '').normalize('NFC')
  return NO_NEED.some((re) => re.test(plain))
}

// Takes the place of a dropped sentence that said spraying isn't needed.
export const KEEP_CHECKING_LINE = 'আবহাওয়া শুকনো থাকলেও নিয়মিত পাতা দেখতে থাকুন।'

export const BRAND_REFERRAL ='কোন ওষুধ দেবেন, উপসহকারী কৃষি কর্মকর্তার কাছে জেনে নিন। মাত্রা: বোতলের লেবেল অনুযায়ী।'

// A question typed in words can't confirm a disease, and a pulled plant can't be put back. The result
// screen shows these steps only once the farmer has confirmed the sign (`confirmedSteps` in
// content.ts), so an answer gives one only behind that condition. Clearing up after harvest, picking
// insects by hand and cutting out a borer's shoot with the insect in it are not that.
const CONFIRM = 'অ্যাপে ছবি তুলে বা কৃষি কর্মকর্তাকে দেখিয়ে নিশ্চিত হয়ে নিন।'
export const CONFIRM_FIRST_LINE = `কিছু তুলে বা কেটে নষ্ট করার আগে ${CONFIRM}`
const ONCE_CONFIRMED = 'নিশ্চিত হলে তবেই'

const bn = (pattern: string) => new RegExp(pattern.normalize('NFC'))

const PLANT = '(?:(?<!আ)গাছ|পাতা|ডাল|(?:আক্রান্ত|ক্ষতিগ্রস্ত|শুকনো|শুকানো|মরা)\\s+অংশ)'
// Pulling up, cutting off, burning or burying. A photo, the harvest and a drain are lifted or cut too.
const DESTROY = '(?:পুঁতে|পুড়িয়ে|উপড়|ছেঁটে|(?<!(?:ছবি|আলু|ফল|ফসল|ধান|বেগুন|ভুট্টা|মোচা|আম|মাটি|আইল|নালা)\\s)(?:কেটে|(?:তুলে|ছিঁড়ে)\\s+(?:ফেল|নষ্ট|ধ্বংস|দূরে|সরি)))'
// Not an order: what an insect or a disease does to a leaf, cutting to look inside, or "don't".
const NOT_AN_ORDER = '(?!\\S*\\s+(?:দেখ|খায়|দেয়|ফেলে(?!\\s+দি))|\\S*(?:\\s+[^\\s,;]+){0,2}?\\s*(?:বেন|হবে|উচিত|ঠিক|দরকার|প্রয়োজন)\\s+(?:না(?![\\u0980-\\u09ff])|নয়|নেই))'
const DESTROYING = bn(DESTROY + NOT_AN_ORDER)
const DESTROYS = bn(`${PLANT}.*${DESTROY}${NOT_AN_ORDER}`)
const REMOVES = bn(`${PLANT}(?:টি|টা|গুলো|গুলি)?\\s+(?:(?:দ্রুত|দূরে|(?:জমি|ক্ষেত|খেত|মাঠ)\\s+থেকে)\\s+)*(?:সরিয়ে\\s+(?:ফেলুন|দিন|নিন)|(?:নষ্ট|ধ্বংস)\\s+করুন)`)
const NOT_THE_CROP = bn('তোলার পর|পুরোনো|অবশিষ্ট|স্তূপ|ডিম|পোকা হাতে')
const SAYS_CONFIRM = bn('নিশ্চিত (?:হলে|হয়ে|হওয়ার পর|করলে|করে|করার পর)')
const ASKS_TO_CONFIRM = bn('নিশ্চিত (?:হয়ে নিন|হোন|হন|করুন)')

const plainOf = (text: string): string => text.replace(ZERO_WIDTH, '').normalize('NFC')
export const destroysPlants = (sentence: string): boolean => {
  const plain = plainOf(sentence)
  return (DESTROYS.test(plain) || REMOVES.test(plain)) && !NOT_THE_CROP.test(plain) && !SAYS_CONFIRM.test(plain)
}

// An answer that speaks of confirming also offers the camera and the officer, who can.
export const needsConfirming = (text: string): boolean => /নিশ্চিত (?:হ|কর)/.test(text)

// "রোগ ছড়ায়, তাই গাছ পুঁতে ফেলুন এবং ছত্রাকনাশক স্প্রে করুন": what is so and each order become sentences
// of their own, or the condition on one order would be read as a condition on the spray. What follows
// "যদি" or "যে গাছে" is part of its order.
const ORDER = '(?:(?:ফেল|কর|দেখ|তুল|রাখ)ুন|(?:ে|নাশক|ওষুধ|সেচ|পানি|সার)\\s+দিন|নিন|সরান|কমান)'
const AND = '(?:এবং|আর|ও|তারপর|এরপর)'
const NEXT_ORDER = `(?<=${ORDER})(?:\\s*[,;]\\s*(?:${AND}\\s+)?|\\s+${AND}\\s+)(?!যেন|যাতে|কারণ)(?=.*${ORDER})`
const IS_SO = '(?:চ্ছে|েছে|আছে|হয়|যায়|দেয়|থাকে|বাড়ে|পড়ে|পারে|ছড়ায়|শুকায়|দেখায়|খায়|লক্ষণ)'
const SO = '(?:তাই|সেজন্য|এজন্য|সুতরাং|কাজেই)'
const THEN_ORDER = `(?:(?<=${IS_SO})(?<!(?:যদি|যখন|যেসব|যেখানে|যে\\s).*)\\s*,\\s*(?:${SO}\\s+)?|,?\\s+${SO}\\s+)(?=.*${DESTROY})`
const PARTS = bn(`${NEXT_ORDER}|${THEN_ORDER}`)

// "দাগ দেখলেই গাছ তুলে ফেলুন": the sign is worth keeping, but it leads to confirming, not to the step.
const SIGN_VERB = '(?<![\\u0980-\\u09ff])(?:(?:দেখ|গে|দি|থাক|পে|হ|পড়|ধর|লাগ|মিল|বাড়|ছড়া|শুকা)লে|তাহলে|তবে)|(?:দেখা|দেওয়া|পাওয়া|হওয়া|যাওয়া|ধরা)(?:\\s?মাত্র|র\\s+(?:সাথে সাথে|সঙ্গে সঙ্গে))'
const ON_A_SIGN = bn(`^(.*(?:(?:${SIGN_VERB})ই?,?|যদি\\s[^,]+,))\\s+(.*${DESTROY}.*)$`)
const JOINING_WORD = bn(`^(?:${SO}|তারপর|এরপর|এবং|আর|তাহলে|তবে|তখনই?)[,\\s]+`)

// One sentence that destroys plants, as the result screen would have it: confirm first, and the step
// only then. `asked` when the answer has already told the farmer to confirm.
function onceConfirmed(sentence: string, asked: boolean): string[] {
  const out: string[] = []
  for (const part of sentence.normalize('NFC').split(PARTS)) {
    const order = /[।.!?]$/.test(part) ? part : `${part}।`
    if (!DESTROYING.test(plainOf(order)) && !REMOVES.test(plainOf(order))) {
      out.push(order)
      continue
    }
    const [, sign, step] = order.match(ON_A_SIGN) ?? []
    const onSign = sign && !DESTROYING.test(plainOf(sign))
    if (asked) {
      out.push(`${onSign ? 'নিশ্চিত হওয়ার পর' : ONCE_CONFIRMED} ${order.replace(JOINING_WORD, '')}`)
    } else {
      out.push(onSign ? `${sign} ${CONFIRM}` : CONFIRM_FIRST_LINE)
      out.push(`${ONCE_CONFIRMED} ${(onSign ? step : order).replace(JOINING_WORD, '')}`)
      asked = true
    }
  }
  return out
}

// Some models end a Bengali sentence with the Chinese full stop.
export const tidyStops = (text: string): string => text.replace(/\s*。\s*/g, '। ').trim()

// Sentences end at the dari, ! or ?, a full stop followed by a space, or a line break; so "২.৫"
// stays one number.
const sentencesOf = (text: string): string[] =>
  text
    .split(/(?<=[।!?])(?![।!?»”"')])\s*|(?<=\.)\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean)

// An answer that names a brand becomes the officer referral: the sentences around a name are about
// that product too. Otherwise drops any sentence that gives a dose and says to follow the label
// instead, drops any that says spraying isn't needed and says to keep checking the leaves instead,
// puts any that destroys plants behind its condition, then caps the length at a sentence boundary (the
// condition is in the step's own sentence, so the cap can't part them).
export function sanitizeAnswer(answer: string): { text: string; redacted: boolean; named: boolean } {
  if (hasBrand(answer)) return { text: BRAND_REFERRAL, redacted: false, named: true }
  const sentences = sentencesOf(tidyStops(answer))
  const noDose = sentences.filter((s) => !hasDose(s))
  const kept = noDose.filter((s) => !saysNoNeed(s))
  const redacted = kept.length < sentences.length
  if (noDose.length < sentences.length && !kept.some((s) => s.includes('লেবেল অনুযায়ী'))) kept.push(DOSE_LINE)
  if (kept.length < noDose.length && !kept.includes(KEEP_CHECKING_LINE)) kept.push(KEEP_CHECKING_LINE)

  const safe: string[] = []
  for (const s of kept) {
    const asked = safe.some((said) => ASKS_TO_CONFIRM.test(plainOf(said)))
    safe.push(...(destroysPlants(s) ? onceConfirmed(s, asked) : [s]))
  }

  let text = ''
  for (const s of safe) {
    if (text.length + s.length + 1 > MAX_ANSWER) break
    text += (text ? ' ' : '') + s
  }
  return { text, redacted, named: false }
}

// Models slip other scripts into Bengali ("也就") and echo prompt words ("সOURCES"). Latin is fine
// only for words the farmer's sources use, or the two every farmer sees on screen.
const FOREIGN_SCRIPT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Cyrillic}\p{Script=Arabic}\p{Script=Devanagari}\u3000-\u303F]/u
const ALWAYS_LATIN = ['sms', 'whatsapp']

const numbersIn = (text: string): string[] => fromBnDigits(text).match(/\d+(?:\.\d+)?/g) ?? []

export function hasForeignText(answer: string, grounds = ''): boolean {
  const known = grounds.toLowerCase()
  const latin = answer.match(/[A-Za-z]{2,}/g) ?? []
  return FOREIGN_SCRIPT.test(answer) || latin.some((w) => !ALWAYS_LATIN.includes(w.toLowerCase()) && !known.includes(w.toLowerCase()))
}

// Two vowel signs in a row never occur in Bengali (ো and ৌ are one sign after NFC), so this finds
// the garbled words some models write ("তিুলুন") without flagging a word it simply doesn't know.
export const hasBrokenBengali = (text: string): boolean => /[\u09BE-\u09CC\u09D7]{2}/u.test(text.normalize('NFC'))

// Photos stay on the phone unless the farmer shares them; a model describing the usual app says
// otherwise, and that is a false promise about privacy.
const NEVER_UNSOURCED = ['আপলোড', 'upload']

export type AnswerProblem = 'foreign_text' | 'broken_text' | 'unsupported_claim' | 'unsupported_number'

// What's wrong with a model's answer, checked against the text it says it used. A prompt rule isn't
// enough: the v3 eval still gave potato's 6 hours as paddy's rule. Every number must come from the
// cited passages or the forecast, so a rule copied from the other crop has nowhere to come from.
export function answerProblem(answer: string, grounds: string): AnswerProblem | null {
  if (hasForeignText(answer, grounds)) return 'foreign_text'
  if (hasBrokenBengali(answer)) return 'broken_text'
  if (NEVER_UNSOURCED.some((w) => answer.toLowerCase().includes(w) && !grounds.toLowerCase().includes(w))) return 'unsupported_claim'
  const supported = new Set(numbersIn(grounds))
  return numbersIn(answer).every((n) => supported.has(n)) ? null : 'unsupported_number'
}

// The model may only cite chunks it was shown; anything else is dropped as invented.
export const validSources = (cited: string[], shown: string[]): string[] => [...new Set(cited)].filter((id) => shown.includes(id))
