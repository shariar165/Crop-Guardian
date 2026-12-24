'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'
import { audioSrc, RECORDED, type SpeechPart } from '@/lib/audioKeys'
import { store, useStored } from '@/lib/deviceStore'
import { BENGALI_VOICE_STEPS, SPEECH_ENGINE_STEPS } from '@/lib/guide'
import { bengaliVoice, loadedVoices, quiet, rateOf, speak, SPEECH_CRASHED_KEY, SPEECH_RATE_KEY, speechChunks } from '@/lib/speech'
import { SpeakerIcon, StopIcon } from './icons'
import { Sheet } from './Modal'

type Variant = 'sand' | 'glass' | 'sky' | 'outline'

// Why a tap can't read aloud: no Bengali voice on the phone, the engine gave up, the tab died while
// reading last time, or the browser has no speech at all.
type Problem = 'voice' | 'failed' | 'crashed' | 'unsupported'

const VARIANT: Record<Variant, string> = {
  sand: 'h-11 px-3.5 rounded-full bg-sand text-ink text-[0.9375rem] font-semibold gap-1.5',
  glass: 'h-11 px-3.5 rounded-full bg-white/12 text-cream text-[0.9375rem] font-semibold gap-1.5',
  sky: 'h-11 px-3 rounded-full bg-white/78 text-ink text-[0.9375rem] font-semibold gap-1.5',
  outline: 'min-h-[66px] rounded-[20px] border-2 border-ink bg-transparent text-ink text-lg font-bold gap-2 justify-center',
}

// Plays a recording to the end. Rejects if it can't be played (offline, unsupported).
function playFile(audio: HTMLAudioElement, src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    audio.onended = () => resolve()
    audio.onerror = () => reject(new Error(`No audio at ${src}`))
    audio.src = src
    audio.play().catch(reject)
  })
}

/**
 * Reads `text` aloud in Bengali, part by part: a part with a recording (`audio`, see
 * src/lib/audioKeys.ts) plays it when the file exists, and anything else uses the phone's speech
 * engine, in short pieces, at the speed chosen in /settings. `audio` on its own is the recording
 * for the whole `text`. When the phone can't read Bengali (no voice, no engine, or the engine gives
 * up), a tap says why and what to do, rather than staying silent. If the tab died while reading last
 * time, a tap explains that and offers to try again rather than crashing again.
 */
export default function ListenButton({
  text,
  audio,
  label,
  variant = 'sand',
  className = '',
}: {
  text: string | SpeechPart[]
  audio?: string
  label: string
  variant?: Variant
  className?: string
}) {
  const [speaking, setSpeaking] = useState(false)
  const [sheet, setSheet] = useState<Problem | null>(null)
  const crashed = useStored(SPEECH_CRASHED_KEY) === '1'
  const rate = rateOf(useStored(SPEECH_RATE_KEY))
  // Bumped to stop a reading in progress: each part checks it before starting.
  const run = useRef(0)
  const player = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    const synth = window.speechSynthesis
    // Some browsers (Chrome) load voices asynchronously; asking for them starts the load.
    synth?.getVoices()
    return () => {
      // A counter, not a node: the latest value is the one to bump.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      run.current++
      quiet(synth)
      player.current?.pause()
    }
  }, [])

  function stop() {
    run.current++
    quiet(window.speechSynthesis)
    player.current?.pause()
    setSpeaking(false)
  }

  // `anyway`: the farmer asked to try without a Bengali voice.
  async function play(anyway = false) {
    const id = ++run.current
    const synth: SpeechSynthesis | undefined = window.speechSynthesis
    const parts = typeof text === 'string' ? [{ text, audio }] : text
    const explain = (why: Problem) => {
      setSpeaking(false)
      setSheet(why)
    }
    setSpeaking(true)
    const voices = synth ? await loadedVoices(synth) : []
    const voice = bengaliVoice(voices)
    if (run.current !== id) return
    // Only a fully recorded text can be heard without the engine. An empty list says nothing about the
    // phone's voices, so then the engine gets its try.
    if (parts.some((p) => !(p.audio && RECORDED.has(p.audio)))) {
      if (!synth) return explain('unsupported')
      if (!voice && voices.length > 0 && !anyway) return explain('voice')
    }
    quiet(synth)
    for (const part of parts) {
      if (run.current !== id) return
      if (part.audio && RECORDED.has(part.audio)) {
        player.current ??= new Audio()
        try {
          await playFile(player.current, audioSrc(part.audio))
          continue
        } catch {
          if (run.current !== id) return
        }
      }
      if (!synth) continue
      for (const chunk of speechChunks(part.text)) {
        if (run.current !== id) return
        const read = await speak(synth, chunk, { voice, rate })
        if (!read && run.current === id) return explain(voice ? 'failed' : 'voice')
      }
    }
    if (run.current === id) setSpeaking(false)
  }

  function toggle() {
    if (speaking) return stop()
    if (crashed) return setSheet('crashed')
    play()
  }

  function retry() {
    store(SPEECH_CRASHED_KEY, null)
    setSheet(null)
    play(true)
  }

  const close = () => setSheet(null)
  const again = (
    <button type="button" onClick={retry} className="min-h-12 border-0 bg-transparent px-1 text-base font-bold text-teal">
      আবার চেষ্টা করুন
    </button>
  )
  const Glyph = speaking ? StopIcon : SpeakerIcon
  return (
    <>
      <button
        type="button"
        aria-label={speaking ? 'পড়া থামান' : label}
        aria-pressed={speaking}
        onClick={toggle}
        className={`flex items-center border-0 ${VARIANT[variant]} ${className}`}
      >
        <Glyph size={variant === 'outline' ? 24 : 22} weight={variant === 'outline' ? 2.2 : 2} />
        {/* In its own element: a browser that translates the page swaps bare text for its own, and React,
            asked to put the other icon in front of text that is gone, then drops the whole page
            («This page couldn't load» on every শুনুন). */}
        <span>{speaking ? 'থামান' : 'শুনুন'}</span>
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
