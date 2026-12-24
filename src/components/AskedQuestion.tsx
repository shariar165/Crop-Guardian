'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Answer } from '@/lib/captureStore'
import type { Question } from '@/lib/diagnosis/questions'
import { read } from '@/lib/voice/player'
import { replyIn } from '@/lib/voice/reply'
import { PROMPT } from '@/lib/voice/speeches'
import { useHearing } from '@/lib/voice/useHearing'
import { AnswerArt } from './illustrations'
import { WaveIcon } from './icons'
import MicButton from './MicButton'

// After saying back what it understood: time to tap the other answer. A "yes" can confirm a disease.
const CORRECT_MS = 1500
// Asked again by itself this often, then the farmer taps the microphone.
const TRIES = 3

const CARDS = [
  ['yes', 'হ্যাঁ, আছে'],
  ['no', 'না, নেই'],
] as const

/**
 * One question about the leaf (give it the question's id as key). It is read aloud when it appears: the
 * farmer tapped to get here, so the browser allows sound. The answer is a tap, or spoken: the app says back
 * what it understood, and once a farmer has answered by voice (`talking`), listens by itself after reading
 * the next question.
 */
export default function AskedQuestion({ question: q, talking, onTalking, onAnswer }: { question: Question; talking: boolean; onTalking: (talking: boolean) => void; onAnswer: (a: Answer) => void }) {
  const mic = useHearing()
  const [reading, setReading] = useState<'not yet' | 'now' | 'over'>('not yet')
  const [message, setMessage] = useState<string | null>(null)
  // Understood, but not given yet.
  const [picked, setPicked] = useState<Answer | null>(null)
  // What the voice is doing now. A tap ends it, and an answer still on its way is dropped.
  const turn = useRef<symbol | null>(null)

  async function takeAnswer() {
    const mine = Symbol()
    turn.current = mine
    const over = () => turn.current !== mine
    onTalking(true)
    for (let left = TRIES; left > 0; left--) {
      const heard = await mic.listen()
      if (over() || heard === 'stopped') return
      if ('problem' in heard) {
        setMessage(PROMPT[heard.problem])
        await read(PROMPT[heard.problem]).done
        return
      }
      const reply = replyIn(heard.text)
      if (!reply) {
        setMessage(PROMPT.sayAnswer)
        await read(PROMPT.sayAnswer).done
        if (over()) return
        continue
      }
      setMessage(null)
      setPicked(reply)
      await read(PROMPT[reply]).done
      if (over()) return
      await new Promise((resolve) => setTimeout(resolve, CORRECT_MS))
      if (!over()) onAnswer(reply)
      return
    }
  }

  const listenNext = useEffectEvent(() => {
    if (talking && mic.supported) void takeAnswer()
  })

  useEffect(() => {
    const mine = Symbol()
    turn.current = mine
    const { done, stop } = read(q.text, { onStart: () => setReading('now') })
    done.then((outcome) => {
      // A question that was never read shows nothing, so the line's space doesn't open up late.
      setReading((r) => (r === 'now' ? 'over' : r))
      if (turn.current === mine && outcome !== 'stopped') listenNext()
    })
    return () => {
      turn.current = null
      stop()
    }
  }, [q.text])

  function tap(answer: Answer) {
    turn.current = null
    mic.cancel()
    onTalking(false)
    onAnswer(answer)
  }

  return (
    <div className="flex flex-1 flex-col gap-3.5 px-4 py-[18px]">
      {/* Once read, the line keeps its space, so the question doesn't jump up under the farmer's thumb. */}
      {reading !== 'not yet' && (
        <div className={`flex items-center gap-2 text-sm font-semibold text-teal ${reading === 'over' ? 'invisible' : ''}`} aria-hidden={reading === 'over'}>
          <WaveIcon size={22} />
          প্রশ্নটা পড়ে শোনানো হচ্ছে
        </div>
      )}
      <h2 className="m-0 font-display text-[1.6875rem] leading-[1.2] font-extrabold">{q.text}</h2>
      <div className="grid grid-cols-2 gap-3">
        {CARDS.map(([kind, label]) => (
          <button
            key={kind}
            type="button"
            onClick={() => tap(kind)}
            className={`flex flex-col items-center gap-2.5 rounded-[20px] border-2 px-2.5 pt-2.5 pb-3.5 text-ink active:bg-sun-soft ${
              picked === kind ? 'border-sun bg-sun-soft outline-4 outline-sun' : 'border-ink bg-paper'
            }`}
          >
            <AnswerArt kind={q.art[kind]} />
            <span className="font-display text-[1.3125rem] font-extrabold">{label}</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => tap('unsure')}
        className={`min-h-12 self-center rounded-3xl border-2 border-dashed px-[22px] text-base font-bold text-muted-2 ${picked === 'unsure' ? 'border-sun bg-sun-soft' : 'border-stitch bg-transparent'}`}
      >
        জানি না
      </button>
      {/* Always on screen: a farmer who can't read wouldn't know to scroll for it. */}
      <div className="sticky bottom-0 -mx-4 mt-auto -mb-[18px] flex flex-col gap-2 bg-cream px-4 pt-2 pb-4 empty:hidden">
        {message && (
          <p role="alert" className="m-0 rounded-[14px] bg-amber-soft px-3.5 py-2.5 text-[0.9375rem] leading-[1.45] font-semibold text-[#6B4A00]">
            {message}
          </p>
        )}
        <MicButton mic={mic} label="মুখে উত্তর দিন" onSpeak={takeAnswer} className="w-full" />
      </div>
    </div>
  )
}
