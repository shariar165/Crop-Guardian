import type { Mic, MicState } from '@/lib/voice/useHearing'
import { primaryClass } from './Buttons'
import { MicIcon, StopIcon } from './icons'

const NOW: Record<Exclude<MicState, 'closed'>, string> = { opening: 'মাইক খুলছে…', open: 'শুনছি, বলুন…', thinking: 'বুঝে দেখছি…' }

/** The big microphone: one tap to speak. It closes by itself after the last word, or with another tap. */
export default function MicButton({ mic, label, onSpeak, disabled = false, className = '' }: { mic: Mic; label: string; onSpeak: () => void; disabled?: boolean; className?: string }) {
  if (!mic.supported) return null
  const { state } = mic
  const closed = state === 'closed'
  return (
    <button
      type="button"
      disabled={disabled || state === 'thinking'}
      aria-pressed={!closed}
      onClick={closed ? onSpeak : state === 'open' ? mic.finish : mic.cancel}
      className={`${closed ? primaryClass : 'flex items-center justify-center rounded-[20px] bg-danger text-white'} ${state === 'open' ? 'animate-pulse' : ''} min-h-16 gap-2.5 border-0 px-4 font-display text-[1.3125rem] font-extrabold disabled:opacity-60 ${className}`}
    >
      {closed ? <MicIcon size={30} weight={2.2} /> : <StopIcon size={26} weight={2.2} />}
      <span aria-live="polite">{state === 'closed' ? label : NOW[state]}</span>
    </button>
  )
}
