// Area reports in Postgres (see src/lib/reports.ts for the rules): the "report" table, and
// "report_sms", the area SMS each farmer was last sent. Tables from scripts/migrate-cases.ts.
import 'server-only'
import { unstable_rethrow } from 'next/navigation'
import { unionById, upazilaOf } from '@/lib/areas'
import { db } from '@/lib/db'
import { addDays, todayIn } from '@/lib/dates'
import { type AreaCounts, countsByArea, isRepeat, type Report, REPORT_WINDOW_DAYS, type ReportRow, smsKey } from '@/lib/reports'

// Saves a report unless the phone already counted for this crop and class in the window. A lock per
// phone, crop and class keeps two taps at once from both saving.
export async function insertReport(userId: string, r: Report): Promise<'counted' | 'repeat'> {
  const upazilaId = upazilaOf(unionById(r.unionId)!).id
  const client = await db().connect()
  let failed = false
  try {
    await client.query('BEGIN')
    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`report|${userId}|${r.crop}|${r.classId}`])
    const { rows } = await client.query(
      `SELECT to_char("date", 'YYYY-MM-DD') AS date FROM "report"
        WHERE "userId" = $1 AND "crop" = $2 AND "classId" = $3 AND abs("date" - $4::date) < $5`,
      [userId, r.crop, r.classId, r.date, REPORT_WINDOW_DAYS],
    )
    if (isRepeat(rows.map((x) => x.date as string), r.date)) {
      await client.query('COMMIT')
      return 'repeat'
    }
    await client.query(
      `INSERT INTO "report" ("userId", "crop", "classId", "unionId", "upazilaId", "date", "source")
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [userId, r.crop, r.classId, r.unionId, upazilaId, r.date, r.source],
    )
    await client.query('COMMIT')
    return 'counted'
  } catch (err) {
    failed = true
    throw err
  } finally {
    // After a failure the connection is closed, which also rolls back. It may be the part that failed, and
    // the next request must not be handed it.
    client.release(failed)
  }
}

// The reports still in the window, in one upazila or everywhere.
export async function recentReports(today: string, upazilaId?: string): Promise<ReportRow[]> {
  const { rows } = await db().query(
    `SELECT "userId", "crop", "classId", "unionId", to_char("date", 'YYYY-MM-DD') AS date FROM "report"
      WHERE "date" > $1::date AND "date" <= $2::date AND ($3::text IS NULL OR "upazilaId" = $3)`,
    [addDays(today, -REPORT_WINDOW_DAYS), today, upazilaId ?? null],
  )
  return rows as ReportRow[]
}

// An upazila's counts for Home and the map, or null without the database: the screens then show none.
export async function upazilaCounts(upazilaId: string, today = todayIn()): Promise<AreaCounts | null> {
  try {
    return countsByArea(await recentReports(today, upazilaId), today)
  } catch (err) {
    // Next's own signals (e.g. that the page is dynamic) must pass through.
    unstable_rethrow(err)
    console.error('Area reports unavailable:', err)
    return null
  }
}

// The area SMS sent to each farmer: user id → smsKey → date sent.
export async function sentReportSms(): Promise<Map<string, Record<string, string>>> {
  const { rows } = await db().query(
    `SELECT "userId", "upazilaId", "crop", "classId", to_char("sentOn", 'YYYY-MM-DD') AS "sentOn" FROM "report_sms"`,
  )
  const byUser = new Map<string, Record<string, string>>()
  for (const r of rows) {
    const sent = byUser.get(r.userId) ?? {}
    sent[smsKey(r.upazilaId, r.crop, r.classId)] = r.sentOn
    byUser.set(r.userId, sent)
  }
  return byUser
}

type SmsSlot = { userId: string; upazilaId: string; crop: string; classId: string }

// Records today's SMS, only if no other run changed it since `previous` was read, so two runs can't
// both send. True when this run may send.
export async function claimReportSms(s: SmsSlot, previous: string | null, today: string): Promise<boolean> {
  const { rows } = await db().query(
    `INSERT INTO "report_sms" ("userId", "upazilaId", "crop", "classId", "sentOn") VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT ("userId", "upazilaId", "crop", "classId") DO UPDATE SET "sentOn" = EXCLUDED."sentOn"
       WHERE "report_sms"."sentOn" = $6::date
     RETURNING 1`,
    [s.userId, s.upazilaId, s.crop, s.classId, today, previous],
  )
  return rows.length > 0
}

// Undoes a claim whose SMS could not be sent, so tomorrow's run tries again.
export async function releaseReportSms(s: SmsSlot, previous: string | null): Promise<void> {
  const key = [s.userId, s.upazilaId, s.crop, s.classId]
  if (previous === null) {
    await db().query(`DELETE FROM "report_sms" WHERE "userId" = $1 AND "upazilaId" = $2 AND "crop" = $3 AND "classId" = $4`, key)
  } else {
    await db().query(
      `UPDATE "report_sms" SET "sentOn" = $5 WHERE "userId" = $1 AND "upazilaId" = $2 AND "crop" = $3 AND "classId" = $4`,
      [...key, previous],
    )
  }
}
