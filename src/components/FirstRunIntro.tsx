'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { primaryClass } from '@/components/Buttons'
import GuideIcon from '@/components/GuideIcon'
import ListenButton from '@/components/ListenButton'
import Modal from '@/components/Modal'
import { toBnDigits } from '@/lib/bn'
import { store, useHydrated, useStored } from '@/lib/deviceStore'
import { INTRO, INTRO_SEEN_KEY } from '@/lib/guide'
import { AUTO_READ_KEY } from '@/lib/speech'
import { AUTO_READ_HINT, sectionSpeech } from '@/lib/voice/speeches'
import { CheckIcon } from './icons'

/**
 * Four short cards over Home, the first time the app opens on this phone; then never again. In
 * showcase mode (`showcase`, from the server) every card links judges to the English /docs.
 */
export default function FirstRunIntro({ showcase = false }: { showcase?: boolean }) {
  const hydrated = useHydrated()
  const seen = useStored(INTRO_SEEN_KEY)
  const router = useRouter()
  const [step, setStep] = useState(0)
  const autoRead = useStored(AUTO_READ_KEY) === '1'
  if (!hydrated || seen) return null

  const card = INTRO[step]
  const last = step === INTRO.length - 1
  const done = (to?: string) => {
    store(INTRO_SEEN_KEY, '1')
    if (to) router.push(to)
  }

  return (
    <Modal labelledBy="intro-title" onClose={() => done()} className="h-dvh max-h-dvh flex-col bg-cream open:flex">
      <div className="flex shrink-0 items-center justify-between px-4 pt-4">
        <span className="text-sm font-bold text-muted">
          {toBnDigits(step + 1)} / {toBnDigits(INTRO.length)}
        </span>
        <button type="button" onClick={() => done()} className="min-h-11 border-0 bg-transparent px-2 text-base font-bold text-teal">
          বাদ দিন
        </button>
      </div>

      <div key={step} className="flex flex-1 flex-col items-center justify-center gap-5 px-6 text-center">
        <GuideIcon kind={card.icon} size="lg" />
        {/* Focus starts on the words, so a screen reader reads them first and no button looks picked. */}
        <h1 id="intro-title" tabIndex={-1} data-autofocus className="m-0 font-display text-[1.75rem] leading-[1.2] font-extrabold outline-none">
          {card.title}
        </h1>
        <p className="m-0 text-[1.0625rem] leading-[1.5]">{card.text}</p>
        <ListenButton text={step === 0 && !autoRead ? [...sectionSpeech(card), AUTO_READ_HINT] : sectionSpeech(card)} label="পড়ে শোনান" auto={autoRead} />
        {/* A farmer who can't read hears of this button on the first card (AUTO_READ_HINT). */}
        <button
          type="button"
          role="switch"
          aria-checked={autoRead}
          onClick={() => store(AUTO_READ_KEY, autoRead ? null : '1')}
          className={`flex min-h-12 items-center gap-2 rounded-full border-2 px-4 text-base font-bold text-ink ${autoRead ? 'border-sun bg-sun-soft' : 'border-line bg-paper'}`}
        >
          {autoRead && <CheckIcon size={20} weight={2.6} />}
          <span>সব পাতা নিজে থেকে পড়ে শোনাও</span>
        </button>
      </div>

      <div className="flex shrink-0 justify-center gap-2 pb-4" aria-hidden="true">
        {INTRO.map((c, i) => (
          <span key={c.title} className={`h-2 rounded-full ${i === step ? 'w-6 bg-ink' : 'w-2 bg-line'}`} />
        ))}
      </div>

      <div className="flex shrink-0 flex-col gap-2 px-4 pb-6">
        {showcase && (
          <button type="button" lang="en" onClick={() => done('/docs')} className="min-h-11 border-0 bg-transparent text-base font-bold text-teal">
            For judges (English) →
          </button>
        )}
        {last ? (
          <>
            <button type="button" onClick={() => done('/planting?from=intro')} className={`${primaryClass} min-h-[64px] font-display text-[1.375rem] font-extrabold`}>
              জমির খবর দিন
            </button>
            <button type="button" onClick={() => done()} className="min-h-12 border-0 bg-transparent text-base font-bold text-teal">
              পরে দেব
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setStep(step + 1)} className={`${primaryClass} min-h-[64px] font-display text-[1.375rem] font-extrabold`}>
            পরের
          </button>
        )}
      </div>
    </Modal>
  )
}
