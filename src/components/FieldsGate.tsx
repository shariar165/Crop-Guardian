'use client'

import Link from 'next/link'
import { createContext, useContext, useEffect } from 'react'
import { bnDate } from '@/lib/bn'
import { type CropId, CROPS, cropOf, hasWeather, SEASONS, type SeasonId } from '@/lib/crops'
import { type Risk, RISK_VIEW } from '@/lib/data'
import { useHydrated } from '@/lib/deviceStore'
import { canDiagnose } from '@/lib/diagnosis/crops'
import { chooseSeason, type Field, mainField, useChosenSeason, useFields } from '@/lib/fields'
import { rememberPlaceName } from '@/lib/placeCookies'
import { offSeasonMessage, riskActive, seasonFor } from '@/lib/season'
import { offSeasonSpeech } from '@/lib/voice/speeches'
import FollowUpCard from './FollowUpCard'
import { PrimaryLink } from './Buttons'
import HomeHeader from './HomeHeader'
import { CameraIcon, PinIcon } from './icons'
import LedgerPill from './LedgerPill'

// Home's parts for one crop, rendered on the server from that crop's rule. A crop without a rule has
// no risk and no 5-day strip. `area`: the farmers' reports in the upazila (src/lib/reports.ts), if any.
export type CropPanels = {
  risk: Risk | null
  header: React.ReactNode
  strip: React.ReactNode | null
  decision: React.ReactNode
  area: React.ReactNode | null
}

// Today's risk per crop; null for a crop without a weather rule.
export type CropRisks = Partial<Record<CropId, Risk | null>>

// The season whose risk Home is showing, for the spray button inside the server-rendered decision.
const ShownSeason = createContext<SeasonId>('potato')
export const useShownSeason = () => useContext(ShownSeason)

type Candidate = { season: SeasonId; planted: string | null }

const RANK: Record<Risk, number> = { safe: 0, watch: 1, danger: 2 }

const riskOfCrop = (panels: Record<CropId, CropPanels>): CropRisks => Object.fromEntries(Object.entries(panels).map(([c, p]) => [c, p.risk]))

// The fields in the field today, and the one Home shows: the farmer's last choice, else the
// riskiest. None in season means Home shows the off-season header. Shared with HomeCameraButton,
// so both agree on which risk is on screen.
function useShown(today: string, risks: CropRisks) {
  const fields = useFields()
  const chosen = useChosenSeason()
  const candidates: Candidate[] = fields.length ? fields : [{ season: 'potato', planted: null }]
  const active = candidates.filter((f) => riskActive(seasonFor(today, f.planted, f.season)))
  // A crop without a rule ranks below নিরাপদ, so a field with a forecast is shown first.
  const riskOf = (f: Candidate) => {
    const risk = risks[SEASONS[f.season].crop]
    return risk ? RANK[risk] : -1
  }
  const shown: Candidate | undefined = active.find((f) => f.season === chosen) ?? [...active].sort((a, b) => riskOf(b) - riskOf(a))[0]
  return { candidates, active, shown }
}

/**
 * Home's big «পাতার ছবি তুলুন» under the decision. Hidden on a danger day, and for a crop without a
 * rule that has a model, when the card has its own camera button right above it; the nav's is
 * always there too.
 */
export function HomeCameraButton({ today, risks }: { today: string; risks: CropRisks | null }) {
  const { shown } = useShown(today, risks ?? {})
  const crop = shown && SEASONS[shown.season].crop
  if (risks && crop && (risks[crop] === 'danger' || (!hasWeather(crop) && canDiagnose(crop)))) return null
  return (
    <PrimaryLink href="/camera" className="h-[70px] gap-3">
      <CameraIcon size={30} weight={2.2} />
      <span className="font-display text-[1.4375rem] font-extrabold">পাতার ছবি তুলুন</span>
    </PrimaryLink>
  )
}

/*
 * Shows Home's risk (rendered on the server for every crop) for the fields on this device that are
 * in the field today. Several in season get a chip each; the farmer's last choice is kept, else the
 * riskiest is shown. The server can't read the fields, so it renders as if none is set (the usual
 * potato season, as before fields); the real fields take over right after hydration.
 */
export default function FieldsGate({
  today,
  place,
  hasUnion,
  panels,
}: {
  today: string
  place: string
  hasUnion: boolean
  panels: Record<CropId, CropPanels>
}) {
  const hydrated = useHydrated()
  const fields = useFields()
  // Lets a case sent from the phone name the place (src/lib/shareCase.ts).
  useEffect(() => {
    if (hasUnion) rememberPlaceName(place)
  }, [hasUnion, place])
  const chosen = useChosenSeason()
  const { candidates, active, shown } = useShown(today, riskOfCrop(panels))

  if (shown) {
    const p = panels[SEASONS[shown.season].crop]
    const field = fields.find((f) => f.season === shown.season) ?? null
    return (
      <ShownSeason.Provider value={shown.season}>
        {p.header}
        {!hasUnion && <SetupCard hasField={field !== null} />}
        <FollowUpCard />
        {hydrated && active.length > 1 && <FieldChips seasons={active.map((f) => f.season)} shown={shown.season} />}
        {p.strip}
        {hasUnion && <FieldNote field={field} many={fields.length > 1} />}
        {p.decision}
        {p.area}
        <LedgerPill field={field} hidePlantingPrompt={!hasUnion} />
      </ShownSeason.Provider>
    )
  }
  const main = mainField(fields, today, chosen)
  const off: Candidate = main ?? candidates[0]
  return (
    <>
      <OffSeasonHeader season={off.season} planted={off.planted} today={today} place={place} />
      {hasUnion ? <FieldNote field={main} many={fields.length > 1} /> : <SetupCard hasField={main !== null} />}
      <FollowUpCard />
      <LedgerPill field={main} hidePlantingPrompt={!hasUnion} />
    </>
  )
}

