// The assistant on the server: the app's database, the farmer's place from their cookie, and the
// daily question limits.
import 'server-only'
import { headers } from 'next/headers'
import { countToday } from '@/lib/dailyCount'
import { todayIn } from '@/lib/dates'
import { db } from '@/lib/db'
import { getPlace } from '@/lib/place'
import { riskAt } from '@/lib/riskAt'
import type { CropId } from '@/lib/crops'
import { ask, type AskResult } from './answer'
import type { AnswerCache } from './cache'

// Enough for a farmer's real questions in a day, and for a room of people on one Wi-Fi or everyone
// behind one mobile operator's address; a script that hides its device still can't run up the model bill.
const PER_DEVICE = 30
const PER_IP = 100

const answerCache = (): AnswerCache => ({
  get: async (key) => (await db().query('SELECT "answer" FROM ask_cache WHERE "key" = $1', [key])).rows[0]?.answer ?? null,
  set: async (key, value) => {
    await db().query('INSERT INTO ask_cache ("key", "answer") VALUES ($1, $2) ON CONFLICT ("key") DO NOTHING', [key, JSON.stringify(value)])
  },
})

export async function askOnServer(question: string, history: unknown, field: CropId | null): Promise<AskResult> {
  const place = await getPlace()
  const pool = db()
  return ask(
    { question, history, today: todayIn(), field },
    { query: (sql, params) => pool.query(sql, params), risk: (crop) => riskAt(place, crop), cache: answerCache() },
  )
}

// Counts a question for the device (a random id in a cookie, when it has one) and for its address.
export async function underDailyLimit(ip: string, device: string | null): Promise<boolean> {
  const [byIp, byDevice] = await Promise.all([countToday(db(), 'question-ip', ip), device === null ? 0 : countToday(db(), 'question-device', device)])
  return byIp <= PER_IP && byDevice <= PER_DEVICE
}

// The visitor's address, as Vercel reports it.
export const clientIp = async (): Promise<string> => (await headers()).get('x-forwarded-for')?.split(',')[0].trim() || 'unknown'
