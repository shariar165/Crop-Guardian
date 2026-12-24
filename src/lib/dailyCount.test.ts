import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { countToday, dropOldCounts } from '@/lib/dailyCount'

// The table, as far as these two statements need one.
function fakePool() {
  const rows = new Map<string, number>()
  const asked: { sql: string; params: string[] }[] = []
  const query = async (sql: string, params: string[]) => {
    asked.push({ sql, params })
    const key = params.join('|')
    rows.set(key, (rows.get(key) ?? 0) + 1)
    return { rows: [{ count: rows.get(key) }] }
  }
  return { pool: { query } as unknown as Parameters<typeof countToday>[0], asked }
}

describe('countToday', () => {
  it('counts each person, thing and day apart', async () => {
    const { pool } = fakePool()
    assert.equal(await countToday(pool, 'code', '+8801700000001', '2026-12-24'), 1)
    assert.equal(await countToday(pool, 'code', '+8801700000001', '2026-12-24'), 2)
    assert.equal(await countToday(pool, 'code', '+8801700000002', '2026-12-24'), 1)
    assert.equal(await countToday(pool, 'question-ip', '+8801700000001', '2026-12-24'), 1)
    assert.equal(await countToday(pool, 'code', '+8801700000001', '2026-12-25'), 1)
  })

  it('never stores the number or address itself', async () => {
    const { pool, asked } = fakePool()
    await countToday(pool, 'code', '+8801700000001')
    assert.ok(asked[0].params.every((p) => !p.includes('1700000001')))
  })

  it("keeps today's and yesterday's counts when clearing old ones", async () => {
    const { pool, asked } = fakePool()
    await dropOldCounts(pool, '2026-12-24')
    assert.deepEqual(asked[0].params, ['2026-12-23'])
  })
})
