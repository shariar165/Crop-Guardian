// Creates the app's own tables: cases farmers send to the agriculture officer, SMS risk alerts, area
// reports, the assistant's knowledge base and question counts, and the voice's clips. Safe to run again.
// Run after `npm run auth:migrate` (it references Better Auth's "user" table):
//   npm run db:migrate   (DATABASE_URL from .env.local)
import { existsSync } from 'node:fs'
import { Pool } from '@neondatabase/serverless'

const SQL = `
CREATE TABLE IF NOT EXISTS "case" (
  "id"          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "userId"      text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "unionId"     text,
  "sentAt"      timestamptz NOT NULL,
  "createdAt"   timestamptz NOT NULL DEFAULT now(),
  "decision"    text NOT NULL CHECK ("decision" IN ('confident', 'uncertain', 'unknown')),
  "candidates"  jsonb NOT NULL,
  "finalId"     text,
  "answers"     jsonb NOT NULL,
  "photoTop"    bytea,
  "photoUnder"  bytea,
  -- Set by an agriculture officer on /officer. Only 'late_blight' counts on the map.
  "verdict"     text CHECK ("verdict" IN ('late_blight', 'not_late_blight')),
  "verifiedBy"  text REFERENCES "user" ("id") ON DELETE SET NULL,
  "verifiedAt"  timestamptz
);
CREATE INDEX IF NOT EXISTS "case_sentAt_idx" ON "case" ("sentAt" DESC);
CREATE INDEX IF NOT EXISTS "case_verdict_idx" ON "case" ("verdict", "sentAt");
CREATE INDEX IF NOT EXISTS "case_unionId_idx" ON "case" ("unionId");
-- Which crop's model looked at the photos. Cases from before paddy were all potato. The crop is
-- checked in the app (isCropId in parseCaseUpload), as for "report", since the list keeps growing:
-- the CHECK it once had (potato, paddy) is dropped, so a brinjal case can be saved.
ALTER TABLE "case" ADD COLUMN IF NOT EXISTS "crop" text NOT NULL DEFAULT 'potato';
ALTER TABLE "case" DROP CONSTRAINT IF EXISTS "case_crop_check";
-- Union ids were bare Shibganj (Bogura) names before more districts were added.
UPDATE "case" SET "unionId" = 'bogura-shibganj.' || "unionId" WHERE "unionId" IS NOT NULL AND position('.' in "unionId") = 0;

-- Farmers who asked for SMS risk alerts (on /account). The fields are a copy of the phone's
-- (season and planting date), so only crops in the field are alerted.
CREATE TABLE IF NOT EXISTS "alert" (
  "userId"    text PRIMARY KEY REFERENCES "user" ("id") ON DELETE CASCADE,
  "enabled"   boolean NOT NULL DEFAULT true,
  "unionId"   text NOT NULL,
  "fields"    jsonb NOT NULL DEFAULT '[]',
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);
-- The latest danger day each farmer was warned about per crop, so a run of danger days sends one SMS.
CREATE TABLE IF NOT EXISTS "alert_state" (
  "userId"     text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "crop"       text NOT NULL,
  "lastDanger" date NOT NULL,
  "lastSentAt" timestamptz,
  PRIMARY KEY ("userId", "crop")
);

-- Area reports («এলাকার খবর», src/lib/reports.ts): a farmer's own photo result, added with one tap.
-- Only the date, union, crop and class: never the photo or anything finer than the union. The
-- upazila is the union's, kept for counting. "source" is 'photo' (the model was sure) or 'answer'
-- (the farmer's answers narrowed it down). Crops and classes are checked in the app, which grows them.
CREATE TABLE IF NOT EXISTS "report" (
  "id"        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "userId"    text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "crop"      text NOT NULL,
  "classId"   text NOT NULL,
  "unionId"   text NOT NULL,
  "upazilaId" text NOT NULL,
  "date"      date NOT NULL,
  "source"    text NOT NULL CHECK ("source" IN ('photo', 'answer')),
  "createdAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "report_upazila_date_idx" ON "report" ("upazilaId", "date");
CREATE INDEX IF NOT EXISTS "report_user_idx" ON "report" ("userId", "crop", "classId", "date");
-- The area SMS each farmer was last sent, per upazila, crop and class: one per 14 days.
CREATE TABLE IF NOT EXISTS "report_sms" (
  "userId"    text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "upazilaId" text NOT NULL,
  "crop"      text NOT NULL,
  "classId"   text NOT NULL,
  "sentOn"    date NOT NULL,
  PRIMARY KEY ("userId", "upazilaId", "crop", "classId")
);

-- The assistant's knowledge base (src/lib/assistant/kb.ts), filled by scripts/build-kb.ts.
-- "embedding" is searched by meaning (cosine), "tsv" by stemmed Bengali words (src/lib/assistant/tokens.ts).
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE IF NOT EXISTS kb_chunk (
  "id"        text PRIMARY KEY,
  "title"     text NOT NULL,
  "source"    text NOT NULL,
  "href"      text NOT NULL,
  "context"   text NOT NULL,
  "text"      text NOT NULL,
  "embedding" vector(768),
  "tsv"       tsvector NOT NULL,
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS kb_chunk_embedding_idx ON kb_chunk USING hnsw ("embedding" vector_cosine_ops);
CREATE INDEX IF NOT EXISTS kb_chunk_tsv_idx ON kb_chunk USING gin ("tsv");
-- Questions asked per hashed IP address and day, for the assistant's daily limit.
CREATE TABLE IF NOT EXISTS ask_rate (
  "key"   text NOT NULL,
  "day"   date NOT NULL,
  "count" integer NOT NULL,
  PRIMARY KEY ("key", "day")
);
-- Answers already written, by a hash of the question, the crop and the advice and prompt versions.
CREATE TABLE IF NOT EXISTS ask_cache (
  "key"       text PRIMARY KEY,
  "answer"    jsonb NOT NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now()
);

-- Lines the voice has said that have no recording (src/lib/voice/server.ts), as MP3, by a hash of their
-- words and the voice. The oldest go first.
CREATE TABLE IF NOT EXISTS voice_clip (
  "key"       text PRIMARY KEY,
  "audio"     bytea NOT NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS voice_clip_created_idx ON voice_clip ("createdAt");
`

async function main() {
  if (!process.env.DATABASE_URL && existsSync('.env.local')) process.loadEnvFile('.env.local')
  const pool = new Pool({ connectionString: process.env.DATABASE_URL })
  try {
    await pool.query(SQL)
    console.log('The "case", "alert", "alert_state", "report", "report_sms", "kb_chunk", "ask_rate", "ask_cache" and "voice_clip" tables are ready.')
  } finally {
    await pool.end()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
