'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'
import { store, useStored } from '@/lib/deviceStore'
import { BENGALI_VOICE_STEPS, INTRO_SEEN_KEY, SPEECH_ENGINE_STEPS } from '@/lib/guide'
import { AUTO_READ_KEY, SPEECH_CRASHED_KEY } from '@/lib/speech'
import type { Speech } from '@/lib/voice/clip'
import { read, type Reading } from '@/lib/voice/player'
import type { Problem } from '@/lib/voice/sequence'
import { SpeakerIcon, StopIcon } from './icons'
import { Sheet } from './Modal'

type Variant = 'sand' | 'glass' | 'sky' | 'outline'

const VARIANT: Record<Variant, string> = {
  sand: 'h-11 px-3.5 rounded-full bg-sand text-ink text-[0.9375rem] font-semibold gap-1.5',
  glass: 'h-11 px-3.5 rounded-full bg-white/12 text-cream text-[0.9375rem] font-semibold gap-1.5',
  sky: 'h-11 px-3 rounded-full bg-white/78 text-ink text-[0.9375rem] font-semibold gap-1.5',
  outline: 'min-h-[66px] rounded-[20px] border-2 border-ink bg-transparent text-ink text-lg font-bold gap-2 justify-center',
}

const SETTLE_MS = 300

/**
 * Reads `text` aloud in Bengali (src/lib/voice/player.ts): from recordings, else in the server's voice, else
 * in the phone's own. A tap is never silent: when none of them can read it, a note says why and what to do.
 * If the phone's engine took the tab down last time, the note says that and offers to try again.
 *
 * `auto` starts reading by itself once, for a farmer who is talking with the app rather than tapping. `main`,
 * on the one button that reads the whole screen, does so when the farmer asked for it (AUTO_READ_KEY).
 * `onDone` is called when a reading ends, unless it was stopped.
 */
