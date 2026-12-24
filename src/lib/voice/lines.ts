// Every line the app can say that is known in advance, for recording: the words on the screens, and each
// sentence the weather rules can write. For scripts and tests only: it loads every text in the app.
import {
  ASK_CROP, BRAND_REFERRAL, CONFIRM_FIRST_LINE, DOSE_LINE, EXPERIMENTAL_NOTE, FAILED, KEEP_CHECKING_LINE, LIMIT_REACHED, NO_SOURCE, OFFLINE, OUT_OF_SCOPE, PASSAGE_INTRO,
  UNAVAILABLE,
} from '@/lib/assistant/guard'
import { BLAST_WET_HOURS, type BlastDayRisk, buildBlastReason } from '@/lib/blast'
import { GUIDES } from '@/lib/cropGuides'
import { CROP_IDS, type CropId, CROPS, hasWeather, ruleOf, SEASON_IDS, SEASONS, WEATHER_CROPS } from '@/lib/crops'
import { type Risk, RISK_VIEW, RISKS } from '@/lib/data'
import { addDays } from '@/lib/dates'
import { CLASS_CONTENT, stepsFor } from '@/lib/diagnosis/content'
import { canDiagnose, PHOTO_CROPS, PHOTO_SPECS } from '@/lib/diagnosis/crops'
import { BY_ANSWERS, CONFIDENCE_WORD, DONT_GUESS, knownWords, NARROWED, PHOTO_NOTE, uncertainWords } from '@/lib/diagnosis/explain'
import { QUESTIONS } from '@/lib/diagnosis/questions'
import { GUIDE, GUIDE_SUMMARY, guideSpeech, INTRO, PHOTO_CROP_NAMES, RISK_COLOURS, RISK_RULE } from '@/lib/guide'
import { HINT } from '@/lib/imageQuality'
import { buildDecision, buildReason, type DayRisk, HUTTON_HUMID_HOURS, type StripDay } from '@/lib/risk'
import { offSeasonMessage, seasonFor } from '@/lib/season'
import { clipsOf } from './clip'
import {
  accountSpeech, askIntroSpeech, AUTO_READ_HINT, cameraSpeech, foundUnionSpeech, homeSpeech, narrowedSpeech, noRuleSpeech, NOT_MATCHING, notConfirmedSpeech, OFFLINE_PAGE, offSeasonSpeech, plantedSpeech,
  plantingSpeech, PRESS_YELLOW, PROMPT, resultSpeech, sectionSpeech, SHOW_OFFICER, signInSpeech, type Speech, STILL_UNSURE, uncertainSpeech, unknownSpeech, WHEN_PLANTED,
} from './speeches'

// `group` orders the recording: what a farmer needs first comes first. `crop`: only that crop's screens
// say it, so a phone keeps it only with that crop's model (src/lib/voice/offline.ts).
export type Line = { id: string; said: string; group: Group; crop: CropId | null }
export const GROUPS = ['app', 'questions', 'results', 'home', 'camera', 'assistant', 'guide', 'crops'] as const
export type Group = (typeof GROUPS)[number]

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

// A Sunday, so seven days from it name every weekday.
const SUNDAY = '2026-01-04'
const NO_PLACE = ''

// Five days in a row whose danger, if any, starts on day `from` and lasts `days`.
const strip = (start: string, from: number, days: number, risk: Risk = 'safe'): StripDay[] =>
  range(0, 4).map((i) => ({ date: addDays(start, i), risk: i >= from && i < from + days ? 'danger' : risk }))

// A little past the coldest (2.6 °C) and the hottest (45.1 °C) measured in Bangladesh, by halves: 9.5 °C is
// written as 10 but is still too cold for blight.
const TEMPERATURES = range(2 * 2, 46 * 2).map((t) => t / 2)

