import Link from 'next/link'
import BottomNav from '@/components/BottomNav'
import { PrimaryLink } from '@/components/Buttons'
import FieldsGate, { type CropPanels, type CropRisks, ExperimentalNote, GuideLink, HomeCameraButton } from '@/components/FieldsGate'
import FirstRunIntro from '@/components/FirstRunIntro'
import HomeHeader from '@/components/HomeHeader'
import InstallButton from '@/components/InstallButton'
import { CameraIcon, CheckIcon, OfflineIcon, PinIcon, SearchIcon, SprayIcon, SproutIcon, WarnIcon } from '@/components/icons'
import { DayGlyph } from '@/components/illustrations'
import LastResult from '@/components/LastResult'
import LedgerPill from '@/components/LedgerPill'
import SmsOffer from '@/components/SmsOffer'
import SprayButton from '@/components/SprayButton'
import { CROP_IDS, type CropId, CROPS, ruleOf, WEATHER_CROPS } from '@/lib/crops'
import { DAY_STATE, type Risk, RISK_VIEW } from '@/lib/data'
import { viewerAlerts } from '@/lib/alertDb'
import { AUDIO_KEY, type SpeechPart } from '@/lib/audioKeys'
import { bnWeekday } from '@/lib/bn'
import { GUIDE_CROPS } from '@/lib/cropGuides'
import { todayIn } from '@/lib/dates'
import { canDiagnose } from '@/lib/diagnosis/crops'
import { getPlace } from '@/lib/place'
import { upazilaCounts } from '@/lib/reportDb'
import { type AreaCount, upazilaLine } from '@/lib/reports'
import { showcaseActive } from '@/lib/showcase'
import { buildDecision, type RiskAssessment } from '@/lib/risk'
import { fetchHourlyForecast, type HourlyForecast } from '@/lib/weather'

// The live forecast at the farmer's place, or null when it can't be fetched. Never a made-up one.
async function loadForecast(lat: number, lon: number): Promise<HourlyForecast | null> {
  try {
    return await fetchHourlyForecast(lat, lon)
  } catch (err) {
    console.error('Live risk unavailable:', err)
    return null
  }
}

// Every rule's risk from the one forecast, or null if any rule can't read it.
function assessAll(hourly: HourlyForecast): Partial<Record<CropId, RiskAssessment>> | null {
  try {
    const today = todayIn()
    return Object.fromEntries(WEATHER_CROPS.map((c) => [c, ruleOf(c).assess(hourly, today)]))
  } catch (err) {
    console.error('Live risk unavailable:', err)
    return null
  }
}

// Shown in place of the risk when the forecast can't be fetched.
function NoForecast({ place }: { place: string }) {
  return (
    <section role="alert" className="stitch-lg mx-4 mt-4 flex shrink-0 flex-col gap-2 rounded-[20px] p-4">
      <span className="flex items-center gap-2 text-sm font-semibold text-muted">
        <OfflineIcon size={20} />
        {place}
      </span>
      <h1 className="m-0 font-display text-[1.5625rem] leading-[1.15] font-extrabold">আবহাওয়ার তথ্য আনা যায়নি</h1>
      <p className="m-0 text-[0.9375rem] leading-[1.45]">
        নেট নেই, বা আবহাওয়ার খবর এখন আসছে না। তাই আজকের ঝুঁকি বলতে পারছি না। পাতার ছবি তুলে রোগ চেনা নেট ছাড়াও চলে।
      </p>
      <Link href="/" className="text-base font-semibold text-teal">
        আবার চেষ্টা করুন
      </Link>
    </section>
  )
}

// The risk badge's icon: a warning only on danger days, so নিরাপদ never shows a triangle.
const BADGE_ICON: Record<Risk, typeof WarnIcon> = { danger: WarnIcon, watch: SearchIcon, safe: CheckIcon }

type Viewer = { signedIn: boolean; alerts: boolean; hasUnion: boolean }

// What farmers in the upazila reported for this crop, once enough have (src/lib/reports.ts). Only
// for a farmer who chose their union: the default upazila's reports aren't theirs.
function AreaNews({ crop, counts, upazilaId }: { crop: CropId; counts: AreaCount[] | null; upazilaId: string | null }) {
  const line = counts && upazilaId ? upazilaLine(counts, upazilaId, crop) : null
  if (!line) return null
  return (
    <section className="mx-4 mt-3 flex shrink-0 items-start gap-2.5 rounded-2xl bg-mist px-3.5 py-2.5 text-teal-deep">
      <PinIcon size={22} className="mt-0.5 shrink-0" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm font-semibold">এলাকার খবর</span>
        <p className="m-0 text-[0.9375rem] leading-[1.4] font-semibold text-ink">{line}</p>
        <Link href="/map" className="text-base font-bold text-teal">
          ম্যাপে দেখুন
        </Link>
      </div>
    </section>
  )
}