export default function ListenButton({
  text,
  label,
  variant = 'sand',
  className = '',
  auto = false,
  main = false,
  onDone,
}: {
  text: string | Speech
  label: string
  variant?: Variant
  className?: string
  auto?: boolean
  main?: boolean
  onDone?: () => void
}) {
  // `waiting`: asked for, nothing heard yet; the server may take a few seconds to say something new.
  const [state, setState] = useState<'idle' | 'waiting' | 'speaking'>('idle')
  const [sheet, setSheet] = useState<Problem | null>(null)
  const reading = useRef<Reading | null>(null)
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })

  // Asked for by nobody (`quietly`), a reading that fails stays quiet: the note would come out of nowhere.
  function play({ anyway = false, quietly = false } = {}) {
    const mine = read(text, { anyway, onStart: () => reading.current === mine && setState('speaking') })
    reading.current = mine
    setState('waiting')
    mine.done.then((outcome) => {
      if (reading.current !== mine) return
      reading.current = null
      setState('idle')
      if (outcome === 'done' || (quietly && outcome !== 'stopped')) done.current?.()
      else if (outcome !== 'stopped') setSheet(outcome)
    })
  }

  // The voice list loads after the page in Chrome; asking for it starts that.
  useEffect(() => {
    window.speechSynthesis?.getVoices()
    return () => reading.current?.stop()
  }, [])

  const always = useStored(AUTO_READ_KEY) === '1'
  // Under the first cards, Home waits its turn.
  const introSeen = useStored(INTRO_SEEN_KEY) !== null
  const begins = auto || (main && always && introSeen)
  const started = useRef(false)
  useEffect(() => {
    if (!begins || started.current) return
    // Not on a screen the farmer is only passing through.
    const timer = setTimeout(() => {
      started.current = true
      play({ quietly: true })
    }, SETTLE_MS)
    return () => clearTimeout(timer)
    // Once, with the text it opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [begins])

  function toggle() {
    if (reading.current) reading.current.stop()
    else play()
  }

  function retry() {
    store(SPEECH_CRASHED_KEY, null)
    setSheet(null)
    play({ anyway: true })
  }

  const close = () => setSheet(null)
  const again = (
    <button type="button" onClick={retry} className="min-h-12 border-0 bg-transparent px-1 text-base font-bold text-teal">
      আবার চেষ্টা করুন
    </button>
  )
  const busy = state !== 'idle'
  const Glyph = busy ? StopIcon : SpeakerIcon
  return (
    <>
      <button
        type="button"
        aria-label={busy ? 'পড়া থামান' : label}
        aria-pressed={busy}
        onClick={toggle}
        className={`flex items-center border-0 ${VARIANT[variant]} ${state === 'waiting' ? 'animate-pulse' : ''} ${className}`}
      >
        <Glyph size={variant === 'outline' ? 24 : 22} weight={variant === 'outline' ? 2.2 : 2} />
        {/* In its own element: a browser that translates the page swaps bare text for its own, and React,
            asked to put the other icon in front of text that is gone, then drops the whole page
            («This page couldn't load» on every শুনুন). */}
        <span>{state === 'waiting' ? 'আসছে…' : busy ? 'থামান' : 'শুনুন'}</span>
      </button>
      {sheet === 'voice' && (
        <ListenSheet title="ফোনে বাংলা কণ্ঠ পাওয়া যায়নি" intro="একবার নামিয়ে নিলে «শুনুন» বাংলায় পড়বে:" steps={BENGALI_VOICE_STEPS} onClose={close}>
          <button type="button" onClick={retry} className="min-h-12 border-0 bg-transparent px-1 text-base font-bold text-teal">
            তবু পড়ে দেখুন
          </button>
          <Link href="/guide#listen" className="flex min-h-12 items-center px-1 text-base font-bold text-teal">
            নির্দেশিকায় দেখুন
          </Link>
        </ListenSheet>
      )}
      {sheet === 'unsupported' && <ListenSheet title="এই ব্রাউজারে পড়ে শোনানো যায় না" intro="অ্যাপটি Chrome-এ খুলুন, তারপর «শুনুন» চাপুন।" onClose={close} />}
      {sheet === 'failed' && (
        <ListenSheet title="এবার পড়ে শোনানো গেল না" intro="আবার চেষ্টা করুন। তাতেও না হলে ফোনের কণ্ঠ-ইঞ্জিন বদলে দেখুন:" steps={SPEECH_ENGINE_STEPS} onClose={close}>
          {again}
        </ListenSheet>
      )}
      {sheet === 'crashed' && (
        <ListenSheet
          title="আগেরবার পড়তে গিয়ে পাতা বন্ধ হয়েছিল"
          intro="ফোনের কণ্ঠ-ইঞ্জিনে সমস্যা হতে পারে। Google-এর ইঞ্জিন বেছে নিলে সাধারণত ঠিক হয়:"
          steps={SPEECH_ENGINE_STEPS}
          onClose={close}
        >
          {again}
        </ListenSheet>
      )}
    </>
  )
}

function ListenSheet({
  title,
  intro,
  steps = [],
  onClose,
  children,
}: {
  title: string
  intro: string
  steps?: string[]
  onClose: () => void
  children?: React.ReactNode
}) {
  const id = useId()
  return (
    <Sheet labelledBy={id} onClose={onClose}>
      <h2 id={id} className="m-0 font-display text-xl leading-[1.3] font-extrabold">
        {title}
      </h2>
      <p className="m-0 text-[0.9375rem] leading-[1.45]">{intro}</p>
      {steps.length > 0 && (
        <ol className="m-0 flex list-[bengali] flex-col gap-1.5 pl-6 text-[0.9375rem] leading-[1.45]">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      <button type="button" data-autofocus onClick={onClose} className="min-h-12 rounded-full border-0 bg-sun text-base font-bold text-ink">
        ঠিক আছে
      </button>
      {children && <div className="flex flex-wrap items-center justify-center gap-x-5">{children}</div>}
    </Sheet>
  )
}
