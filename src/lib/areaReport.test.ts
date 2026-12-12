import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parseSaved, reportableOf, reportPayload } from '@/lib/areaReport'
import type { DiagnosisRecord } from '@/lib/captureStore'
import type { CombinedResult } from '@/lib/diagnosis/combine'

// 2026-12-11 20:00 in Dhaka is 14:00 UTC: the date is Dhaka's.
const AT = Date.UTC(2026, 11, 11, 14, 0)

const record = (result: Partial<CombinedResult>, extra: Partial<DiagnosisRecord> = {}): DiagnosisRecord => ({
  createdAt: AT,
  crop: 'paddy',
  result: { decision: 'confident', candidates: ['blast'], ...result } as CombinedResult,
  answers: [],
  ...extra,
})

describe('what a result may add to the area reports', () => {
  it('a disease the model was sure of, from the photo', () => {
    assert.deepEqual(reportableOf(record({})), { crop: 'paddy', classId: 'blast', source: 'photo' })
  })

  it('sends only the diagnosis date, the union, the crop, the class and the source', () => {
    assert.deepEqual(reportPayload(record({}), 'bogura-shibganj.kichak'), {
      date: '2026-12-11',
      unionId: 'bogura-shibganj.kichak',
      crop: 'paddy',
      classId: 'blast',
      source: 'photo',
    })
  })

  it('a potato record saved before paddy (no crop) is potato', () => {
    const answers = [{ question: 'spores', answer: 'yes' as const }]
    assert.equal(reportableOf(record({ candidates: ['late_blight'] }, { crop: undefined, answers }))?.crop, 'potato')
  })

  it('a potato disease only once the farmer confirmed it, and then from the answers', () => {
    const late = (answer?: 'yes' | 'no' | 'unsure') =>
      record({ candidates: ['late_blight'] }, { crop: 'potato', answers: answer ? [{ question: 'spores', answer }] : [] })
    assert.equal(reportableOf(late()), null)
    assert.equal(reportableOf(late('no')), null)
    assert.equal(reportableOf(late('unsure')), null)
    assert.deepEqual(reportableOf(late('yes')), { crop: 'potato', classId: 'late_blight', source: 'answer' })
  })

  it('never a healthy leaf, an unsure or unknown result, or a showcase sample leaf', () => {
    assert.equal(reportableOf(record({ candidates: ['healthy'] })), null)
    assert.equal(reportableOf(record({ decision: 'uncertain', candidates: ['blast', 'brown_spot'] })), null)
    assert.equal(reportableOf(record({ decision: 'unknown', candidates: [] })), null)
    assert.equal(reportableOf(record({}, { sample: 'paddy-blast' })), null)
  })
})

describe('parseSaved', () => {
  it('keeps well-formed entries and survives anything else', () => {
    const ok = { date: '2026-12-11', unionId: 'x', crop: 'paddy', classId: 'blast', source: 'photo', diagnosedAt: AT, state: 'counted' }
    assert.deepEqual(parseSaved(JSON.stringify([ok, { diagnosedAt: 'x' }, { ...ok, state: 'sent' }, null])), [ok])
    assert.deepEqual(parseSaved('{'), [])
    assert.deepEqual(parseSaved(null), [])
    assert.deepEqual(parseSaved('{"a":1}'), [])
  })
})