/**
 * Home's link to the growing advice of the crop shown, or to the first guide when that crop has none
 * yet (`guides` lists the crops with one, from cropGuides.ts on the server).
 */
export function GuideLink({ today, risks, guides }: { today: string; risks: CropRisks | null; guides: CropId[] }) {
  const { shown, candidates } = useShown(today, risks ?? {})
  const crop = SEASONS[(shown ?? candidates[0]).season].crop
  const guide = guides.includes(crop) ? crop : guides[0]
  if (!guide) return null
  return (
    <Link href={`/${guide}`} className="self-center text-base font-bold text-teal">
      {CROPS[guide].nameBn} চাষের পরামর্শ →
    </Link>
  )
}

function FieldChips({ seasons, shown }: { seasons: SeasonId[]; shown: SeasonId }) {
  return (
    <div role="group" aria-label="কোন জমির ঝুঁকি দেখবেন" className="mx-4 mt-3 flex shrink-0 gap-2">
      {seasons.map((s) => (
        <button
          key={s}
          type="button"
          aria-pressed={s === shown}
          onClick={() => chooseSeason(s)}
          className={`h-11 flex-1 rounded-full border-2 px-3 text-base font-bold ${
            s === shown ? 'border-ink bg-ink text-cream' : 'border-line bg-paper text-ink'
          }`}
        >
          {SEASONS[s].nameBn}
        </button>
      ))}
    </div>
  )
}

function OffSeasonHeader({ season: id, planted, today, place }: { season: SeasonId; planted: string | null; today: string; place: string }) {
  const crop = cropOf(id)
  const title = crop.weather?.offSeasonTitle ?? `এখন ${crop.ofBn} মৌসুম নয়`
  const message = offSeasonMessage(seasonFor(today, planted, id), id)
  return (
    <HomeHeader view={RISK_VIEW.safe} place={place} speech={offSeasonSpeech({ place, title, message })}>
      <h1 className="m-0 font-display text-[1.625rem] leading-[1.15] font-extrabold">{title}</h1>
      <span className="text-[0.9375rem] leading-[1.4] font-medium">{message}</span>
    </HomeHeader>
  )
}

// Until a union is chosen, the one prompt for setup, right under the header: the risk above it is
// only the default upazila's, shown as an example.
function SetupCard({ hasField }: { hasField: boolean }) {
  return (
    <Link
      href="/planting"
      className="mx-4 mt-3 flex shrink-0 items-center gap-3 rounded-[18px] border-2 border-sun bg-sun-soft px-4 py-3 text-ink no-underline"
    >
      <PinIcon size={28} weight={2.2} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-display text-[1.0625rem] leading-[1.3] font-extrabold">
          {hasField ? 'আপনার এলাকা জানান' : 'আপনার এলাকা আর ফসল জানান'} <span className="whitespace-nowrap">— ১ মিনিট</span>
        </span>
        <span className="text-[0.875rem] leading-[1.35] font-medium">ওপরের ঝুঁকি শুধু উদাহরণ</span>
      </span>
      <span aria-hidden="true" className="shrink-0 text-2xl font-bold text-teal">
        ›
      </span>
    </Link>
  )
}

// Asks for a field, or shows the field's date with a way to change it.
function FieldNote({ field, many }: { field: Field | null; many: boolean }) {
  if (!field) {
    return (
      <Link
        href="/planting"
        className="mx-4 mt-2 flex shrink-0 items-center justify-between gap-2 rounded-[14px] bg-sun-soft px-3.5 py-2 text-base leading-[1.35] font-semibold text-ink no-underline"
      >
        কোন ফসল কবে লাগিয়েছেন? জানালে ঝুঁকি আরও ঠিক হবে
        <span className="shrink-0 text-teal">জানান</span>
      </Link>
    )
  }
  return (
    <Link href="/planting" className="mx-4 mt-2 shrink-0 self-center text-base font-semibold text-muted no-underline">
      {field.planted === null ? (
        // A perennial crop (mango) has no planting date.
        SEASONS[field.season].nameBn
      ) : (
        <>
          {many ? `${SEASONS[field.season].nameBn} ` : ''}রোপণ: {bnDate(field.planted)}
        </>
      )}{' '}
      · <span className="text-teal underline">বদলান</span>
    </Link>
  )
}

// Under a decision: "পরীক্ষামূলক" while the crop's rule is not checked against real outbreaks, and
// a word that leaf photos can't diagnose this crop yet.
export function ExperimentalNote({ crop }: { crop: CropId }) {
  const { experimental, weather } = CROPS[crop]
  const photoNote = canDiagnose(crop) ? null : CROPS[crop].photoNote
  if (!(experimental && weather) && !photoNote) return null
  return (
    <p className="m-0 text-sm leading-[1.4] font-semibold text-amber">
      {experimental && weather && `পরীক্ষামূলক: ${weather.diseaseOfBn} এই হিসাব এখনো মাঠে যাচাই হয়নি। `}
      {photoNote}
    </p>
  )
}
