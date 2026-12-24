// How the server opens Postgres (Neon). Its own file, without `server-only`: the Better Auth CLI loads
// src/lib/auth/auth.ts outside Next, and the rest of the app goes through src/lib/db.ts.
import { type Client, Pool } from '@neondatabase/serverless'

// Every screen has something to show without the database, so a farmer isn't kept waiting for one that
// doesn't answer.
const CONNECT_TIMEOUT_MS = 5_000
const QUERY_TIMEOUT_MS = 10_000

export function newPool(): Pool {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
    query_timeout: QUERY_TIMEOUT_MS,
  })
  // Neon drops idle connections when it goes to sleep or restarts. The pool opens new ones, but reports
  // each loss as an 'error' event, and Node treats one that nobody listens to as a crash.
  pool.on('error', (err: Error) => console.warn('An idle database connection was closed:', err.message))
  // The same for a connection held by `connect()`, which the pool stops listening to. Its next query fails,
  // and the caller deals with that.
  pool.on('connect', (client: Client) => client.on('error', () => {}))
  // A connection can also go silent without closing. The query on it runs out of time, but Better Auth hands
  // the connection back as if it were fine, and each request after it would wait behind that query. The field
  // isn't documented, so pool.test.ts runs this with the driver itself.
  pool.on('release', (_err: unknown, client: Client & { activeQuery?: unknown }) => {
    if (client.activeQuery) void client.end()
  })
  return pool
}
