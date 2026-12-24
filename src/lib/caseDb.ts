// Farmers' cases in Postgres: uploaded from the phone, reviewed by an officer, counted on the map.
// Photos are sent to Postgres as base64 and decoded there, so the driver never has to encode bytea.
import 'server-only'
import type { AnswerRecord } from '@/lib/captureStore'
import type { CaseUpload, Verdict } from '@/lib/cases'
import type { CropId } from '@/lib/crops'
import { db } from '@/lib/db'
import type { Decision } from '@/lib/diagnosis/decide'
import { SHOWCASE_NAME, SHOWCASE_USER_ID, showcaseActive } from '@/lib/showcase'

export type PhotoSlot = 'top' | 'under'
const PHOTO_COLUMN: Record<PhotoSlot, string> = { top: '"photoTop"', under: '"photoUnder"' }

// Cases sent without an account in showcase mode belong to one user, kept apart from farmers' cases:
// the demo officer sees and reviews only those, and never a farmer's photos or number; a real officer
// sees only farmers'. As SQL on a case's owner, with the two values it needs.
const OWNED = (owner: string, user: number, showcase: number) => `(${owner} = $${user}) = $${showcase}::boolean`

// The most showcase cases kept: anyone can send one, so they mustn't fill the database.
const SHOWCASE_CASES = 50

// A case's owner must be a stored user. This one has no phone number, so nobody can sign in as it.
async function addShowcaseUser(): Promise<void> {
  await db().query(
    `INSERT INTO "user" ("id", "name", "email", "emailVerified", "role") VALUES ($1, $2, $3, false, 'farmer')
     ON CONFLICT DO NOTHING`,
    [SHOWCASE_USER_ID, SHOWCASE_NAME, `${SHOWCASE_USER_ID}@crop-guardian.invalid`],
  )
}

async function dropOldShowcaseCases(): Promise<void> {
  await db().query(
    `DELETE FROM "case" WHERE "userId" = $1 AND "id" <= (SELECT "id" FROM "case" WHERE "userId" = $1 ORDER BY "id" DESC OFFSET $2 LIMIT 1)`,
    [SHOWCASE_USER_ID, SHOWCASE_CASES],
  )
}

export async function insertCase(userId: string, c: CaseUpload, photos: Partial<Record<PhotoSlot, Buffer>>): Promise<number> {
  const showcase = userId === SHOWCASE_USER_ID
  // A weak signal can lose the answer to a case that was saved, and the phone then sends it again. Twice
  // in the table, it would count twice on the map.
  const { rows: saved } = await db().query(`SELECT "id" FROM "case" WHERE "userId" = $1 AND "sentAt" = $2`, [userId, c.sentAt.toISOString()])
  if (saved.length > 0) return Number(saved[0].id)
  if (showcase) await addShowcaseUser()
  const { rows } = await db().query(
    `INSERT INTO "case" ("userId", "unionId", "sentAt", "decision", "candidates", "finalId", "answers", "photoTop", "photoUnder", "crop")
     VALUES ($1, $2, $3, $4, $5, $6, $7, decode($8, 'base64'), decode($9, 'base64'), $10)
     RETURNING "id"`,
    [
      userId,
      c.unionId,
      c.sentAt.toISOString(),
      c.decision,
      JSON.stringify(c.candidates),
      c.finalId,
      JSON.stringify(c.answers),
      photos.top?.toString('base64') ?? null,
      photos.under?.toString('base64') ?? null,
      c.crop,
    ],
  )
  if (showcase) await dropOldShowcaseCases().catch((err) => console.error('Could not drop old showcase cases', err))
  return Number(rows[0].id)
}

export type OfficerCase = {
  id: number
  crop: CropId
  phone: string | null
  unionId: string | null
  sentAt: Date
  decision: Decision
  candidates: string[]
  finalId: string | null
  answers: AnswerRecord[]
  hasTop: boolean
  hasUnder: boolean
  verdict: Verdict | null
}

// The newest cases first: farmers' for an officer, or the ones sent in showcase mode for its demo officer.
export async function listCases(showcase: boolean, limit = 50): Promise<OfficerCase[]> {
  const { rows } = await db().query(
    `SELECT c."id", c."crop", u."phoneNumber" AS phone, c."unionId", c."sentAt", c."decision", c."candidates", c."finalId",
            c."answers", c."photoTop" IS NOT NULL AS "hasTop", c."photoUnder" IS NOT NULL AS "hasUnder", c."verdict"
       FROM "case" c JOIN "user" u ON u."id" = c."userId"
      WHERE ${OWNED('c."userId"', 2, 3)}
      ORDER BY c."sentAt" DESC
      LIMIT $1`,
    [limit, SHOWCASE_USER_ID, showcase],
  )
  return rows.map((r) => ({ ...r, id: Number(r.id), sentAt: new Date(r.sentAt) }))
}

export async function setVerdict(id: number, verdict: Verdict | null, officerId: string, showcase: boolean): Promise<void> {
  await db().query(
    `UPDATE "case" SET "verdict" = $1, "verifiedBy" = $2, "verifiedAt" = CASE WHEN $1::text IS NULL THEN NULL ELSE now() END
      WHERE "id" = $3 AND ${OWNED('"userId"', 4, 5)}`,
    [verdict, verdict ? officerId : null, id, SHOWCASE_USER_ID, showcase],
  )
}

export async function getPhoto(id: number, slot: PhotoSlot, showcase: boolean): Promise<Buffer | null> {
  const { rows } = await db().query(
    `SELECT encode(${PHOTO_COLUMN[slot]}, 'base64') AS b64 FROM "case" WHERE "id" = $1 AND ${OWNED('"userId"', 2, 3)}`,
    [id, SHOWCASE_USER_ID, showcase],
  )
  const b64: string | null | undefined = rows[0]?.b64
  return b64 ? Buffer.from(b64, 'base64') : null
}

// Officer-confirmed late blight per union, sent in the last `days` days. The demo officer's count too,
// but only while showcase mode is on: they must not stay on the map as real cases.
export async function confirmedCounts(days: number): Promise<Map<string, number>> {
  const { rows } = await db().query(
    `SELECT "unionId", count(*)::int AS n FROM "case"
      WHERE "crop" = 'potato' AND "verdict" = 'late_blight' AND "unionId" IS NOT NULL AND "sentAt" >= now() - make_interval(days => $1)
        AND ($3::boolean OR "userId" <> $2)
      GROUP BY "unionId"`,
    [days, SHOWCASE_USER_ID, showcaseActive()],
  )
  return new Map(rows.map((r) => [r.unionId as string, r.n as number]))
}