// Home's header, 5-day strip and decision for one crop. `viewer.alerts`: they get SMS alerts.
function cropPanels(crop: CropId, live: RiskAssessment, place: string, viewer: Viewer): Omit<CropPanels, 'area'> {
  const { alerts } = viewer
  const spec = ruleOf(crop)
  const { today: risk, reason } = live
  const view = RISK_VIEW[risk]
  const BadgeIcon = BADGE_ICON[risk]
  const days = live.days.map((d, i) => ({ ...d, name: i === 0 ? 'আজ' : bnWeekday(d.date), ...DAY_STATE[d.risk] }))
  const decision = buildDecision(live.days, risk, spec.decision, alerts)
  // Fixed parts can be read from a recording (src/lib/audioKeys.ts); the place and the numbers can't.
  const speech: SpeechPart[] = [
    { text: `${place}। ${spec.riskTitle}:` },
    { text: view.word + '।', audio: AUDIO_KEY.riskWord(risk) },
    { text: reason + '।' },
    { text: view.title + '।', audio: AUDIO_KEY.riskTitle(risk) },
    { text: decision, audio: decision === spec.decision[risk] ? AUDIO_KEY.decision(crop, risk) : undefined },
  ]

  return {
    risk,
    header: (
      <HomeHeader view={view} place={place} speech={speech}>
        <span className="text-[0.9375rem] font-medium">{spec.riskTitle}</span>
        <div
          className="flex items-center gap-2 self-start rounded-[14px] pt-1 pr-4 pb-0.5 pl-3"
          style={{ background: view.badgeBg, color: view.badgeInk }}
        >
          <BadgeIcon size={26} weight={2.4} />
          <span className="font-display text-[2.125rem] leading-[1.15] font-extrabold">{view.word}</span>
        </div>
        <span className="text-[0.9375rem] leading-[1.4] font-medium">{reason}</span>
      </HomeHeader>
    ),
    strip: (
      <section aria-label="৫ দিনের পূর্বাভাস" className="stitch mx-4 mt-3.5 grid shrink-0 grid-cols-5 gap-1 rounded-[18px] px-2.5 py-3">
        {days.map((d) => (
          <div key={d.date} className="flex flex-col items-center gap-[3px]">
            <span className="text-sm font-semibold">{d.name}</span>
            <DayGlyph risk={d.risk} />
            <span className="text-sm font-bold" style={{ color: d.color }}>
              {d.word}
            </span>
          </div>
        ))}
      </section>
    ),
    decision: (
      <section className="stitch-lg mx-4 mt-2 flex shrink-0 items-start gap-3.5 rounded-[20px] p-4">
        <div
          className="flex size-14 shrink-0 items-center justify-center rounded-full"
          style={{ background: view.accentSoft, color: view.accent }}
        >
          {view.icon === 'spray' ? <SprayIcon size={32} /> : <SproutIcon size={32} />}
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-sm font-semibold text-muted">আজকের সিদ্ধান্ত</span>
          <h1 className="m-0 font-display text-[1.5625rem] leading-[1.15] font-extrabold">{view.title}</h1>
          <p className="m-0 text-[0.9375rem] leading-[1.45]">{decision}</p>
          <ExperimentalNote crop={crop} />
          <Link href="/guide#risk" className="mt-0.5 text-base font-semibold text-teal">
            কেন এই পরামর্শ?
          </Link>
          {risk === 'danger' && (
            <>
              {/* The title asks the farmer to look at the leaves today; the camera is how. */}
              <PrimaryLink href={`/camera?crop=${crop}`} className="mt-1.5 min-h-12 gap-2 self-start px-4 text-base font-bold">
                <CameraIcon size={22} weight={2.2} />
                পাতার ছবি তুলুন
              </PrimaryLink>
              <SprayButton className="mt-1 self-start" />
            </>
          )}
          {/* Every day until alerts are on or the farmer says এখন না: most won't open the app daily.
              Last, so on danger days the camera comes first. */}
          <SmsOffer signedIn={viewer.signedIn} enabled={alerts} hasUnion={viewer.hasUnion} className="mt-2" />
        </div>
      </section>
    ),
  }
}

