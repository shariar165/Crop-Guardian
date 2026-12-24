import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { test } from 'node:test'
import { neonConfig } from '@neondatabase/serverless'
import { newPool } from '@/lib/pool'

// An 'error' event that nobody listens to ends the Node process, and with it every request it was serving.
test('a lost database connection never ends the server, idle or in use', (t) => {
  t.mock.method(console, 'warn', () => {})
  const pool = newPool()
  assert.doesNotThrow(() => pool.emit('error', new Error('terminating connection')))

  const client = new EventEmitter()
  pool.emit('connect', client)
  assert.doesNotThrow(() => client.emit('error', new Error('terminating connection')))
})

// Opens like Neon's, then never answers.
class SilentSocket extends EventTarget {
  binaryType = 'arraybuffer'
  readyState = 1
  constructor() {
    super()
    setImmediate(() => this.dispatchEvent(new Event('open')))
  }
  send() {}
  close() {
    this.dispatchEvent(new Event('close'))
  }
}

test('a connection that went silent is not handed to the next request', async (t) => {
  neonConfig.webSocketConstructor = SilentSocket
  t.mock.timers.enable({ apis: ['setTimeout'] })
  process.env.DATABASE_URL = 'postgres://user:password@localhost/db'
  const pool = newPool()

  const first = await pool.connect()
  const query = first.query('SELECT 1')
  t.mock.timers.tick(10_000)
  await assert.rejects(query, /timeout/)
  // As Better Auth does it: without saying that anything went wrong.
  first.release()

  assert.notEqual(await pool.connect(), first)
})
