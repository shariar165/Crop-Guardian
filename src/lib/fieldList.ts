// The farmer's fields as plain data: parsing and season checks with no device storage, so the
// server can read the copy a signed-in farmer sends for SMS alerts. The phone's store is fields.ts.
import { type CropId, hasWeather, isSeasonId, SEASON_IDS, SEASONS, type SeasonId, type SeasonSpec } from '@/lib/crops'
import { isIsoDate } from '@/lib/dates'
import { riskActive, seasonFor } from '@/lib/season'

// `planted` is null only for a perennial season (a tree crop has no planting date).
export type Field = { season: SeasonId; planted: string | null }

// A field with a planting date: every field but a perennial one.
export type DatedField = Field & { planted: string }

// The fields a season ledger can be kept for: a crop with a weather rule (the ledger counts its
// danger weeks), and a date to count from.
export const ledgerFields = (fields: Field[]): DatedField[] =>
  fields.filter((f): f is DatedField => f.planted !== null && hasWeather(SEASONS[f.season].crop))

export const bySeason = (a: Field, b: Field) => SEASON_IDS.indexOf(a.season) - SEASON_IDS.indexOf(b.season)

// Valid fields only, one per season, in season order.
export const validFields = (list: unknown): Field[] => validFieldsIn(list, SEASONS, isSeasonId) as Field[]

// The same against any list of seasons, so a perennial one can be tested before the registry has it.
// A date is required, except for a perennial season, whose field has none.
export function validFieldsIn<S extends string>(
  list: unknown,
  seasons: Record<S, SeasonSpec>,
  isSeason: (v: unknown) => v is S,
): { season: S; planted: string | null }[] {
  if (!Array.isArray(list)) return []
  const order = Object.keys(seasons)
  const fields = new Map<S, { season: S; planted: string | null }>()
  for (const f of list) {
    const { season, planted } = (typeof f === 'object' && f !== null ? f : {}) as Record<string, unknown>
    if (!isSeason(season) || fields.has(season)) continue
    if (seasons[season].perennial) fields.set(season, { season, planted: null })
    else if (typeof planted === 'string' && isIsoDate(planted)) fields.set(season, { season, planted })
  }
  return [...fields.values()].sort((a, b) => order.indexOf(a.season) - order.indexOf(b.season))
}

// The stored fields. With nothing stored yet, the old planting date (if any) is the potato field.
export function parseFields(raw: string | null, legacyPlanting: string | null): Field[] {
  if (raw === null) return legacyPlanting && isIsoDate(legacyPlanting) ? [{ season: 'potato', planted: legacyPlanting }] : []
  try {
    return validFields(JSON.parse(raw))
  } catch {
    return []
  }
}

export const inSeason = (field: Field, today: string) => riskActive(seasonFor(today, field.planted, field.season))

// The crop a question with no crop in it is about: the field in season, or the one picked on Home
// when two crops are in season. Null when the fields don't settle it.
export function fieldCrop(fields: Field[], today: string, chosen: SeasonId | null): CropId | null {
  const current = fields.filter((f) => inSeason(f, today))
  const picked = current.find((f) => f.season === chosen)
  if (picked) return SEASONS[picked.season].crop
  const crops = new Set(current.map((f) => SEASONS[f.season].crop))
  return crops.size === 1 ? [...crops][0] : null
}
