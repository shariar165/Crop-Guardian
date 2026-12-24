// Postgres (Neon), shared by the server code that isn't Better Auth's. Created on first use, so pages
// that don't touch the database still build and run without DATABASE_URL.
import 'server-only'
import type { Pool } from '@neondatabase/serverless'
import { newPool } from '@/lib/pool'

let pool: Pool | undefined

export function db(): Pool {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set')
  pool ??= newPool()
  return pool
}
