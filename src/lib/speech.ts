// Read-aloud with the phone's own speech engine: its settings, its safety, and one reading. Shared by
// ListenButton, the questions and /settings. Client-only.
import { store } from '@/lib/deviceStore'

// «সব পাতা নিজে থেকে পড়ে শোনাও», on the first cards and in /settings: for a farmer who can't read, each
// screen's main «শুনুন» starts by itself.
export const AUTO_READ_KEY = 'crop-guardian:auto-read'

export type SpeechRate = 'slow' | 'normal'
export const SPEECH_RATE_KEY = 'crop-guardian:speech-rate'
export const RATE: Record<SpeechRate, number> = { slow: 0.75, normal: 0.9 }
export const rateOf = (stored: string | null): number => RATE[stored === 'slow' ? 'slow' : 'normal']

// Set just before the phone's speech engine is asked to read, cleared when it finishes or the
// page is left normally. Still set on the next load means the tab died while reading, so the next
// tap explains instead of trying the same engine again.
const PENDING_KEY = 'crop-guardian:speech-pending'
export const SPEECH_CRASHED_KEY = 'crop-guardian:speech-crashed'

export function noteSpeechCrash() {
  try {
    if (localStorage.getItem(PENDING_KEY) === null) return
    localStorage.removeItem(PENDING_KEY)
  } catch {
    return
  }
  store(SPEECH_CRASHED_KEY, '1')
}

export function speechStarted() {
  try {
    localStorage.setItem(PENDING_KEY, '1')
  } catch {}
}

export function speechEnded() {
  try {
    localStorage.removeItem(PENDING_KEY)
  } catch {}
}

if (typeof window !== 'undefined') {
  noteSpeechCrash()
  // Leaving or hiding the page while reading is not a crash.
  window.addEventListener('pagehide', speechEnded)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') speechEnded()
  })
}

/**
 * Splits text into pieces of at most `max` characters at sentence ends (। ? ! and line breaks),
 * then at spaces, so no single utterance is long: some phones' engines stop or fail on long text.
 */
export function speechChunks(text: string, max = 200): string[] {
  const sentences = text
    .split(/(?<=[।?!\n])\s*/)
    .map((s) => s.trim())
    .filter(Boolean)
  const chunks: string[] = []
  for (const sentence of sentences) {
    let rest = sentence
    while (rest.length > max) {
      const cut = rest.lastIndexOf(' ', max)
      const at = cut > 0 ? cut : max
      chunks.push(rest.slice(0, at).trim())
      rest = rest.slice(at).trim()
    }
    if (rest) chunks.push(rest)
  }
  return chunks
}

// Older Safari has speechSynthesis without addEventListener.
export function onVoicesChanged(synth: SpeechSynthesis, onChange: () => void): () => void {
  synth.addEventListener?.('voiceschanged', onChange)
  return () => synth.removeEventListener?.('voiceschanged', onChange)
}

// Android Chrome often returns no voices on the first call and fills them in a moment later.
export function loadedVoices(synth: SpeechSynthesis, waitMs = 1200): Promise<SpeechSynthesisVoice[]> {
  const now = synth.getVoices()
  if (now.length > 0) return Promise.resolve(now)
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer)
      off()
      resolve(synth.getVoices())
    }
    const timer = setTimeout(done, waitMs)
    const off = onVoicesChanged(synth, done)
  })
}

// Engines write Bengali as bn-BD, bn_BD or ben-BGD. Bangladesh's voice comes before India's, and one
// kept on the phone before one that reads over the network.
export function bengaliVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const score = (v: SpeechSynthesisVoice) => (/[-_](bd|bgd)\b/i.test(v.lang) ? 2 : 0) + (v.localService ? 1 : 0)
  return voices.filter((v) => /^(bn|ben)([-_]|$)/i.test(v.lang)).sort((a, b) => score(b) - score(a))[0]
}

// Some engines misbehave when cancel() comes with nothing to cancel, right before speak().
export function quiet(synth: SpeechSynthesis | undefined) {
  if (synth && (synth.speaking || synth.pending)) synth.cancel()
  speechEnded()
}

// An engine that hasn't said a word by now isn't going to: some never answer at all, and the button
// would sit on থামান with nothing to hear. A voice read over the network needs a few seconds.
export const START_TIMEOUT_MS = 8000

/**
 * Reads one piece of text. Resolves to true once it has been read or was stopped (by the farmer, or
 * by another শুনুন), and to false if the engine couldn't read it. Never rejects.
 */
export function speak(
  synth: SpeechSynthesis,
  text: string,
  { voice, rate, onStart }: { voice?: SpeechSynthesisVoice; rate: number; onStart?: () => void },
): Promise<boolean> {
  return new Promise((resolve) => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const done = (read: boolean) => {
      clearTimeout(timer)
      speechEnded()
      resolve(read)
    }
    try {
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = 'bn-BD'
      if (voice) utterance.voice = voice
      utterance.rate = rate
      utterance.onstart = () => {
        clearTimeout(timer)
        onStart?.()
      }
      utterance.onend = () => done(true)
      utterance.onerror = (e) => done(e.error === 'canceled' || e.error === 'interrupted')
      timer = setTimeout(() => {
        synth.cancel()
        done(false)
      }, START_TIMEOUT_MS)
      speechStarted()
      synth.speak(utterance)
    } catch (err) {
      console.error('Speech failed', err)
      done(false)
    }
  })
}