// Every weather sentence each rule can write, by asking it: all run lengths, hours, temperatures and
// weekdays.
function reasons(crop: 'potato' | 'paddy'): { reason: string; risk: Risk }[] {
  const out: { reason: string; risk: Risk }[] = []
  const say = (days: { from: number; days: number; hours: number; temp: number; start?: string }, risk: Risk) => {
    const line = strip(days.start ?? SUNDAY, days.from, days.days)
    const wet = (i: number) => i >= days.from && i < days.from + days.days
    out.push({
      risk,
      reason:
        crop === 'potato'
          ? buildReason(line.map((d, i) => ({ ...d, humidHours: wet(i) || i === 0 ? days.hours : 0, minTemp: wet(i) ? 14 : i === 0 ? days.temp : 0 }) as DayRisk), risk)
          : buildBlastReason(line.map((d, i) => ({ ...d, humidHours: wet(i) || i === 0 ? days.hours : 0, wetHours: wet(i) || i === 0 ? days.hours : 0, humidTemp: days.temp }) as unknown as BlastDayRisk), risk),
    })
  }
  for (const hours of range(crop === 'potato' ? HUTTON_HUMID_HOURS : BLAST_WET_HOURS, 24)) {
    for (const days of range(1, 5)) say({ from: 0, days, hours, temp: 24 }, 'danger')
    for (const days of range(1, 4)) for (const day of range(0, 6)) for (const from of [1, 2]) say({ from, days: Math.min(days, 5 - from), hours, temp: 24, start: addDays(SUNDAY, day) }, 'watch')
  }
  for (const hours of range(0, 24)) for (const temp of TEMPERATURES) for (const risk of ['watch', 'safe'] as const) say({ from: 9, days: 0, hours, temp }, risk)
  // Humid but too cold or too hot for blast.
  if (crop === 'paddy') {
    for (const temp of TEMPERATURES) out.push({ risk: 'safe', reason: buildBlastReason([{ date: SUNDAY, risk: 'safe', humidHours: 10, wetHours: 0, humidTemp: temp } as unknown as BlastDayRisk], 'safe') })
  }
  return out
}

function homeLines(): Speech {
  return WEATHER_CROPS.flatMap((crop) => {
    const spec = ruleOf(crop)
    const say = (risk: Risk, reason: string, decision: string) => homeSpeech({ place: NO_PLACE, riskTitle: spec.riskTitle, word: RISK_VIEW[risk].word, reason, title: RISK_VIEW[risk].title, decision, experimental: CROPS[crop].experimental })
    const decisions = RISKS.flatMap((risk) => [
      spec.decision[risk],
      ...range(0, 6).flatMap((day) => range(1, 4).flatMap((from) => [true, false].map((alerts) => buildDecision(strip(addDays(SUNDAY, day), from, 1), risk, spec.decision, alerts)))),
    ])
    return [
      ...reasons(crop as 'potato' | 'paddy').flatMap(({ reason, risk }) => say(risk, reason, spec.decision[risk])),
      ...decisions,
    ]
  })
}

// Home outside a crop's season: the usual start of each season, and after harvest. A farmer's own date is
// one of hundreds, and is left to the server's voice.
function offSeasonLines(): Speech {
  return SEASON_IDS.flatMap((id) => {
    const crop = CROPS[SEASONS[id].crop]
    const title = crop.weather?.offSeasonTitle ?? `এখন ${crop.ofBn} মৌসুম নয়`
    const before = range(1, 12)
      .map((m) => seasonFor(`2026-${String(m).padStart(2, '0')}-01`, null, id))
      .filter((s) => s.phase === 'before')
      .map((s) => offSeasonMessage(s, id))
    return [...new Set([...before, crop.afterHarvest])].flatMap((message) => offSeasonSpeech({ place: NO_PLACE, title, message }))
  })
}

function noRuleLines(): Speech {
  const without: CropId[] = CROP_IDS.filter((c) => !hasWeather(c))
  return without.flatMap((c) =>
    noRuleSpeech({
      place: NO_PLACE,
      crop: CROPS[c].nameBn,
      title: 'এই ফসলের আবহাওয়ার ঝুঁকির খবর এখনো নেই',
      advice: canDiagnose(c) ? 'নিয়মিত পাতা দেখুন। দাগ বা পোকা দেখলে ছবি তুলুন।' : 'নিয়মিত পাতা দেখুন।',
    }),
  )
}

const classesOf = (crop: CropId) => Object.entries(CLASS_CONTENT[crop]).map(([id, content]) => ({ id, content, name: PHOTO_SPECS[crop].labelsBn[id] }))

