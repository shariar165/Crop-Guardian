import Link from 'next/link'
import BottomNav from '@/components/BottomNav'
import ListenButton from '@/components/ListenButton'
import MapView, { type AreaReports, type CaseCounts, type MapArea, type UnionRisk } from '@/components/MapView'
import { unionById } from '@/lib/areas'
import { DAY_STATE, RISKS } from '@/lib/data'
import { toBnDigits } from '@/lib/bn'
import { confirmedCounts } from '@/lib/caseDb'
import { CROP_IDS, type CropId, CROPS, ruleOf, WEATHER_CROPS } from '@/lib/crops'
import { todayIn } from '@/lib/dates'
import { getPlace } from '@/lib/place'
import { upazilaCounts } from '@/lib/reportDb'
import { type AreaCount, countList, REPORT_WINDOW_DAYS, UNVERIFIED } from '@/lib/reports'
import { shapesOf } from '@/lib/shapes'
import { fetchHourlyForecastMany } from '@/lib/weather'

export const metadata = { title: 'এলাকার ঝুঁকি ম্যাপ — সবুজবিধি' }

// Today's weather risk for every crop with a rule at each union's centroid, from one forecast request.
async function unionRisks(unions: { id: string; lat: number; lon: number }[]): Promise<Partial<Record<CropId, UnionRisk[]>> | null> {
  try {
    const forecasts = await fetchHourlyForecastMany(unions)
    const today = todayIn()
    const forCrop = (c: CropId) => unions.map((u, i) => ({ id: u.id, risk: ruleOf(c).assess(forecasts[i], today).today }))
    return Object.fromEntries(WEATHER_CROPS.map((c) => [c, forCrop(c)]))
  } catch (err) {
    console.error('Union forecasts unavailable:', err)
    return null
  }
}

// Officer-confirmed late blight in the last week and month, in this upazila; null without the database.
async function caseCounts(ids: Set<string>): Promise<CaseCounts | null> {
  try {
    const [week, month] = await Promise.all([confirmedCounts(7), confirmedCounts(30)])
    // unionById also maps cases saved with the old bare Shibganj ids.
    const here = (m: Map<string, number>) => {
      const out: Record<string, number> = {}
      for (const [raw, n] of m) {
        const id = unionById(raw)?.id
        if (id && ids.has(id)) out[id] = (out[id] ?? 0) + n
      }
      return out
    }
    return { week: here(week), month: here(month) }
  } catch (err) {
    console.error('Case counts unavailable:', err)
    return null
  }
}

// Farmers' reports in this upazila, as text per crop and area (the map can't load the area index to
// name the classes). Null without the database.
async function areaReports(upazilaId: string): Promise<AreaReports | null> {
  const counts = await upazilaCounts(upazilaId)
  if (!counts) return null
  const byCrop = (list: AreaCount[]) =>
    Object.fromEntries(CROP_IDS.flatMap((c) => (list.some((x) => x.crop === c) ? [[c, list.filter((x) => x.crop === c)]] : []))) as Partial<
      Record<CropId, AreaCount[]>
    >
  const upazila = byCrop(counts.upazilas.filter((c) => c.area === upazilaId))
  const unions = byCrop(counts.unions)
  return {
    upazila: Object.fromEntries(Object.entries(upazila).map(([c, list]) => [c, countList(list)])),
    unions: Object.fromEntries(
      Object.entries(unions).map(([c, list]) => [c, Object.fromEntries(list.map((x) => [x.area, countList([x])]))]),
    ),
  }
}

function speechFor(area: MapArea, risks: Partial<Record<CropId, UnionRisk[]>> | null, counts: CaseCounts | null, reports: AreaReports | null): string {
  const reported = CROP_IDS.flatMap((c) => (reports?.upazila[c] ? [`${CROPS[c].ofBn} ${reports.upazila[c]}`] : []))
  const reportText = reported.length
    ? ` কৃষকদের খবর, গত ${toBnDigits(REPORT_WINDOW_DAYS)} দিনে, ${UNVERIFIED}: ${reported.join('; ')}।`
    : ''
  if (!risks) return `এলাকার আবহাওয়ার তথ্য এখন আনা যায়নি।${reportText}`
  const perCrop = WEATHER_CROPS.map((c) => {
    const groups = [...RISKS].reverse().flatMap((r) => {
      const names = area.unions.filter((u) => risks[c]?.find((x) => x.id === u.id)?.risk === r).map((u) => u.nameBn)
      return names.length ? [`${names.join(', ')}: ${DAY_STATE[r].word}`] : []
    })
    return `${CROPS[c].ofBn} ${ruleOf(c).diseaseBn} রোগ। ${groups.join('। ')}।`
  })
  const cases = counts ? Object.values(counts.week).reduce((a, b) => a + b, 0) : null
  const caseText =
    cases === null ? '' : cases ? ` এই সপ্তাহে কর্মকর্তা ${toBnDigits(cases)}টা নাবি ধসা নিশ্চিত করেছেন।` : ' এই সপ্তাহে কোনো নিশ্চিত কেস নেই।'
  return `${area.name} উপজেলায় আজকের আবহাওয়া-ঝুঁকি। ${perCrop.join(' ')}${caseText}${reportText}`
}

// The farmer's upazila (Shibganj, Bogura, until they pick theirs).
export default async function MapPage() {
  const place = await getPlace()
  const { upazila, district } = place
  const shapes = await shapesOf(upazila.id)
  const area: MapArea = {
    name: upazila.nameBn,
    viewBox: (shapes?.viewBox ?? [0, 0, 338, 284]).join(' '),
    unions: (shapes?.unions ?? []).flatMap((s) => {
      const u = upazila.unions.find((x) => x.id === s.id)
      return u ? [{ ...s, nameBn: u.nameBn }] : []
    }),
  }
  const [risks, counts, reports] = await Promise.all([
    unionRisks(upazila.unions),
    caseCounts(new Set(upazila.unions.map((u) => u.id))),
    areaReports(upazila.id),
  ])
  return (
    <div className="flex flex-1 flex-col">
      <header className="flex shrink-0 items-center justify-between pt-4 pr-4 pl-[18px]">
        <div className="flex flex-col leading-[1.2]">
          <h1 className="m-0 font-display text-[1.5625rem] font-extrabold">আশেপাশের ঝুঁকি</h1>
          <span className="text-sm font-medium text-muted">
            {upazila.nameBn} উপজেলা, {district.nameBn} ·{' '}
            <Link href={`/planting?d=${district.id}`} className="font-bold text-teal">
              বদলান
            </Link>
          </span>
        </div>
        <ListenButton main text={speechFor(area, risks, counts, reports)} label="ম্যাপের সারাংশ শোনান" />
      </header>

      <MapView area={area} risksByCrop={risks} counts={counts} reports={reports} mine={place.union?.id ?? null} />

      <div className="min-h-4 flex-1" />
      <BottomNav />
    </div>
  )
}
