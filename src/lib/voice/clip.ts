// A reading is said in pieces, one per sentence, and each piece is one clip of audio: a recording in
// public/audio/, a clip from /api/voice, or a sentence for the phone's own voice. A clip is known by the
// words it says, so a recording can never play for a text that has changed since.
import { spoken } from './spoken'

// Skipped unless a good voice can say it: the farmer's place, which is different for each of them.
export type Optional = { ifHeard: string }
export type Speech = readonly (string | Optional)[]
export type Clip = { said: string; id: string; optional: boolean }

const WORD = /[\p{L}\p{N}]/u

const sentences = (text: string): string[] =>
  text
    // The «?» button on Home is a name, not the end of a question.
    .replace(/«\?»/g, 'প্রশ্ন চিহ্ন')
    .split(/(?<=[।?!\n])\s*/)
    .filter((s) => WORD.test(s))
    .map(spoken)
    // Without its stop, a voice ends a sentence as if more were coming. After a comma, more is.
    .map((s) => s.replace(/:$/, ','))
    .map((s) => (/[।?!,]$/.test(s) ? s : `${s}।`))

/** What is said for `text`, clip by clip. A list's items are never joined into one clip. */
export function clipsOf(text: string | Speech): Clip[] {
  return (typeof text === 'string' ? [text] : text).flatMap((part) =>
    sentences(typeof part === 'string' ? part : part.ifHeard).map((said) => ({ said, id: clipId(said), optional: typeof part !== 'string' })),
  )
}

/** A clip's file name: 41 bits of a hash (cyrb53) of its words, in base 36. */
export function clipId(said: string): string {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (const ch of said) {
    const c = ch.codePointAt(0)!
    h1 = Math.imul(h1 ^ c, 2654435761)
    h2 = Math.imul(h2 ^ c, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36).padStart(11, '0').slice(-8)
}
