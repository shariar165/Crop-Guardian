// When a farmer has finished speaking, from how loud the microphone is. A field is not quiet: the level to
// beat is measured from the first moments, and follows the background slowly.

// Quieter than this is silence on any phone; louder than MAX_FLOOR isn't background.
const MIN_FLOOR = 0.004
const MAX_FLOOR = 0.05
const LOUDER_THAN_FLOOR = 2.5
const SPEECH_MS = 150
const PAUSE_MS = 1300
const NOTHING_MS = 7000
const LONGEST_MS = 20_000

export type Heard = 'listening' | 'spoken' | 'nothing'

/** Give it each block of sound; it answers 'spoken' when the farmer has stopped, 'nothing' if they never began. */
export function endpointer(): (rms: number, ms: number) => Heard {
  let floor = MAX_FLOOR
  let loud = 0
  let quiet = 0
  let total = 0
  let spoke = false
  return (rms, ms) => {
    total += ms
    const speech = rms > Math.max(MIN_FLOOR, floor) * LOUDER_THAN_FLOOR
    // Down at once to the quietest heard, up only slowly, so speech itself doesn't raise it.
    floor = Math.min(MAX_FLOOR, rms < floor ? rms : floor * (1 + ms / 20_000))
    loud = speech ? loud + ms : 0
    quiet = speech ? 0 : quiet + ms
    spoke ||= loud >= SPEECH_MS
    if (spoke && (quiet >= PAUSE_MS || total >= LONGEST_MS)) return 'spoken'
    return !spoke && total >= NOTHING_MS ? 'nothing' : 'listening'
  }
}

export function rmsOf(block: Float32Array): number {
  let sum = 0
  for (const s of block) sum += s * s
  return Math.sqrt(sum / Math.max(1, block.length))
}
