import { cookies } from 'next/headers'
import { checkQuestion, UNAVAILABLE } from '@/lib/assistant/guard'
import { askOnServer, clientIp, underDailyLimit } from '@/lib/assistant/server'
import { CROP_IDS } from '@/lib/crops'

const LIMIT_REACHED = 'আজকের প্রশ্নের সীমা শেষ। কাল আবার জিজ্ঞেস করুন, বা উপসহকারী কৃষি কর্মকর্তার সাথে কথা বলুন।'

// Longer than an answer may take (TIME_LIMIT_MS in answer.ts), so a farmer gets words, not a cut connection.
export const maxDuration = 60

// Tells phones that share an address apart, for the daily limit only: a random id, new every day.
const DEVICE_COOKIE = 'cg-device'
const DAY_S = 24 * 60 * 60

async function deviceId(): Promise<string> {
  const jar = await cookies()
  const known = jar.get(DEVICE_COOKIE)?.value
  if (known && /^[0-9a-f-]{36}$/.test(known)) return known
  const id = crypto.randomUUID()
  jar.set(DEVICE_COOKIE, id, { path: '/api/ask', maxAge: DAY_S, httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' })
  return id
}

// A farmer's question to «কৃষি সহায়ক»: { question, history: [{ q, a }], crop }, where crop is the
// field in season on their phone, or the crop they just tapped. No account needed. The
// answer comes back whole (not streamed) so the guards in src/lib/assistant/guard.ts run first.
export async function POST(request: Request) {
  let body: { question?: unknown; history?: unknown; crop?: unknown } | null
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Expected JSON' }, { status: 400 })
  }
  const check = checkQuestion(body?.question)
  if (!check.ok) return Response.json({ error: check.reason === 'long' ? 'Question too long' : 'Question is empty' }, { status: 400 })

  try {
    if (!(await underDailyLimit(await clientIp(), await deviceId()))) {
      return Response.json({ answer: LIMIT_REACHED, sources: [], escalate: true, note: null }, { status: 429 })
    }
    const field = CROP_IDS.find((c) => c === body?.crop) ?? null
    const { meta, ...result } = await askOnServer(check.text, body?.history, field)
    // One line per answer for the logs: which prompt, what it read, what it cost. Never the question.
    console.info('ask', JSON.stringify({ kind: result.kind, sources: result.sources.map((s) => s.id), ...meta }))
    return Response.json(result)
  } catch (err) {
    console.error('Assistant failed:', err)
    return Response.json({ answer: UNAVAILABLE, sources: [], escalate: false, note: null }, { status: 503 })
  }
}
