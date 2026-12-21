// Every crop the app knows, its seasons, and the weather rule of those that have one. Screens read
// names, disease rule and season windows from here, so none of them hard-codes আলু, ধসা or Hutton.
// A crop and its weather rule are separate: most crops have no validated rule, so `weather` is null
// for them and every screen that reads a rule loops over WEATHER_CROPS.
// Paddy's rule and windows are drafts to confirm with BRRI and the backtest (docs/blast-backtest.md).
import { assessBlast, BLAST_DECISION, classifyBlastDays, summarizeBlastDays } from '@/lib/blast'
import type { Risk } from '@/lib/data'
import { assessRisk, classifyDays, DECISION, type RiskAssessment, type StripDay, summarizeDays } from '@/lib/risk'
import type { HourlyForecast } from '@/lib/weather'

export type CropId = 'potato' | 'paddy' | 'brinjal' | 'maize' | 'mango'
export const CROP_IDS: CropId[] = ['potato', 'paddy', 'brinjal', 'maize', 'mango']
export const isCropId = (v: unknown): v is CropId => CROP_IDS.includes(v as CropId)

export type SeasonId = 'potato' | 'boro' | 'aman' | 'brinjal' | 'maize' | 'mango'
export const SEASON_IDS: SeasonId[] = ['potato', 'boro', 'aman', 'brinjal', 'maize', 'mango']
export const isSeasonId = (v: unknown): v is SeasonId => SEASON_IDS.includes(v as SeasonId)

export type MonthDay = { month: number; day: number }

export type SeasonSpec = {
  crop: CropId
  nameBn: string
  // Days after planting (potato) or transplanting (paddy) when risk starts, once the crop is up or
  // established, and ends, at harvest. Both inclusive.
  startDays: number
  endDays: number
  // The usual window when no date is given; it may run across the new year.
  fallback: { start: MonthDay; end: MonthDay }
  // A tree crop (mango): no planting date, always in the field. Its field has `planted: null`.
  perennial?: true
}

export const SEASONS: Record<SeasonId, SeasonSpec> = {
  potato: { crop: 'potato', nameBn: 'আলু', startDays: 15, endDays: 100, fallback: { start: { month: 11, day: 15 }, end: { month: 3, day: 15 } } },
  boro: { crop: 'paddy', nameBn: 'বোরো ধান', startDays: 15, endDays: 110, fallback: { start: { month: 1, day: 1 }, end: { month: 5, day: 15 } } },
  aman: { crop: 'paddy', nameBn: 'আমন ধান', startDays: 15, endDays: 110, fallback: { start: { month: 7, day: 15 }, end: { month: 11, day: 15 } } },
  // Draft, from transplanting. Brinjal is grown all year in Bangladesh (Islam et al. 2020, BARI
  // Gazipur), so without a date it is always in season. The DAE/BAMIS fruit-rot calendars give a
  // rabi crop (Oct–Apr) and a kharif crop (Mar–Sep) of 180–210 days from seedbed to last harvest,
  // about a month of it in the seedbed: hence harvest up to ~180 days after transplanting.
  brinjal: { crop: 'brinjal', nameBn: 'বেগুন', startDays: 15, endDays: 180, fallback: { start: { month: 1, day: 1 }, end: { month: 12, day: 31 } } },
  // Draft, from sowing. Most maize is a winter (rabi) crop sown Oct–Dec, with a growing kharif-1
  // crop sown Feb–Mar (BWMRI–CIMMYT brochure, 2024; DAE/BAMIS maize calendars: rabi about Oct–Feb
  // in Dhaka, Dec–Mar in Chattogram, kharif-1 Apr–Aug in Mymensingh). Fall armyworm attacks from
  // the first leaves, hence +10 days. The Dhaka rabi calendar gives 112 days; 150 leaves room for a
  // crop sown late or slowed by the cold.
  maize: { crop: 'maize', nameBn: 'ভুট্টা', startDays: 10, endDays: 150, fallback: { start: { month: 11, day: 1 }, end: { month: 7, day: 31 } } },
  // A tree: no planting date, always in the field. The days and window are unused.
  mango: { crop: 'mango', nameBn: 'আমবাগান', startDays: 0, endDays: 0, fallback: { start: { month: 1, day: 1 }, end: { month: 12, day: 31 } }, perennial: true },
}

// What only a weather rule needs: the disease it forecasts, the words around its risk, and the rule.
export type WeatherSpec = {
  diseaseBn: string
  // "ধসার", "ব্লাস্টের": diseaseBn with the possessive ending, which depends on its last letter.
  diseaseOfBn: string
  riskTitle: string
  offSeasonTitle: string
  // Whether the ledger may count weeks without danger as calendar sprays saved. Only where the
  // farmers' usual habit is known to be one spray a week and the rule is validated. None is yet.
  calendarBaseline: boolean
  // The SMS alert after "সবুজবিধি: কাল থেকে ". The whole SMS must stay one Bengali SMS (≤ 70).
  smsWarning: string
  decision: Record<Risk, string>
  assess: (hourly: HourlyForecast, today?: string) => RiskAssessment
  // Every day's risk in the data, for the ledger.
  classify: (hourly: HourlyForecast) => StripDay[]
}

export type CropSpec = {
  nameBn: string
  // "আলুর", "ধানের"
  ofBn: string
  // "আলু কবে লাগিয়েছেন?"
  plantedQuestion: string
  // When alerts start, before the date: "চারা গজালে, … থেকে ঝুঁকির খবর দেব".
  startPhrase: string
  afterHarvest: string
  // Shown as "পরীক্ষামূলক" until the rule (or the photo model) is validated in the field.
  experimental: boolean
  // Under the decision while leaf photos can't diagnose this crop (no model in diagnosis/crops.ts).
  photoNote: string | null
  // Null for a crop with no weather rule: Home shows it without risk, and no SMS, map or ledger.
  weather: WeatherSpec | null
}

