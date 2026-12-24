'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { namedCrops } from '@/lib/assistant/cropWords'
import { FAILED, HISTORY_TURNS, MAX_QUESTION, OFFLINE } from '@/lib/assistant/guard'
import { CROPS, CROP_IDS, type CropId } from '@/lib/crops'
import { todayIn } from '@/lib/dates'
import { store, useStored } from '@/lib/deviceStore'
import { fieldCrop } from '@/lib/fieldList'
import { useChosenSeason, useFields } from '@/lib/fields'
import { PHOTO_CROP_NAMES } from '@/lib/guide'
import { read } from '@/lib/voice/player'
import { askIntroSpeech, PROMPT } from '@/lib/voice/speeches'
import { useHearing } from '@/lib/voice/useHearing'
import { primaryClass } from './Buttons'
import { SendIcon } from './icons'
import ListenButton from './ListenButton'
import MicButton from './MicButton'

type Source = { id: string; title: string; source: string; href: string }
type Answer = { answer: string; sources: Source[]; escalate: boolean; askCrop?: boolean; note: string | null }
// `at`: when it was answered. Chats kept from before have none.
type Turn = { q: string; a: Answer; at?: number }
const answered = (q: string, a: Answer) => ({ q, a, at: Date.now() })

// One for each crop, all from the regression set (src/lib/assistant/evalSet.ts), so each has a good answer.
const EXAMPLES = [
  'আজ আমার এলাকায় ধসার ঝুঁকি কেমন?',
  'ধানের ব্লাস্ট রোগ দেখতে কেমন?',
  'বেগুনের ডগা নেতিয়ে পড়ছে, ফলে ফুটো। কী করব?',
  'ভুট্টায় ফেরোমন ফাঁদ কত দূরে দূরে দেব?',
  'আমের পাতায় সাদা গুঁড়া, কী রোগ?',
]
// A little longer than the server takes at most (src/app/api/ask/route.ts): a lost connection never answers.
const TIMEOUT_MS = 65_000
// Kept on this phone only, so earlier answers can be read again offline; nothing is kept on the server.
const STORE = 'cg-ask'
const KEPT_TURNS = 20
// How often the crop is asked for again by itself when it wasn't understood.
const CROP_TRIES = 3

function parseTurns(raw: string | null): Turn[] {
  try {
    const turns = JSON.parse(raw ?? '[]')
    return Array.isArray(turns) ? turns : []
  } catch {
    return []
  }
}

