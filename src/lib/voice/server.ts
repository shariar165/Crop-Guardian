// The voice on the server: says a line that has no recording, keeps it for the next farmer, and writes down
// what a farmer said on a phone whose browser can't. Nobody's recording is kept.
import 'server-only'
import { createHash } from 'node:crypto'
import { sayWithModels, SPEAKER_VERSION, writeDownWithModels } from '@/lib/assistant/models'
import { CROP_IDS, CROPS } from '@/lib/crops'
import { countToday } from '@/lib/dailyCount'
import { db } from '@/lib/db'
import { PHOTO_CROPS, PHOTO_SPECS } from '@/lib/diagnosis/crops'
import { clientIp, deviceId } from '@/lib/visitor'
import { encodeMp3 } from './mp3'
import { heardText } from './request'
import { decodeWav } from './wav'

// Below what the phone waits for (player.ts, hear.ts), so it gets a clip or a "no", not a cut connection.
const TIME_LIMIT_MS = 14_000

// New clips a day. A mobile operator's address stands for many farmers; the total is what a script could
// cost, with a paid key.
const SAID_PER_IP = 100
const SAID_IN_ALL = 400
const HEARD_PER_DEVICE = 80
const HEARD_PER_IP = 300
const HEARD_IN_ALL = 1500

// About 70 KB each.
const KEPT_CLIPS = 2000

// Postgres's code for it.
const NO_TABLE = '42P01'

const keyOf = (text: string) => createHash('sha256').update(`${SPEAKER_VERSION}\n${text}`).digest('hex')

async function keptClip(key: string): Promise<Buffer | null> {
  const { rows } = await db().query(`SELECT encode("audio", 'base64') AS "audio" FROM voice_clip WHERE "key" = $1`, [key])
  return rows[0] ? Buffer.from(rows[0].audio, 'base64') : null
}

async function keepClip(key: string, audio: Buffer): Promise<void> {
  await db().query(`INSERT INTO voice_clip ("key", "audio") VALUES ($1, decode($2, 'base64')) ON CONFLICT ("key") DO NOTHING`, [key, audio.toString('base64')])
}

export async function dropOldClips(): Promise<void> {
  await db().query(`DELETE FROM voice_clip WHERE "createdAt" < (SELECT "createdAt" FROM voice_clip ORDER BY "createdAt" DESC OFFSET $1 LIMIT 1)`, [KEPT_CLIPS])
}

/** The text said in Bengali, as MP3; null when today's limit is reached. */
export async function say(text: string): Promise<Buffer | null> {
  const deadline = Date.now() + TIME_LIMIT_MS
  const key = keyOf(text)
  const kept = await keptClip(key).catch((err: { code?: string }) => {
    // Without the table (npm run db:migrate not run yet) a line is made each time, within the limits. Without
    // the database there are no limits to keep, so no clip: the phone's voice reads it, and sooner.
    if (err.code !== NO_TABLE) throw err
    return null
  })
  if (kept) return kept
  const ip = await clientIp()
  const [byIp, all] = await Promise.all([countToday(db(), 'voice-ip', ip), countToday(db(), 'voice-all', '')])
  if (byIp > SAID_PER_IP || all > SAID_IN_ALL) return null

  const { result, modelUsed } = await sayWithModels(text, deadline)
  const pcm = decodeWav(result)
  if (!pcm) throw new Error(`${modelUsed} sent no 16-bit mono WAV`)
  const audio = await encodeMp3(pcm)
  console.info('voice', JSON.stringify({ model: modelUsed, characters: text.length, seconds: Math.round(pcm.samples.length / pcm.rate), ms: TIME_LIMIT_MS - (deadline - Date.now()) }))
  await keepClip(key, audio).catch((err) => console.warn('Could not keep a voice clip:', err instanceof Error ? err.message : err))
  return audio
}

// Names a farmer may say that a general model would miss, and the plain answers to a question.
const WORDS = [
  ...new Set([
    ...CROP_IDS.map((c) => CROPS[c].nameBn),
    ...PHOTO_CROPS.flatMap((c) => Object.values(PHOTO_SPECS[c].labelsBn)),
    ...['বোরো', 'আমন', 'ধসা', 'স্প্রে', 'ছত্রাকনাশক', 'কৃষি কর্মকর্তা', 'হ্যাঁ', 'না', 'জানি না', 'আছে', 'নাই'],
  ]),
].slice(0, 100)

/** The words in a farmer's recording, '' when there are none; null when today's limit is reached. */
export async function writeDown(recording: Uint8Array): Promise<string | null> {
  const deadline = Date.now() + TIME_LIMIT_MS
  const [ip, device] = [await clientIp(), await deviceId()]
  const [byDevice, byIp, all] = await Promise.all([countToday(db(), 'listen-device', device), countToday(db(), 'listen-ip', ip), countToday(db(), 'listen-all', '')])
  if (byDevice > HEARD_PER_DEVICE || byIp > HEARD_PER_IP || all > HEARD_IN_ALL) return null
  const { result, modelUsed } = await writeDownWithModels(recording, WORDS, deadline)
  const text = heardText(result)
  // Never the words.
  console.info('listen', JSON.stringify({ model: modelUsed, characters: text.length, ms: TIME_LIMIT_MS - (deadline - Date.now()) }))
  return text
}
