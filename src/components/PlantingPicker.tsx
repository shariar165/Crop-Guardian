'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { syncAlertFields } from '@/app/account/actions'
import { BN_MONTHS, bnDate, bnDayMonth, toBnDigits } from '@/lib/bn'
import { CROP_IDS, type CropId, CROPS, isSeasonId, paddySeasonFor, SEASONS, type SeasonId, seasonsOf } from '@/lib/crops'
import { todayIn } from '@/lib/dates'
import { useHydrated } from '@/lib/deviceStore'
import { type Field, readFields, removeField, saveField, useFields } from '@/lib/fields'
import { plantingChips } from '@/lib/plantingChips'
import { seasonFor } from '@/lib/season'
import { plantingIn } from '@/lib/voice/planting'
import { read } from '@/lib/voice/player'
import { plantedSpeech, PROMPT, type Speech, WHEN_PLANTED } from '@/lib/voice/speeches'
import { useHearing } from '@/lib/voice/useHearing'
import { primaryClass } from './Buttons'
import MicButton from './MicButton'

const pad = (n: number) => String(n).padStart(2, '0')
const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate()

const SELECT = 'h-14 w-full rounded-[14px] border-2 border-field bg-paper px-3 text-lg font-semibold text-ink'

// The farmer's fields (one per season) and a form to add, change or remove one. `start` picks the
// season the form opens on (e.g. ?season=boro from the ledger).
export default function PlantingPicker({ back, start }: { back: string; start: string | null }) {
  const hydrated = useHydrated()
  const fields = useFields()
  const [season, setSeason] = useState<SeasonId | null>(isSeasonId(start) ? start : null)
  const [spoken, setSpoken] = useState<string | null>(null)
  // A tap on another crop or field leaves the spoken date behind: it was this one's.
  const pick = (s: SeasonId, date: string | null = null) => {
    setSeason(s)
    setSpoken(date)
  }
  // Until the farmer picks, open on the first field they have, else potato.
  const current: SeasonId = season ?? fields[0]?.season ?? 'potato'
  const field = fields.find((f) => f.season === current) ?? null
  if (!hydrated) return null

  return (
    <div className="mt-3 flex shrink-0 flex-col gap-4 px-4">
      {fields.length > 0 && <FieldList fields={fields} onPick={pick} />}
      <SpokenField onHeard={pick} />
      <CropChoice season={current} onChange={pick} />
      {/* Remount per season and saved or spoken date, so the form starts from that date. A tree crop has no
          date, so it is kept with one button. */}
      {SEASONS[current].perennial ? (
        <PerennialForm key={current} season={current} field={field} back={back} />
      ) : (
        <DateForm key={`${current}:${field?.planted ?? 'new'}:${spoken ?? ''}`} season={current} field={field} spoken={spoken} back={back} />
      )}
    </div>
  )
}

// Asked again by itself this often: the crop, then the date, each perhaps misheard once.
const TRIES = 4