export default function AskChat() {
  const raw = useStored(STORE)
  const turns = useMemo(() => parseTurns(raw), [raw])
  // Only the crop of the field in season leaves the phone, never its dates.
  const fields = useFields()
  const chosen = useChosenSeason()
  const [input, setInput] = useState('')
  // The question being answered, shown until the answer arrives.
  const [pending, setPending] = useState<string | null>(null)
  const busy = pending !== null
  // Why the last question got no answer.
  const [problem, setProblem] = useState<string | null>(null)
  const [clearing, setClearing] = useState(false)
  const mic = useHearing()
  // The answer to a spoken question, by its `at`: it is read aloud by itself.
  const [aloud, setAloud] = useState<number | null>(null)
  // The question box; scrolled to after each turn, so the newest answer sits just above it.
  const box = useRef<HTMLFormElement>(null)

  // A block body: newer Chrome returns a Promise from scrollIntoView, and an expression body would
  // hand it to React as the cleanup, which then crashes the page on the next render.
  useEffect(() => {
    box.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [turns, pending, problem])

  // Shown, and said: for a farmer who is speaking with the app.
  const tell = (text: string) => {
    setProblem(text)
    return read(text).done
  }

  // `crop` is the farmer's answer to «কোন ফসলের কথা বলছেন?»: the question they asked goes again with it, and
  // that exchange leaves the chat, so it never goes back to a model as history. `spoken`: they said it, so
  // everything back to them is said too.
  async function send(question: string, { crop, spoken = false }: { crop?: CropId; spoken?: boolean } = {}) {
    const q = question.trim()
    if (!q || busy) return
    mic.cancel()
    // Only if there is a recording of it, or the server has it ready.
    if (spoken) void read([{ ifHeard: PROMPT.thinking }])
    setPending(q)
    setInput('')
    setProblem(null)
    setClearing(false)
    const kept = turns.filter((t) => !t.a.askCrop)
    // Not kept as an answer, or it would go back to the model as part of the chat. The question returns to
    // the box instead, to send again with one tap.
    const fail = (why: string) => {
      if (spoken) void tell(why)
      else setProblem(why)
      if (!crop) setInput((typed) => typed || q)
    }
    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        body: JSON.stringify({
          question: q,
          crop: crop ?? fieldCrop(fields, todayIn(), chosen),
          history: kept.slice(-HISTORY_TURNS).map((t) => ({ q: t.q, a: t.a.answer })),
        }),
      })
      const a: Answer = await res.json()
      if (typeof a.answer !== 'string') throw new Error(`No answer: HTTP ${res.status}`)
      // The daily limit, or the assistant is down: the server says which.
      if (!res.ok) fail(a.answer)
      else {
        const turn = answered(q, a)
        setAloud(spoken ? turn.at : null)
        store(STORE, JSON.stringify([...kept, turn].slice(-KEPT_TURNS)))
      }
    } catch (err) {
      console.error('Question failed', err)
      fail(navigator.onLine ? FAILED : OFFLINE)
    }
    setPending(null)
  }

  // Sent as soon as it is said: a farmer who can't read can't check the words first. With something typed
  // already, the words are added to it instead.
  async function speak() {
    const typed = input.trim()
    const withTyped = (words: string) => (typed ? `${typed} ${words}` : words).slice(0, MAX_QUESTION)
    setProblem(null)
    const heard = await mic.listen((soFar) => setInput(withTyped(soFar)))
    if (heard === 'stopped') return
    if ('problem' in heard) return void tell(PROMPT[heard.problem])
    // «কোন ফসলের কথা বলছেন?» was asked, and this is a crop's name.
    const asked = turns.at(-1)
    const crops = namedCrops(heard.text)
    if (asked?.a.askCrop && crops.length === 1 && heard.text.split(' ').length <= 3) return send(asked.q, { crop: crops[0], spoken: true })
    if (typed) setInput(withTyped(heard.text))
    else void send(heard.text, { spoken: true })
  }

  async function hearCrop(question: string) {
    for (let left = CROP_TRIES; left > 0; left--) {
      const heard = await mic.listen()
      if (heard === 'stopped') return
      if ('problem' in heard) return void tell(PROMPT[heard.problem])
      const crops = namedCrops(heard.text)
      if (crops.length === 1) return send(question, { crop: crops[0], spoken: true })
      if ((await tell(PROMPT.sayCrop)) === 'stopped') return
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-col gap-3 px-4 pb-3">
        {turns.length === 0 && (
          <div className="stitch-lg flex flex-col gap-2.5 rounded-[20px] p-4">
            <p className="m-0 text-[1rem] leading-[1.45]">
              {PHOTO_CROP_NAMES}: এই ফসলগুলোর রোগ, পোকা আর চাষ, বা অ্যাপ নিয়ে প্রশ্ন {mic.supported ? 'মুখে বলুন বা লিখুন' : 'লিখুন'}। অ্যাপের পরামর্শ থেকে উত্তর দেব, সাথে সূত্র।
            </p>
            {mic.supported && (
              <>
                <ListenButton main text={askIntroSpeech(PHOTO_CROP_NAMES)} label="পড়ে শোনান" className="self-start" />
                <p className="m-0 text-sm leading-[1.4] text-muted">মুখে বলা কথা Google-এর সেবা লিখে দেয়। রেকর্ডিং আমরা রাখি না।</p>
              </>
            )}
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLES.map((e) => (
                <button key={e} type="button" onClick={() => send(e)} className="rounded-full border-0 bg-sand px-3 py-1.5 text-left text-base font-semibold text-ink">
                  {e}
                </button>
              ))}
            </div>
          </div>
        )}

        {turns.map((t, i) => (
          <div key={t.at ?? i} className="flex flex-col gap-2">
            <p className="m-0 max-w-[85%] self-end rounded-[18px] rounded-br-[6px] bg-teal px-3.5 py-2.5 text-[1rem] leading-[1.4] text-white">{t.q}</p>
            <div className="stitch-lg flex max-w-[92%] flex-col gap-2 rounded-[18px] rounded-bl-[6px] p-3.5">
              <p className="m-0 text-[1rem] leading-[1.5]">{t.a.answer}</p>
              {t.a.askCrop && i === turns.length - 1 && (
                <div className="flex flex-wrap gap-2">
                  {CROP_IDS.map((crop) => (
                    <button key={crop} type="button" disabled={busy} onClick={() => send(t.q, { crop })} className={`${primaryClass} min-h-11 px-5 text-base font-bold disabled:opacity-50`}>
                      {CROPS[crop].nameBn}
                    </button>
                  ))}
                </div>
              )}
              {t.a.sources.length > 0 && (
                <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
                  {t.a.sources.map((s) => (
                    <li key={s.id}>
                      <Link href={s.href} className="font-semibold text-teal">
                        {s.title}
                      </Link>
                      <span className="text-muted"> · {s.source}</span>
                    </li>
                  ))}
                </ul>
              )}
              {t.a.escalate && (
                <div className="flex flex-wrap gap-2">
                  <Link href="/camera" className="rounded-full bg-sun px-3 py-1.5 text-base font-bold text-ink no-underline">
                    পাতার ছবি তুলুন
                  </Link>
                </div>
              )}
              {t.a.note && <p className="m-0 text-sm leading-[1.4] text-muted">{t.a.note}</p>}
              <ListenButton
                text={t.a.note ? [t.a.answer, t.a.note] : t.a.answer}
                label="উত্তর পড়ে শোনান"
                className="self-start"
                auto={t.at !== undefined && t.at === aloud}
                onDone={t.a.askCrop && t.at === aloud && i === turns.length - 1 ? () => void hearCrop(t.q) : undefined}
              />
            </div>
          </div>
        ))}

        {pending && (
          <>
            <p className="m-0 max-w-[85%] self-end rounded-[18px] rounded-br-[6px] bg-teal px-3.5 py-2.5 text-[1rem] leading-[1.4] text-white">{pending}</p>
            <p role="status" className="m-0 self-start text-[0.9375rem] font-semibold text-muted">
              ভেবে দেখছি…
            </p>
          </>
        )}
        {problem && (
          <p role="alert" className="m-0 rounded-[14px] bg-amber-soft px-3.5 py-2.5 text-[0.9375rem] leading-[1.45] font-semibold text-[#6B4A00]">
            {problem}
          </p>
        )}
        {turns.length > 0 && !pending && !clearing && (
          <button type="button" onClick={() => setClearing(true)} className="min-h-11 self-center border-0 bg-transparent px-2 text-base font-semibold text-muted">
            আলাপ মুছে ফেলুন
          </button>
        )}
        {/* Asks once, in place: the answers are kept nowhere else. */}
        {turns.length > 0 && !pending && clearing && (
          <div role="group" aria-label="আলাপ মুছবেন?" className="flex flex-wrap items-center justify-center gap-2">
            <span className="text-base font-semibold">সব প্রশ্ন আর উত্তর মুছবেন?</span>
            <button
              type="button"
              onClick={() => {
                store(STORE, null)
                setClearing(false)
              }}
              className="min-h-11 rounded-full border-0 bg-danger px-4 text-base font-bold text-white"
            >
              হ্যাঁ, মুছুন
            </button>
            <button type="button" autoFocus onClick={() => setClearing(false)} className="min-h-11 rounded-full border-2 border-ink bg-transparent px-4 text-base font-bold text-ink">
              থাক
            </button>
          </div>
        )}
      </div>

      <div className="min-h-2 flex-1" />

      <form
        ref={box}
        onSubmit={(e) => {
          e.preventDefault()
          send(input)
        }}
        className="flex shrink-0 flex-wrap items-end gap-2.5 border-t-[1.5px] border-dashed border-stitch bg-paper px-4 py-3"
      >
        <MicButton mic={mic} label="মুখে প্রশ্ন করুন" onSpeak={() => void speak()} disabled={busy} className="w-full" />
        <label className="sr-only" htmlFor="ask-input">
          আপনার প্রশ্ন
        </label>
        <textarea
          id="ask-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={MAX_QUESTION}
          rows={2}
          placeholder={mic.supported ? 'বা লিখুন…' : 'প্রশ্ন লিখুন…'}
          className="min-h-14 min-w-0 flex-1 resize-none rounded-[14px] border-2 border-field bg-paper px-3 py-2 text-[1.0625rem] leading-[1.35] text-ink focus:border-teal focus:outline-none"
        />
        <button type="submit" disabled={busy || !input.trim()} aria-label="পাঠান" className={`${primaryClass} size-14 shrink-0 disabled:opacity-50`}>
          <SendIcon size={24} weight={2.2} />
        </button>
      </form>
    </div>
  )
}
