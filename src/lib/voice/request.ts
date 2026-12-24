// What /api/voice and /api/listen accept: anyone can call them, and each new clip or recording costs a
// model call.
import { decodeWav } from './wav'

export const SAY_MAX = 500

// The letters, digits and marks that a spoken line has (see spoken.ts). Anything else is left out: the
// voice would read "<sigh>" as a sound to make.
const UNSAYABLE = /[^\u0980-\u09FF\u200C\u200D।॥a-zA-Z0-9 .,;:!?'&%-]+/g

/** The text to say, or null for one the app would never ask for. */
export function sayable(text: string | null): string | null {
  if (!text || text.length > SAY_MAX) return null
  const clean = text.normalize('NFC').replace(UNSAYABLE, ' ').replace(/ +/g, ' ').trim()
  return /[\u0985-\u09B9]/.test(clean) ? clean : null
}

// The phone stops after 20 seconds (endpoint.ts), at 16,000 samples a second.
const LONGEST_S = 25
const SHORTEST_S = 0.2
export const RECORDING_MAX_BYTES = LONGEST_S * 16_000 * 2 + 1000

/** Whether these bytes are a recording of someone speaking briefly, and not some other file. */
export function isRecording(bytes: Uint8Array): boolean {
  if (bytes.length > RECORDING_MAX_BYTES) return false
  const pcm = decodeWav(bytes)
  if (!pcm || pcm.rate < 8000) return false
  const seconds = pcm.samples.length / pcm.rate
  return seconds >= SHORTEST_S && seconds <= LONGEST_S
}

const HEARD_MAX = 300
/** What a model wrote down, as one line, or '' when it holds no words. */
export function heardText(text: string): string {
  const line = text.normalize('NFC').replace(/\s+/g, ' ').trim()
  return /\p{L}/u.test(line) ? line.slice(0, HEARD_MAX) : ''
}