/** «কোন ফসল, কবে লাগিয়েছেন?» answered by voice. It fills in the form below, which the farmer keeps with a tap. */
function SpokenField({ onHeard }: { onHeard: (season: SeasonId, date: string | null) => void }) {
  const mic = useHearing()
  const [message, setMessage] = useState<string | null>(null)
  if (!mic.supported) return null

  const tell = (text: string, speech: Speech = [text]) => {
    setMessage(text)
    return read(speech).done
  }

  async function speak() {
    let season: SeasonId | null = null
    let date: string | null = null
    setMessage(null)
    for (let left = TRIES; left > 0; left--) {
      const heard = await mic.listen()
      if (heard === 'stopped') return
      if ('problem' in heard) return void tell(PROMPT[heard.problem])
      const said = plantingIn(heard.text, todayIn())
      season = said.season ?? season
      date = said.date ?? date
      if (season) onHeard(season, date)
      if (season && (date || SEASONS[season].perennial)) {
        setMessage(null)
        void read(plantedSpeech({ season: SEASONS[season].nameBn, date }))
        return
      }
      if ((await (season ? tell(WHEN_PLANTED.join(' '), WHEN_PLANTED) : tell(PROMPT.sayCrop))) === 'stopped') return
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <MicButton mic={mic} label="মুখে বলুন" onSpeak={() => void speak()} />
      <p role={message ? 'alert' : undefined} className={`m-0 text-[0.9375rem] leading-[1.45] ${message ? 'font-semibold' : 'text-muted'}`}>
        {message ?? 'যেমন: দুই সপ্তাহ আগে আলু লাগিয়েছি। বা নিচে চেপে বেছে নিন।'}
      </p>
    </div>
  )
}

function FieldList({ fields, onPick }: { fields: Field[]; onPick: (s: SeasonId) => void }) {
  const today = todayIn()
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {fields.map((f) => {
        const s = seasonFor(today, f.planted, f.season)
        // Only a crop with a weather rule has risk news to date.
        const news = CROPS[SEASONS[f.season].crop].weather !== null && f.planted !== null
        return (
          <li key={f.season}>
            <button
              type="button"
              onClick={() => onPick(f.season)}
              className="stitch flex w-full items-center justify-between gap-2 rounded-[16px] bg-paper px-4 py-3 text-left text-ink"
            >
              <span className="flex flex-col">
                <span className="text-base font-bold">
                  {SEASONS[f.season].nameBn}
                  {f.planted !== null && ` · রোপণ ${bnDate(f.planted)}`}
                </span>
                {news && (
                  <span className="text-sm text-muted">
                    ঝুঁকির খবর: {bnDate(s.start)} থেকে {bnDate(s.end)}
                  </span>
                )}
              </span>
              <span className="shrink-0 text-base font-semibold text-teal">বদলান</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

// Up to three a row, so more crops wrap onto a second row instead of shrinking.
function Toggle({ options, value, onChange, label }: { options: [string, string][]; value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(options.length, 3)}, minmax(0, 1fr))` }}>
      {options.map(([id, name]) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === value}
          onClick={() => onChange(id)}
          className={`min-h-12 rounded-[14px] border-2 text-lg font-bold ${id === value ? 'border-ink bg-ink text-cream' : 'border-line bg-paper text-ink'}`}
        >
          {name}
        </button>
      ))}
    </div>
  )
}

function CropChoice({ season, onChange }: { season: SeasonId; onChange: (s: SeasonId) => void }) {
  const crop = SEASONS[season].crop
  const crops: [CropId, string][] = CROP_IDS.map((c) => [c, CROPS[c].nameBn])
  // Paddy's season follows the month (Boro in winter, Aman in the monsoon); any other crop opens on its first.
  const seasonOfCrop = (c: CropId): SeasonId => (c === 'paddy' ? paddySeasonFor(todayIn()) : seasonsOf(c)[0])
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-semibold text-muted">কোন ফসল?</span>
      <Toggle
        label="ফসল"
        options={crops}
        value={crop}
        onChange={(c) => onChange(seasonOfCrop(c as CropId))}
      />
      {crop === 'paddy' && (
        <Toggle
          label="ধানের মৌসুম"
          options={[
            ['boro', 'বোরো'],
            ['aman', 'আমন'],
          ]}
          value={season}
          onChange={(s) => onChange(s as SeasonId)}
        />
      )}
    </div>
  )
}

// A tree crop (mango) has no planting date: the farmer only says the trees are there.
function PerennialForm({ season, field, back }: { season: SeasonId; field: Field | null; back: string }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  function save() {
    if (!saveField(season, null)) {
      setError('এই ফোনে জমি রাখা গেল না।')
      return
    }
    syncAlertFields(readFields()).catch(() => {})
    router.push(back)
  }
  return (
    <>
      {error && (
        <p role="alert" className="m-0 text-[0.9375rem] font-semibold text-danger">
          {error}
        </p>
      )}
      <button type="button" onClick={save} className={`${primaryClass} min-h-[64px] font-display text-[1.375rem] font-extrabold`}>
        জমি যোগ করুন
      </button>
      {field && <DeleteField season={season} back={back} />}
    </>
  )
}

// Deleting loses the field (and its date and ledger), so it asks once, in place.
function DeleteField({ season, back }: { season: SeasonId; back: string }) {
  const router = useRouter()
  const [confirm, setConfirm] = useState(false)
  function remove() {
    if (!removeField(season)) return
    syncAlertFields(readFields()).catch(() => {})
    router.push(back)
  }
  return confirm ? (
    <div role="alertdialog" aria-labelledby="delete-q" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 py-1">
      <span id="delete-q" className="text-base font-bold">
        মুছে ফেলবেন?
      </span>
      <button type="button" onClick={remove} className="min-h-11 rounded-full border-0 bg-danger px-4 text-base font-bold text-white">
        হ্যাঁ, মুছুন
      </button>
      <button type="button" autoFocus onClick={() => setConfirm(false)} className="min-h-11 rounded-full border-2 border-ink bg-transparent px-5 text-base font-bold text-ink">
        না
      </button>
    </div>
  ) : (
    <button type="button" onClick={() => setConfirm(true)} className="min-h-11 self-center border-0 bg-transparent px-2 text-base font-bold text-danger underline">
      এই জমি মুছে ফেলুন
    </button>
  )
}

function DateForm({ season, field, spoken, back }: { season: SeasonId; field: Field | null; spoken: string | null; back: string }) {
  const router = useRouter()
  const today = todayIn()
  const crop = CROPS[SEASONS[season].crop]
  // Nothing is picked for the farmer: today, picked by itself, was saved with one tap on the button below,
  // and a crop planted weeks ago then got no risk news.
  const first = spoken ?? field?.planted ?? null
  const [date, setDate] = useState<string | null>(first)
  const [error, setError] = useState<string | null>(null)
  const chips = plantingChips(today, season)
  // The dropdowns open for "অন্য তারিখ", or for a saved or spoken date no chip matches.
  const [custom, setCustom] = useState(first !== null && !chips.some((c) => c.date === first))

  const [year, month, day] = (date ?? today).split('-').map(Number)
  const thisYear = Number(today.slice(0, 4))
  const future = date !== null && date > today

  // Keep the day valid when the month or year changes (31 Jan → Feb).
  function change(y: number, m: number, d: number) {
    setDate(`${y}-${pad(m)}-${pad(Math.min(d, daysInMonth(y, m)))}`)
    setError(null)
  }

  function save(value: string) {
    if (!saveField(season, value)) {
      setError('এই ফোনে তারিখ রাখা গেল না।')
      return
    }
    // SMS alerts follow the crops in the field. Offline or signed out, the phone's copy is enough.
    syncAlertFields(readFields()).catch(() => {})
    router.push(back)
  }

  return (
    <>
      <p className="m-0 text-[0.9375rem] leading-[1.45]">
        {/* Only a crop with a weather rule has risk news and a ledger to promise. */}
        {crop.weather
          ? `${crop.plantedQuestion} তারিখ দিলে চারা থেকে ফসল তোলা পর্যন্ত ঠিক সময়ে ${crop.weather.diseaseBn} রোগের ঝুঁকির খবর পাবেন, আর মৌসুমের হিসাব শুরু হবে।`
          : crop.plantedQuestion}
      </p>

      <div role="group" aria-label="কবে লাগিয়েছেন" className="grid grid-cols-3 gap-2">
        {chips.map((c) => {
          const on = !custom && c.date === date
          return (
            <button
              key={c.label}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setCustom(false)
                setDate(c.date)
                setError(null)
              }}
              className={`flex min-h-[60px] flex-col items-center justify-center rounded-[14px] border-2 px-1 leading-[1.25] ${
                on ? 'border-ink bg-ink text-cream' : 'border-line bg-paper text-ink'
              }`}
            >
              <span className="text-base font-bold">{c.label}</span>
              <span className={`text-sm ${on ? 'text-cream/80' : 'text-muted'}`}>{bnDayMonth(c.date)}</span>
            </button>
          )
        })}
        <button
          type="button"
          aria-pressed={custom}
          onClick={() => {
            setCustom(true)
            // The dropdowns can't be empty: what they show is what is picked.
            setDate(date ?? today)
          }}
          className={`min-h-[60px] rounded-[14px] border-2 px-1 text-base leading-[1.25] font-bold ${custom ? 'border-ink bg-ink text-cream' : 'border-line bg-paper text-ink'}`}
        >
          অন্য তারিখ
        </button>
      </div>

      {custom && (
        <div className="grid grid-cols-[1fr_1.6fr_1.3fr] gap-2">
          <label className="flex flex-col gap-1 text-sm font-semibold text-muted">
            দিন
            <select className={SELECT} value={day} onChange={(e) => change(year, month, Number(e.target.value))}>
              {Array.from({ length: daysInMonth(year, month) }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {toBnDigits(i + 1)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold text-muted">
            মাস
            <select className={SELECT} value={month} onChange={(e) => change(year, Number(e.target.value), day)}>
              {BN_MONTHS.map((name, i) => (
                <option key={name} value={i + 1}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold text-muted">
            বছর
            <select className={SELECT} value={year} onChange={(e) => change(Number(e.target.value), month, day)}>
              {[thisYear - 1, thisYear].map((y) => (
                <option key={y} value={y}>
                  {toBnDigits(y)}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {/* Only the dropdowns can reach a future date; the chips show their dates themselves. */}
      {future && (
        <p role="alert" className="m-0 text-[0.9375rem] font-semibold text-danger">
          ভবিষ্যতের তারিখ দেওয়া যাবে না।
        </p>
      )}

      {error && (
        <p role="alert" className="m-0 text-[0.9375rem] font-semibold text-danger">
          {error}
        </p>
      )}

      {date === null && <p className="m-0 text-center text-[0.9375rem] font-semibold text-muted">কবে লাগিয়েছেন, ওপরে চাপুন</p>}
      <button
        type="button"
        disabled={date === null || future}
        onClick={() => date !== null && save(date)}
        className={`${primaryClass} min-h-[64px] font-display text-[1.375rem] font-extrabold disabled:opacity-50`}
      >
        তারিখ রাখুন
      </button>
      {field && <DeleteField season={season} back={back} />}
    </>
  )
}
