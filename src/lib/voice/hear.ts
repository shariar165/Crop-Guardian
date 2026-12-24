// Listens to the farmer once and gives back their words. The browser's own recogniser does it where there is
// one (Chrome's is Google's: free, and it knows Bangladeshi Bengali). Elsewhere, and after it failed, the
// phone records and /api/listen writes it down. Client-only; both need the network.
import { endpointer, rmsOf } from './endpoint'
import { allowSound } from './player'
import { takeTurn } from './turn'
import { downsample, encodeWav } from './wav'

export type HearProblem = 'denied' | 'silent' | 'offline' | 'failed'
export type HeardText = { text: string } | { problem: HearProblem } | 'stopped'
// `finish` ends the farmer's turn and still gives what was heard; `cancel` throws it away.
export type Hearing = { result: Promise<HeardText>; finish: () => void; cancel: () => void }
// `onOpen`: the microphone is open, so speak now. `onClosed`: it has heard enough, and the words are coming.
export type Listener = { onOpen?: () => void; onWords?: (soFar: string) => void; onClosed?: () => void }

// The parts of the Web Speech API used here: TypeScript has its events but not the recogniser itself, and
// Chrome still ships it as webkitSpeechRecognition.
type Recognition = {
  lang: string
  interimResults: boolean
  continuous: boolean
  onaudiostart: (() => void) | null
  onaudioend: (() => void) | null
  onresult: ((e: SpeechRecognitionEvent) => void) | null
  onerror: ((e: SpeechRecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type RecognitionClass = new () => Recognition

function recognitionClass(): RecognitionClass | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

const canRecord = () => Boolean(navigator.mediaDevices?.getUserMedia) && typeof AudioContext !== 'undefined'

export const canHear = (): boolean => recognitionClass() !== null || canRecord()

// A browser can have a recogniser that never works: no service behind it, or none for Bengali.
let recogniserFails = false

/** What the results so far say. Chrome on Android repeats the words of one result in the next. */
export function joinResults(transcripts: string[]): string {
  let text = ''
  for (const t of transcripts) text = t.trim().startsWith(text) ? t.trim() : `${text} ${t.trim()}`
  return text.trim()
}

/** Call it from a tap the first time: the browser then asks for the microphone. */
export function hear(listener: Listener = {}): Hearing {
  allowSound()
  const Recogniser = recogniserFails ? null : recognitionClass()
  let now = Recogniser ? recognise(new Recogniser(), listener) : record(listener)
  const result = now.result.then((heard) => {
    // A recogniser that doesn't work says so at once, and the recorder takes over in the same turn.
    if (!Recogniser || !recogniserFails || heard === 'stopped' || 'text' in heard) return heard
    now = record(listener)
    return now.result
  })
  const cancel = () => now.cancel()
  result.finally(takeTurn(cancel))
  return { result, finish: () => now.finish(), cancel }
}

function recognise(r: Recognition, { onOpen, onWords, onClosed }: Listener): Hearing {
  let text = ''
  let cancelled = false
  let problem: HearProblem | null = null
  const result = new Promise<HeardText>((resolve) => {
    r.lang = 'bn-BD'
    r.interimResults = true
    r.continuous = false
    r.onaudiostart = () => onOpen?.()
    r.onaudioend = () => onClosed?.()
    r.onresult = (e) => {
      text = joinResults(Array.from(e.results, (one) => one[0].transcript))
      onWords?.(text)
    }
    r.onerror = (e) => {
      if (e.error === 'aborted') return
      problem = e.error === 'not-allowed' ? 'denied' : e.error === 'no-speech' ? 'silent' : !navigator.onLine ? 'offline' : 'failed'
      if (problem === 'failed' && canRecord()) recogniserFails = true
    }
    r.onend = () => resolve(cancelled ? 'stopped' : text ? { text } : { problem: problem ?? 'silent' })
    // After hear() has stopped the voice, which this would otherwise hear.
    queueMicrotask(() => {
      if (cancelled) return resolve('stopped')
      try {
        r.start()
      } catch {
        resolve({ problem: 'failed' })
      }
    })
  })
  return {
    result,
    finish: () => r.stop(),
    cancel: () => {
      cancelled = true
      r.abort()
    },
  }
}

const RATE = 16_000
const BLOCK = 4096
const LISTEN_WAIT_MS = 20_000

// "Speak now", for a farmer who isn't looking at the screen. Chrome's recogniser makes its own sound.
async function beep(context: AudioContext): Promise<void> {
  const tone = context.createOscillator()
  const volume = context.createGain()
  tone.frequency.value = 880
  volume.gain.value = 0.15
  tone.connect(volume).connect(context.destination)
  const ended = new Promise<void>((resolve) => (tone.onended = () => resolve()))
  tone.start()
  tone.stop(context.currentTime + 0.12)
  await ended
}

function record({ onOpen, onClosed }: Listener): Hearing {
  let cancelled = false
  let finish = () => {}
  const run = async (): Promise<HeardText> => {
    if (!navigator.onLine) return { problem: 'offline' }
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
    } catch (err) {
      return { problem: err instanceof DOMException && err.name === 'NotAllowedError' ? 'denied' : 'failed' }
    }
    const context = new AudioContext()
    const blocks: Float32Array[] = []
    let spoke = false
    try {
      await context.resume()
      await beep(context)
      // Deprecated, but in every browser without a file of its own to load, as its successor needs.
      const node = context.createScriptProcessor(BLOCK, 1, 1)
      const listen = endpointer()
      await new Promise<void>((resolve) => {
        finish = () => {
          spoke = true
          resolve()
        }
        if (cancelled) return resolve()
        node.onaudioprocess = (e) => {
          const block = new Float32Array(e.inputBuffer.getChannelData(0))
          blocks.push(block)
          const state = listen(rmsOf(block), (block.length / context.sampleRate) * 1000)
          if (state === 'listening') return
          spoke = state === 'spoken'
          resolve()
        }
        context.createMediaStreamSource(stream).connect(node)
        // Some browsers only run a node that leads somewhere. It passes on silence.
        node.connect(context.destination)
        onOpen?.()
      })
      node.onaudioprocess = null
      node.disconnect()
    } finally {
      stream.getTracks().forEach((t) => t.stop())
      context.close().catch(() => {})
    }
    if (cancelled) return 'stopped'
    if (!spoke || blocks.length === 0) return { problem: 'silent' }
    onClosed?.()

    const all = new Float32Array(blocks.length * BLOCK)
    blocks.forEach((b, i) => all.set(b, i * BLOCK))
    const give = new AbortController()
    const timer = setTimeout(() => give.abort(), LISTEN_WAIT_MS)
    try {
      const res = await fetch('/api/listen', {
        method: 'POST',
        headers: { 'content-type': 'audio/wav' },
        body: encodeWav(downsample(all, context.sampleRate, RATE), RATE),
        signal: give.signal,
      })
      if (cancelled) return 'stopped'
      if (!res.ok) return { problem: 'failed' }
      const { text } = (await res.json()) as { text?: unknown }
      return typeof text === 'string' && text ? { text } : { problem: 'silent' }
    } catch {
      return cancelled ? 'stopped' : { problem: navigator.onLine ? 'failed' : 'offline' }
    } finally {
      clearTimeout(timer)
    }
  }
  return {
    result: run().catch((err) => {
      console.error('Recording failed', err)
      return { problem: 'failed' }
    }),
    finish: () => finish(),
    cancel: () => {
      cancelled = true
      finish()
    },
  }
}
