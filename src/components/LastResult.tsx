'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { type DiagnosisRecord, getDiagnosis } from '@/lib/captureStore'
import { CROPS } from '@/lib/crops'
import { dateOf, daysBetween, todayIn } from '@/lib/dates'
import { cropOfRecord } from '@/lib/diagnosis/crops'
import { resultWord } from '@/lib/diagnosis/explain'
import { screenFor } from '@/lib/diagnosis/flow'
import { FOLLOW_UP_UNTIL_DAY } from '@/lib/followUp'
import { SearchIcon } from './icons'

/**
 * «শেষ ফলাফল: আলু, নাবি ধসা»: the way back to the last photos' result, on Home and offline. It goes
 * when the follow-up reminder does, two weeks on: by then the leaves need new photos.
 */
export default function LastResult({ className = '' }: { className?: string }) {
  const [record, setRecord] = useState<DiagnosisRecord | null>(null)

  useEffect(() => {
    let cancelled = false
    getDiagnosis()
      .then((r) => {
        if (!cancelled && r) setRecord(r)
      })
      .catch((err) => console.error('Could not read the last result', err))
    return () => {
      cancelled = true
    }
  }, [])

  if (!record || daysBetween(dateOf(record.createdAt), todayIn()) > FOLLOW_UP_UNTIL_DAY) return null
  return (
    <Link
      href={screenFor(record)}
      className={`flex min-h-[46px] items-center justify-between gap-2 rounded-full bg-mist px-3.5 text-base leading-[1.3] font-semibold text-teal-deep no-underline ${className}`}
    >
      <span className="flex items-center gap-2 text-left">
        <SearchIcon size={20} className="shrink-0" />
        <span>
          {record.sample ? 'নমুনার ফলাফল' : 'শেষ ফলাফল'}: {CROPS[cropOfRecord(record)].nameBn}, {resultWord(record)}
        </span>
      </span>
      <span aria-hidden="true">›</span>
    </Link>
  )
}
