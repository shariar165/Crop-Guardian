// How often something was asked for today: the assistant's questions, new voice clips and recordings to
// write down, per device, network or in all, and sign-in codes per number. In the "ask_rate" table (scripts/migrate-cases.ts), under a hash: who it was is
// never stored, and dropOldCounts clears each day's counts soon after.
// No `server-only`: src/lib/auth/auth.ts uses it, and the Better Auth CLI loads that outside Next.
import { createHash } from 'node:crypto'
import type { Pool } from '@neondatabase/serverless'
import { addDays, todayIn } from '@/lib/dates'

type Counted = 'question-device' | 'question-ip' | 'code' | 'voice-ip' | 'voice-all' | 'listen-device' | 'listen-ip' | 'listen-all'

// Counts this one and returns today's total.
export async function countToday(pool: Pick<Pool, 'query'>, what: Counted, who: string, today = todayIn()): Promise<number> {
  const key = createHash('sha256')
    .update(`${process.env.BETTER_AUTH_SECRET ?? ''}:${what}:${who}`)
    .digest('hex')
    .slice(0, 32)
  const { rows } = await pool.query(
    `INSERT INTO ask_rate ("key", "day", "count") VALUES ($1, $2, 1)
     ON CONFLICT ("key", "day") DO UPDATE SET "count" = ask_rate."count" + 1
     RETURNING "count"`,
    [key, today],
  )
  return Number(rows[0].count)
}

export async function dropOldCounts(pool: Pick<Pool, 'query'>, today = todayIn()): Promise<void> {
  await pool.query(`DELETE FROM ask_rate WHERE "day" < $1`, [addDays(today, -1)])
}
