// One reading, clip by clip: which voice says what, in what order, and what happens when one can't.
// No sound here, so it can be tested; player.ts makes it heard.
import type { Clip } from './clip'

// What one sound file holds: a recording of one clip, or neighbouring clips the server says in one go.
export type Segment = { clips: Clip[]; recorded: boolean }

// Why a reading stopped short, from the phone's own voice, the last resort: no Bengali voice, an engine
// that gives up, one that took the tab down last time, or a browser without speech.
export type Problem = 'voice' | 'failed' | 'crashed' | 'unsupported'
export type Outcome = 'done' | 'stopped' | Problem

// The server makes a clip in a few seconds and has a daily limit of them, so an answer is asked for in few
// clips: a short one first, to be heard soon, and the rest while it plays.
const FIRST_MAX = 120
const NEXT_MAX = 400

export function segmentsOf(clips: Clip[], isRecorded: (id: string) => boolean): Segment[] {
  const out: Segment[] = []
  let made = 0
  for (const clip of clips) {
    const last = out.at(-1)
    const recorded = isRecorded(clip.id)
    const joins =
      last && !recorded && !last.recorded && !clip.optional && !last.clips[0].optional &&
      textOf(last).length + clip.said.length < (made === 1 ? FIRST_MAX : NEXT_MAX)
    if (joins) last.clips.push(clip)
    else {
      out.push({ clips: [clip], recorded })
      // The place comes alone, and isn't the start of what is waited for.
      if (!recorded && !clip.optional) made++
    }
  }
  return out
}

export const textOf = (s: Segment): string => s.clips.map((c) => c.said).join(' ')

export type Voices = {
  // Fetches a segment's sound ahead of time.
  prepare: (s: Segment) => void
  // Plays it to the end. False: there is no such sound, or it couldn't be played.
  play: (s: Segment) => Promise<boolean>
  // The phone's own voice, and why it couldn't say them.
  phone: (clips: Clip[]) => Promise<Problem | null>
  stopped: () => boolean
}

// Recordings are short, so a few are fetched ahead; of the server's clips only the next one, since a farmer
// may stop listening.
const AHEAD = 3

export async function readAll(segments: Segment[], voices: Voices): Promise<Outcome> {
  if (segments[0]) voices.prepare(segments[0])
  for (const [i, segment] of segments.entries()) {
    const playing = voices.play(segment)
    for (const next of segments.slice(i + 1, i + 1 + AHEAD)) {
      voices.prepare(next)
      if (!next.recorded) break
    }
    const played = await playing
    if (voices.stopped()) return 'stopped'
    if (played || segment.clips[0].optional) continue
    const problem = await voices.phone(segment.clips)
    if (voices.stopped()) return 'stopped'
    if (problem) return problem
  }
  return 'done'
}