const strip = (days: StripDay[]): StripDay[] => days.map(({ date, risk }) => ({ date, risk }))

export const CROPS: Record<CropId, CropSpec> = {
  potato: {
    nameBn: 'আলু',
    ofBn: 'আলুর',
    plantedQuestion: 'আলু কবে লাগিয়েছেন?',
    startPhrase: 'চারা গজালে',
    afterHarvest: 'ফসল তোলার সময় পেরিয়ে গেছে। নতুন আলু লাগালে তারিখ দিন।',
    // The Hutton rule is not checked against outbreaks here (docs/rule-comparison.md), and no
    // weekly-spray habit is measured, so the ledger counts no money saved either.
    experimental: true,
    photoNote: null,
    weather: {
      diseaseBn: 'ধসা',
      diseaseOfBn: 'ধসার',
      riskTitle: 'আজকের ধসা রোগের ঝুঁকি',
      offSeasonTitle: 'এখন ধসা রোগের মৌসুম নয়',
      calendarBaseline: false,
      smsWarning: 'আলুতে ধসার ঝুঁকি (পরীক্ষামূলক)। পাতা দেখুন।',
      decision: DECISION,
      assess: assessRisk,
      classify: (hourly) => strip(classifyDays(summarizeDays(hourly))),
    },
  },
  paddy: {
    nameBn: 'ধান',
    ofBn: 'ধানের',
    plantedQuestion: 'ধান কবে রোপণ করেছেন?',
    startPhrase: 'চারা লেগে গেলে',
    afterHarvest: 'ফসল তোলার সময় পেরিয়ে গেছে। নতুন ধান রুইলে তারিখ দিন।',
    experimental: true,
    photoNote: 'ছবি দেখে রোগ চেনা এখন শুধু আলুর পাতায় চলে, ধানের পাতা পরে।',
    weather: {
      diseaseBn: 'ব্লাস্ট',
      diseaseOfBn: 'ব্লাস্টের',
      riskTitle: 'আজকের ব্লাস্ট রোগের ঝুঁকি',
      offSeasonTitle: 'এখন ব্লাস্ট রোগের মৌসুম নয়',
      calendarBaseline: false,
      smsWarning: 'ধানে ব্লাস্ট-ঝুঁকি (পরীক্ষামূলক)। পাতা দেখুন।',
      decision: BLAST_DECISION,
      assess: assessBlast,
      classify: (hourly) => strip(classifyBlastDays(summarizeBlastDays(hourly))),
    },
  },
  brinjal: {
    nameBn: 'বেগুন',
    ofBn: 'বেগুনের',
    plantedQuestion: 'বেগুনের চারা কবে লাগিয়েছেন?',
    startPhrase: 'চারা লেগে গেলে',
    afterHarvest: 'ফসল তোলার সময় পেরিয়ে গেছে। নতুন বেগুন লাগালে তারিখ দিন।',
    // The photo model's leave-one-dataset-out numbers are low (docs/model-card-brinjal.md).
    experimental: true,
    photoNote: null,
    // No weather rule: none is validated for brinjal's diseases in Bangladesh.
    weather: null,
  },
  maize: {
    nameBn: 'ভুট্টা',
    ofBn: 'ভুট্টার',
    plantedQuestion: 'ভুট্টা কবে বুনেছেন?',
    startPhrase: 'চারা গজালে',
    afterHarvest: 'ফসল তোলার সময় পেরিয়ে গেছে। নতুন ভুট্টা বুনলে তারিখ দিন।',
    // The photo model's leave-one-dataset-out numbers are low (docs/model-card-maize.md).
    experimental: true,
    photoNote: null,
    // No weather rule: none is validated for maize's diseases or fall armyworm in Bangladesh.
    weather: null,
  },
  mango: {
    nameBn: 'আম',
    ofBn: 'আমের',
    // A tree has no planting date: /planting keeps its field with one button.
    plantedQuestion: 'আমবাগান যোগ করবেন?',
    startPhrase: 'নতুন পাতা এলে',
    afterHarvest: 'গাছের পাতা নিয়মিত দেখুন।',
    // The photo model's leave-one-dataset-out numbers are low (docs/model-card-mango.md).
    experimental: true,
    photoNote: null,
    // No weather rule: none is validated for mango's diseases in Bangladesh.
    weather: null,
  },
}

export const cropOf = (season: SeasonId): CropSpec => CROPS[SEASONS[season].crop]

// The crops with a weather rule, in registry order: Home's risk, the map, SMS alerts, the ledger,
// the assistant's risk passages, /api/risk and the MCP risk tools read only these.
export const WEATHER_CROPS: CropId[] = CROP_IDS.filter((c) => CROPS[c].weather !== null)
export const hasWeather = (v: unknown): v is CropId => isCropId(v) && CROPS[v].weather !== null

// The rule of a crop already known to have one (from WEATHER_CROPS or hasWeather).
export function ruleOf(crop: CropId): WeatherSpec {
  const rule = CROPS[crop].weather
  if (!rule) throw new Error(`${crop} has no weather rule`)
  return rule
}

export const seasonsOf = (crop: CropId): SeasonId[] => SEASON_IDS.filter((s) => SEASONS[s].crop === crop)

// The paddy season a transplant around `today` most likely belongs to: Boro is planted in winter
// (Nov–Feb, harvested by May), Aman in the monsoon.
export function paddySeasonFor(today: string): SeasonId {
  const month = Number(today.slice(5, 7))
  return month >= 11 || month <= 5 ? 'boro' : 'aman'
}
