// Who is asking, for the daily limits only (dailyCount.ts): never stored as they are, and gone in a day.
import 'server-only'
import { cookies, headers } from 'next/headers'

// The visitor's address, as Vercel reports it.
export const clientIp = async (): Promise<string> => (await headers()).get('x-forwarded-for')?.split(',')[0].trim() || 'unknown'

// Tells phones that share an address apart: a random id, new every day.
const DEVICE_COOKIE = 'cg-device'
const DAY_S = 24 * 60 * 60

export async function deviceId(): Promise<string> {
  const jar = await cookies()
  const known = jar.get(DEVICE_COOKIE)?.value
  if (known && /^[0-9a-f-]{36}$/.test(known)) return known
  const id = crypto.randomUUID()
  jar.set(DEVICE_COOKIE, id, { path: '/api', maxAge: DAY_S, httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' })
  return id
}