function resultLines(crop: CropId): Speech {
  const spec = PHOTO_SPECS[crop]
  const classes = classesOf(crop)
  const count = QUESTIONS[crop].length
  return [
    ...classes.flatMap(({ content, name }) =>
      [CONFIDENCE_WORD.confident, BY_ANSWERS].flatMap((word) =>
        [true, false].flatMap((confirmed) => resultSpeech({ word, name, banner: content.banner.text, steps: stepsFor(content, { confirmed }) })),
      ),
    ),
    ...classes.flatMap(({ name }) => Object.values(NARROWED).flatMap((narrowed) => narrowedSpeech({ narrowed, name }))),
    ...notConfirmedSpeech([DONT_GUESS, ...classes.flatMap(({ content }) => content.notConfirmed ?? [])]),
    ...range(0, count).flatMap((asks) =>
      [true, false].flatMap((neutral) =>
        range(2, Math.max(2, classes.length)).flatMap((candidates) => {
          const { heading, lead } = uncertainWords({ neutral, candidates, asks })
          return neutral && asks === 0 ? [] : uncertainSpeech({ word: CONFIDENCE_WORD.uncertain, heading, names: neutral ? [] : classes.map((c) => c.name), lead, next: asks ? PRESS_YELLOW : SHOW_OFFICER })
        }),
      ),
    ),
    ...Object.values(PHOTO_NOTE).flatMap((photoNote) => unknownSpeech({ known: knownWords({ diseases: classes.map((c) => c.id).filter((id) => id !== 'healthy'), labelsBn: spec.labelsBn }), photoNote })),
    NOT_MATCHING,
    STILL_UNSURE,
  ]
}

const cameraLines = (crop: CropId): Speech =>
  ([1, 2] as const).flatMap((step) => {
    const { title, sub } = PHOTO_SPECS[crop].photos[step === 1 ? 'top' : 'under']
    return [null, ...Object.values(HINT)].flatMap((hint) => cameraSpeech({ hint, title, sub, step }))
  })

const ASSISTANT: Speech = [
  ...askIntroSpeech(PHOTO_CROP_NAMES),
  ASK_CROP, BRAND_REFERRAL, CONFIRM_FIRST_LINE, DOSE_LINE, EXPERIMENTAL_NOTE, FAILED, KEEP_CHECKING_LINE, LIMIT_REACHED, NO_SOURCE, OFFLINE, OUT_OF_SCOPE, PASSAGE_INTRO,
  UNAVAILABLE, RISK_COLOURS, ...Object.values(RISK_RULE),
]

/** Every fixed line, once, in the order to record them. */
export function fixedLines(): Line[] {
  const lines = new Map<string, Line>()
  const add = (group: Group, speech: Speech, crop: CropId | null = null) => {
    for (const { id, said } of clipsOf(speech)) {
      const known = lines.get(id)
      if (!known) lines.set(id, { id, said, group, crop })
      else if (known.crop !== crop) known.crop = null
    }
  }
  add('app', Object.values(PROMPT))
  add('app', [...INTRO.flatMap(sectionSpeech), AUTO_READ_HINT])
  add('app', [...plantingSpeech(CROP_IDS.map((c) => CROPS[c].nameBn)), ...WHEN_PLANTED, ...foundUnionSpeech(NO_PLACE)])
  // Every day of the month, and each month once.
  add('app', SEASON_IDS.flatMap((id) => plantedSpeech({ season: SEASONS[id].nameBn, date: null })))
  add('app', range(1, 31).flatMap((day) => plantedSpeech({ season: SEASONS.potato.nameBn, date: `2026-${String((day % 12) + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}` })))
  add('app', [...OFFLINE_PAGE, ...signInSpeech('phone'), ...signInSpeech('code')])
  add('app', [true, false].flatMap((alerts) => [true, false].flatMap((needsUnion) => accountSpeech({ alerts, needsUnion }))))
  for (const crop of PHOTO_CROPS) add('questions', QUESTIONS[crop].map((q) => q.text), crop)
  for (const crop of PHOTO_CROPS) add('results', resultLines(crop), crop)
  add('home', homeLines())
  add('home', [...offSeasonLines(), ...noRuleLines()])
  for (const crop of PHOTO_CROPS) add('camera', cameraLines(crop), crop)
  add('assistant', ASSISTANT)
  add('guide', [...GUIDE_SUMMARY, ...GUIDE.flatMap(guideSpeech)])
  for (const [crop, sections] of Object.entries(GUIDES)) add('crops', (sections ?? []).flatMap(sectionSpeech), crop as CropId)
  return [...lines.values()]
}
