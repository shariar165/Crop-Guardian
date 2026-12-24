import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { test } from 'node:test'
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
