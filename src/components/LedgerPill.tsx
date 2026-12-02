'use client'

import Link from 'next/link'
import { CheckIcon, LedgerIcon } from '@/components/icons'
import { toBnDigits } from '@/lib/bn'
import { cropOf } from '@/lib/crops'
import { formatTaka } from '@/lib/data'
import { todayIn } from '@/lib/dates'
import { type Field, ledgerFields, mainField, useChosenSeason, useFields } from '@/lib/fields'
import { useLedger } from '@/lib/useLedger'

const PILL =
  'mx-4 mt-2.5 flex min-h-[46px] shrink-0 items-center justify-between gap-2 rounded-full bg-mist px-3.5 text-base font-semibold text-teal-deep no-underline'

/**
 * Home's link to a field's ledger (the field Home shows, else the main one), with this season's real
 * savings once there are any. `hidePlantingPrompt`: Home's setup card already asks for the date.
 * A field without a ledger (a crop with no weather rule, or no date) gets no pill.
 */
export default function LedgerPill({ field, hidePlantingPrompt = false }: { field?: Field | null; hidePlantingPrompt?: boolean }) {
  const fields = ledgerFields(useFields())
  const chosen = useChosenSeason()
  const shown = field === undefined ? mainField(fields, todayIn(), chosen) : field && (fields.find((f) => f.season === field.season) ?? null)
  const state = useLedger(shown)
  if (field && !shown) return null
  const href = shown ? `/ledger?field=${shown.season}` : '/ledger'
  if (state.status === 'ready' && state.ledger.savedCount > 0) {
    return (
      <Link href={href} className={PILL}>
        <span className="flex items-center gap-2">
          <CheckIcon size={20} />
          এই মৌসুমে {toBnDigits(state.ledger.savedCount)}টা স্প্রে বাঁচিয়েছেন
        </span>
        <span className="font-display text-lg font-extrabold">{formatTaka(state.ledger.savedTotal)}</span>
      </Link>
    )
  }
  if (state.status === 'noPlanting' && hidePlantingPrompt) return null
  const text =
    state.status === 'noPlanting'
      ? 'রোপণের তারিখ দিন, হিসাব শুরু হবে'
      : state.status === 'notYet'
        ? `${cropOf(shown?.season ?? 'potato').startPhrase} মৌসুমের হিসাব শুরু হবে`
        : 'মৌসুমের হিসাব দেখুন'
  return (
    <Link href={state.status === 'noPlanting' ? '/planting' : href} className={PILL}>
      <span className="flex items-center gap-2">
        <LedgerIcon size={20} />
        {text}
      </span>
      <span aria-hidden="true">›</span>
    </Link>
  )
}