// Home's parts for a crop with no weather rule: no risk colour, 5-day strip or weather decision,
// only the crop and a reminder to look at the leaves, with the camera for that crop if it has a model.
function noRulePanels(crop: CropId, place: string): Omit<CropPanels, 'area'> {
  const spec = CROPS[crop]
  const title = 'এই ফসলের আবহাওয়ার ঝুঁকির খবর এখনো নেই'
  const photo = canDiagnose(crop)
  const advice = photo ? 'নিয়মিত পাতা দেখুন। দাগ বা পোকা দেখলে ছবি তুলুন।' : 'নিয়মিত পাতা দেখুন।'
  return {
    risk: null,
    header: (
      <HomeHeader view={RISK_VIEW.safe} place={place} speech={`${place}। ${spec.nameBn}। ${title}। ${advice}`}>
        <span className="text-[0.9375rem] font-medium">{spec.nameBn}</span>
        <h1 className="m-0 font-display text-[1.625rem] leading-[1.15] font-extrabold">{title}</h1>
      </HomeHeader>
    ),
    strip: null,
    decision: (
      <section className="stitch-lg mx-4 mt-3.5 flex shrink-0 items-start gap-3.5 rounded-[20px] p-4">
        <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-mist text-teal">
          <SproutIcon size={32} />
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-sm font-semibold text-muted">আজকের পরামর্শ</span>
          <p className="m-0 text-[0.9375rem] leading-[1.45]">{advice}</p>
          {photo ? (
            <PrimaryLink href={`/camera?crop=${crop}`} className="mt-1.5 min-h-12 gap-2 self-start px-4 text-base font-bold">
              <CameraIcon size={22} weight={2.2} />
              পাতার ছবি তুলুন
            </PrimaryLink>
          ) : (
            spec.photoNote && <p className="m-0 text-sm leading-[1.4] font-semibold text-amber">{spec.photoNote}</p>
          )}
        </div>
      </section>
    ),
  }
}

// Today's live risk at the farmer's union (or the upazila) for each field in season (see FieldsGate).
export default async function Home() {
  const [place, sms] = await Promise.all([getPlace(), viewerAlerts()])
  const viewer: Viewer = { signedIn: sms.signedIn, alerts: sms.enabled, hasUnion: place.union !== null }
  // The upazila's reports count for a farmer who chose their union.
  const [hourly, counts] = await Promise.all([
    loadForecast(place.lat, place.lon),
    place.union ? upazilaCounts(place.upazila.id) : Promise.resolve(null),
  ])
  // Until the farmer picks a union, the default upazila's risk is an example, not theirs.
  const placeLabel = place.union ? place.name : `উদাহরণ: ${place.name}`
  const live = hourly && assessAll(hourly)
  const showcase = showcaseActive()

  const riskByCrop: CropRisks | null = live ? Object.fromEntries(CROP_IDS.map((c) => [c, live[c]?.today ?? null])) : null
  let gate: React.ReactNode
  if (!live) {
    gate = (
      <>
        <NoForecast place={placeLabel} />
        <LedgerPill />
      </>
    )
  } else {
    const panels = Object.fromEntries(
      CROP_IDS.map((c) => {
        const assessed = live[c]
        const area = <AreaNews crop={c} counts={counts?.upazilas ?? null} upazilaId={place.union ? place.upazila.id : null} />
        return [c, { ...(assessed ? cropPanels(c, assessed, placeLabel, viewer) : noRulePanels(c, placeLabel)), area }]
      }),
    ) as Record<CropId, CropPanels>
    gate = <FieldsGate today={todayIn()} place={placeLabel} hasUnion={place.union !== null} panels={panels} />
  }

  return (
    <div className="flex flex-1 flex-col">
      {gate}

      <div className="min-h-4 flex-1" />

      <div className="flex shrink-0 flex-col gap-2.5 px-4 pb-3.5">
        <HomeCameraButton today={todayIn()} risks={riskByCrop} />
        <LastResult />
        <GuideLink today={todayIn()} risks={riskByCrop} guides={GUIDE_CROPS} />
        <InstallButton />
        {/* Showcase mode only (src/lib/showcase.ts): the English page for a competition's judges. */}
        {showcase && (
          <Link href="/docs" lang="en" className="self-center text-[0.9375rem] font-bold text-teal">
            For judges (English) →
          </Link>
        )}
      </div>

      <BottomNav />
      <FirstRunIntro showcase={showcase} />
    </div>
  )
}
