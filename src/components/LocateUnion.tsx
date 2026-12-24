'use client'

import { useRef, useState, useSyncExternalStore } from 'react'
import { chooseUnion, findUnionNear } from '@/app/planting/actions'
import { read } from '@/lib/voice/player'
import { replyIn } from '@/lib/voice/reply'
import { foundUnionSpeech, PROMPT } from '@/lib/voice/speeches'
import { useHearing } from '@/lib/voice/useHearing'
import { PinIcon } from './icons'
import ListenButton from './ListenButton'
import MicButton from './MicButton'

type State =
  | { step: 'idle' }
  | { step: 'locating' }
  | { step: 'found'; id: string; name: string }
  | { step: 'error'; message: string }

const MESSAGE = {
  denied: 'অবস্থান জানার অনুমতি দেওয়া হয়নি। নিচের তালিকা থেকে বেছে নিন।',
  unavailable: 'অবস্থান পাওয়া গেল না। ফোনের লোকেশন চালু করে আবার চেষ্টা করুন, বা তালিকা থেকে বেছে নিন।',
  outside: 'আপনার এলাকা এখনো যুক্ত হয়নি — তালিকা থেকে বেছে নিন',
  offline: 'নেট নেই। নেট চালু করে আবার চেষ্টা করুন, বা তালিকা থেকে বেছে নিন।',
}

const noSubscribe = () => () => {}

/**
 * "আমার অবস্থান": finds the union nearest the phone and asks the farmer to confirm it, then saves it
 * like a tap on the list. Hidden where the browser has no geolocation (and before hydration).
 */
export default function LocateUnion({ next }: { next: string }) {
  const supported = useSyncExternalStore(noSubscribe, () => 'geolocation' in navigator, () => false)
  const [state, setState] = useState<State>({ step: 'idle' })
  if (!supported) return null

  function locate() {
    setState({ step: 'locating' })
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        findUnionNear(coords.latitude, coords.longitude).then(
          (union) => setState(union ? { step: 'found', ...union } : { step: 'error', message: MESSAGE.outside }),
          () => setState({ step: 'error', message: MESSAGE.offline }),
        )
      },
      (err) => setState({ step: 'error', message: err.code === err.PERMISSION_DENIED ? MESSAGE.denied : MESSAGE.unavailable }),
      // A union is several km across, so a coarse, recent fix is enough and comes faster.
      { timeout: 10_000, maximumAge: 5 * 60_000, enableHighAccuracy: false },
    )
  }

  if (state.step === 'found') return <FoundUnion id={state.id} name={state.name} next={next} onNo={() => setState({ step: 'idle' })} />

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={locate}
        disabled={state.step === 'locating'}
        className="flex min-h-14 items-center justify-center gap-2 rounded-[16px] border-2 border-ink bg-sun px-4 text-[1.0625rem] font-bold text-ink disabled:opacity-70"
      >
        <PinIcon size={24} weight={2.2} />
        {state.step === 'locating' ? 'অবস্থান খুঁজছি…' : 'আমার অবস্থান থেকে বেছে নিন'}
      </button>
      {state.step === 'error' && (
        <p role="alert" className="m-0 text-[0.9375rem] leading-[1.45] font-semibold text-[#8A3424]">
          {state.message}
        </p>
      )}
    </div>
  )
}

/** «এটাই?», answered with a tap or by voice. */
function FoundUnion({ id, name, next, onNo }: { id: string; name: string; next: string; onNo: () => void }) {
  const mic = useHearing()
  const yes = useRef<HTMLButtonElement>(null)
  const [message, setMessage] = useState<string | null>(null)

  async function answer() {
    setMessage(null)
    const heard = await mic.listen()
    if (heard === 'stopped') return
    const reply = 'text' in heard ? replyIn(heard.text) : null
    if (reply === 'yes') return yes.current?.click()
    if (reply === 'no') return onNo()
    const why = 'problem' in heard ? PROMPT[heard.problem] : PROMPT.sayYesNo
    setMessage(why)
    void read(why)
  }

  return (
    <form action={chooseUnion} className="flex flex-col gap-2.5 rounded-[16px] border-2 border-ink bg-sun-soft p-3.5">
      <input type="hidden" name="next" value={next} />
      <div className="flex items-start justify-between gap-2">
        <span className="text-[0.9375rem] font-semibold">আপনার অবস্থানের সবচেয়ে কাছের ইউনিয়ন:</span>
        <ListenButton main text={foundUnionSpeech(name)} label="ইউনিয়নের নাম শোনান" />
      </div>
      <span className="font-display text-xl leading-[1.3] font-extrabold">{name}</span>
      <span className="text-base font-bold">এটাই?</span>
      <div className="flex gap-2.5">
        <button ref={yes} type="submit" name="union" value={id} className="h-12 flex-1 rounded-full border-0 bg-sun text-base font-bold text-ink">
          হ্যাঁ, এটাই
        </button>
        <button type="button" onClick={onNo} className="h-12 flex-1 rounded-full border-2 border-ink bg-transparent text-base font-bold text-ink">
          না, তালিকা থেকে
        </button>
      </div>
      {message && (
        <p role="alert" className="m-0 text-[0.9375rem] leading-[1.45] font-semibold">
          {message}
        </p>
      )}
      <MicButton mic={mic} label="মুখে বলুন" onSpeak={() => void answer()} />
    </form>
  )
}
