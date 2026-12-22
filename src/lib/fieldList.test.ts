import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { SeasonSpec } from '@/lib/crops'
import { ledgerFields, validFields, validFieldsIn } from '@/lib/fieldList'

// A made-up registry with a tree crop, since the real one has none yet (mango comes later).
const window = { start: { month: 1, day: 1 }, end: { month: 12, day: 31 } }
const SEASONS_WITH_TREES: Record<'potato' | 'orchard', SeasonSpec> = {
  potato: { crop: 'potato', nameBn: 'আলু', startDays: 15, endDays: 100, fallback: window },
  orchard: { crop: 'potato', nameBn: 'বাগান', startDays: 0, endDays: 0, fallback: window, perennial: true },
}
const isSeason = (v: unknown): v is 'potato' | 'orchard' => v === 'potato' || v === 'orchard'

describe('validFieldsIn', () => {
  it('keeps a perennial field with no date', () => {
    assert.deepEqual(validFieldsIn([{ season: 'orchard', planted: null }], SEASONS_WITH_TREES, isSeason), [{ season: 'orchard', planted: null }])
    assert.deepEqual(validFieldsIn([{ season: 'orchard' }], SEASONS_WITH_TREES, isSeason), [{ season: 'orchard', planted: null }])
  })

  it('drops a non-perennial field with no date', () => {
    assert.deepEqual(validFieldsIn([{ season: 'potato', planted: null }], SEASONS_WITH_TREES, isSeason), [])
    assert.deepEqual(validFieldsIn([{ season: 'potato' }], SEASONS_WITH_TREES, isSeason), [])
  })

  it('keeps one field per season, in the registry order', () => {
    const list = [
      { season: 'orchard', planted: null },
      { season: 'potato', planted: '2025-11-01' },
      { season: 'potato', planted: '2025-11-20' },
    ]
    assert.deepEqual(validFieldsIn(list, SEASONS_WITH_TREES, isSeason), [
      { season: 'potato', planted: '2025-11-01' },
      { season: 'orchard', planted: null },
    ])
  })
})

describe('validFields on the real registry', () => {
  it('reads what phones already store, and needs a date for every season but the tree', () => {
    assert.deepEqual(validFields([{ season: 'boro', planted: '2026-01-10' }, { season: 'potato', planted: '2025-11-01' }]), [
      { season: 'potato', planted: '2025-11-01' },
      { season: 'boro', planted: '2026-01-10' },
    ])
    assert.deepEqual(validFields([{ season: 'aman', planted: null }, { season: 'potol', planted: null }]), [])
    // Mango is a tree: its field has no date.
    assert.deepEqual(validFields([{ season: 'mango', planted: '2026-01-10' }, { season: 'mango', planted: null }]), [{ season: 'mango', planted: null }])
  })
})

describe('ledgerFields', () => {
  it('keeps the fields of crops with a weather rule that have a date', () => {
    const fields = validFields([{ season: 'potato', planted: '2025-11-01' }, { season: 'aman', planted: '2026-08-01' }])
    assert.deepEqual(ledgerFields(fields), fields)
    assert.deepEqual(ledgerFields([{ season: 'potato', planted: null }]), [])
  })
})
