// Makes a reading heard (see sequence.ts), one at a time in the whole app: starting one stops the other.
// Client-only.
import { readStored } from '@/lib/deviceStore'
import { bengaliVoice, loadedVoices, quiet, rateOf, speak, SPEECH_CRASHED_KEY, SPEECH_RATE_KEY, speechChunks } from '@/lib/speech'
import { type Clip, clipsOf, type Speech } from './clip'
import { RECORDED_IDS, VOICE } from './recorded'
import { type Outcome, type Problem, readAll, type Segment, segmentsOf, textOf } from './sequence'
import { takeTurn } from './turn'

const RECORDED: ReadonlySet<string> = new Set(Object.values(RECORDED_IDS).flatMap((ids) => ids.split(' ').filter(Boolean)))

export const audioSrc = (id: string) => `/audio/${VOICE}/${id}.mp3`
const srcOf = (s: Segment) => (s.recorded ? audioSrc(s.clips[0].id) : `/api/voice?t=${encodeURIComponent(textOf(s))}`)

// A recording is about 25 KB. The server may first have to make its clip, and keeps it: the place's name,
// which a reading can do without, isn't waited for, and is there the next time.
const RECORDED_WAIT_MS = 6000
const SERVER_WAIT_MS = 15_000
const OPTIONAL_WAIT_MS = 1200
const PLAY_WAIT_MS = 5000
// Slower without a lower pitch: browsers keep it by default.
const SLOW = 0.8

// After the server said no (its daily limit, or no voice there), it isn't asked again for a while: each
// question to it would be a pause for the farmer.
const REST_MS = 10 * 60_000
let restUntil = 0

// Half a hundredth of a second of silence. Browsers let a page make sound only from a tap, and Safari only
// through an element that has already played in one: this plays in the tap, and the reading reuses it.
const SILENCE = 'data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA=='
let element: HTMLAudioElement | null = null
let allowed = false
function player(): HTMLAudioElement {
  element ??= new Audio()
  if (!allowed) {
    element.src = SILENCE
    element.play().then(
      () => (allowed = true),
      () => {},
    )
  }
  return element
}

/** Call it from a tap that will be answered aloud only later: after a spoken question, for one. */
export const allowSound = () => void player()

// The sound as a blob URL: a whole file, which plays the same from the network and from the phone's cache.
// Null when there is none: offline, too slow, stopped, or the server has no voice to give.
async function load(s: Segment, signal: AbortSignal): Promise<string | null> {
  if (!s.recorded && Date.now() < restUntil) return null
  const give = new AbortController()
  const up = () => give.abort()
  const timer = setTimeout(up, s.recorded ? RECORDED_WAIT_MS : s.clips[0].optional ? OPTIONAL_WAIT_MS : SERVER_WAIT_MS)
  signal.addEventListener('abort', up)
  try {
    const res = await fetch(srcOf(s), { signal: give.signal })
    if (res.status === 429 || res.status === 503) restUntil = Date.now() + REST_MS
    return res.ok ? URL.createObjectURL(await res.blob()) : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', up)
  }
}

function playUrl(audio: HTMLAudioElement, url: string, rate: number, onStart: () => void, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    // A browser that neither plays nor says why mustn't leave the button waiting.
    const timer = setTimeout(() => end(false), PLAY_WAIT_MS)
    const end = (played: boolean) => {
      clearTimeout(timer)
      audio.onended = audio.onerror = audio.onplaying = null
      URL.revokeObjectURL(url)
      resolve(played)
    }
    audio.onended = () => end(true)
    audio.onerror = () => end(false)
    audio.onplaying = () => {
      clearTimeout(timer)
      onStart()
    }
    signal.addEventListener('abort', () => end(true), { once: true })
    audio.src = url
    audio.playbackRate = rate
    audio.play().catch(() => end(false))
  })
}

async function phoneSays(clips: Clip[], anyway: boolean, onStart: () => void, stopped: () => boolean): Promise<Problem | null> {
  const synth: SpeechSynthesis | undefined = window.speechSynthesis
  if (!synth) return 'unsupported'
  if (readStored(SPEECH_CRASHED_KEY) === '1') return 'crashed'
  const voices = await loadedVoices(synth)
  const voice = bengaliVoice(voices)
  // An empty list says nothing about the phone's voices, so then the engine gets its try.
  if (!voice && voices.length > 0 && !anyway) return 'voice'
  const rate = rateOf(readStored(SPEECH_RATE_KEY))
  for (const chunk of clips.flatMap((c) => speechChunks(c.said))) {
    if (stopped()) return null
    if (!(await speak(synth, chunk, { voice, rate, onStart }))) return voice ? 'failed' : 'voice'
  }
  return null
}

export type Reading = { done: Promise<Outcome>; stop: () => void }

/**
 * Reads `text` aloud. Call it from a tap when it can be: a page may not make sound before its first one.
 * `anyway` tries a phone without a Bengali voice; `onStart` is called when something is first heard.
 */
export function read(text: string | Speech, { anyway = false, onStart = () => {} }: { anyway?: boolean; onStart?: () => void } = {}): Reading {
  const audio = player()
  const halt = new AbortController()
  const { signal } = halt
  // Once: a button that goes away stops its reading again, and must not stop the one that followed.
  const stop = () => {
    if (signal.aborted) return
    halt.abort()
    audio.pause()
    quiet(window.speechSynthesis)
  }
  const endTurn = takeTurn(stop)

  let started = false
  const heard = () => {
    if (!started) onStart()
    started = true
  }
  const loading = new Map<Segment, Promise<string | null>>()
  const prepare = (s: Segment) => {
    if (!loading.has(s)) loading.set(s, load(s, signal))
    return loading.get(s)!
  }
  const rate = readStored(SPEECH_RATE_KEY) === 'slow' ? SLOW : 1

  const done = readAll(segmentsOf(clipsOf(text), (id) => RECORDED.has(id)), {
    prepare,
    play: async (s) => {
      const url = await prepare(s)
      return url !== null && !signal.aborted && playUrl(audio, url, rate, heard, signal)
    },
    phone: (clips) => phoneSays(clips, anyway, heard, () => signal.aborted),
    stopped: () => signal.aborted,
  }).finally(() => {
    halt.abort()
    endTurn()
    // Fetched ahead, and not played after a stop.
    for (const clip of loading.values()) void clip.then((url) => url && URL.revokeObjectURL(url))
  })
  return { done, stop }
}
