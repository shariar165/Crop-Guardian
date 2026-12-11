'use client'

import Link from 'next/link'
import { useState } from 'react'
import { addReport, parseSaved, REPORTS_KEY, reportableOf, reportPayload, savedFor, type SendOutcome } from '@/lib/areaReport'
import type { DiagnosisRecord } from '@/lib/captureStore'
import { useHydrated, useStored } from '@/lib/deviceStore'
import { clientPlace } from '@/lib/placeCookies'
import { CheckIcon, PinIcon } from './icons'
import { tealClass } from './Buttons'

const DONE: Record<'counted' | 'repeat' | 'offline', string> = {
  counted: 'এলাকার হিসাবে যোগ হয়েছে। ধন্যবাদ!',
  repeat: '১৪ দিনের মধ্যে আপনি এটা আগেই যোগ করেছেন, তাই আবার গোনা হলো না।',
  offline: 'নেট এলে পাঠিয়ে দেব।',
}

/**
 * «এলাকার হিসাবে যোগ করব?» on a result that names a disease or pest: one tap adds it to the area
 * reports (src/lib/reports.ts), so farmers nearby hear of it on the map and by SMS. Only the date,
 * union, crop and class are sent. It needs a union and a signed-in phone.
 */
export default function ReportOffer({ record, className = '' }: { record: DiagnosisRecord; className?: string }) {
  const hydrated = useHydrated()
  const saved = savedFor(parseSaved(useStored(REPORTS_KEY)), record)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<Exclude<SendOutcome, 'counted' | 'repeat'> | null>(null)

  if (!hydrated || !reportableOf(record)) return null
  const box = `mx-4 mt-3.5 flex shrink-0 flex-col gap-2 rounded-[18px] bg-mist px-3.5 py-3 text-teal-deep ${className}`

  if (saved) {
    return (
      <section aria-live="polite" className={box}>
        <p className="m-0 flex items-start gap-2 text-[0.9375rem] leading-[1.4] font-semibold">
          {saved.state !== 'offline' && <CheckIcon size={20} weight={2.6} className="mt-0.5 shrink-0" />}
          {DONE[saved.state]}
        </p>
      </section>
    )
  }

  const unionId = clientPlace().unionId
  if (!unionId) {
    return (
      <section className={box}>
        <p className="m-0 text-[0.9375rem] leading-[1.4]">এলাকার হিসাবে যোগ করতে আগে আপনার ইউনিয়ন বেছে নিন।</p>
        <Link href="/planting" className="flex items-center gap-1.5 self-start text-base font-bold text-teal">
          <PinIcon size={20} />
          ইউনিয়ন বেছে নিন
        </Link>
      </section>
    )
  }

  async function add() {
    const payload = reportPayload(record, unionId!)
    if (!payload) return
    setBusy(true)
    setProblem(null)
    const outcome = await addReport(record, payload)
    setBusy(false)
    if (outcome === 'signedOut' || outcome === 'refused') setProblem(outcome)
  }

  return (
    <section aria-labelledby="report-offer-title" className={box}>
      <h2 id="report-offer-title" className="m-0 font-display text-lg leading-[1.2] font-bold text-ink">
        এলাকার হিসাবে যোগ করব?
      </h2>
      <p className="m-0 text-[0.9375rem] leading-[1.4]">
        কাছের কৃষকেরা ম্যাপে আর SMS-এ জানবেন। ছবি যাবে না, শুধু ইউনিয়ন, তারিখ আর রোগ বা পোকার নাম। কয়েকজন না হলে সংখ্যা দেখানো হয় না।
      </p>
      {problem === 'signedOut' && (
        <div role="alert" className="flex flex-col gap-1">
          <p className="m-0 text-[0.9375rem] leading-[1.4] font-semibold">যোগ করতে মোবাইল নম্বর দিয়ে ঢুকুন, তারপর আবার চাপুন।</p>
          <Link href={`/sign-in?next=${encodeURIComponent('/result')}`} className="self-start text-base font-bold text-teal underline">
            মোবাইল নম্বর দিয়ে ঢুকুন →
          </Link>
        </div>
      )}
      {problem === 'refused' && (
        <p role="alert" className="m-0 text-[0.9375rem] leading-[1.4] font-semibold">
          এই ফলাফল যোগ করা গেল না। ১৪ দিনের বেশি পুরোনো ফলাফল যোগ হয় না।
        </p>
      )}
      <button type="button" onClick={add} disabled={busy} className={`${tealClass} min-h-12 self-start px-5 text-base font-bold`}>
        {busy ? 'একটু দাঁড়ান…' : 'হ্যাঁ, যোগ করুন'}
      </button>
    </section>
  )
}
