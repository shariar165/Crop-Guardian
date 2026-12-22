import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { cropsToAlert, SMS_MAX_CHARS } from '@/lib/alerts'
import { hasBrand, saysNoNeed } from '@/lib/assistant/guard'
import { upazilaById } from '@/lib/areas'
import { CROP_IDS } from '@/lib/crops'
import { addDays } from '@/lib/dates'
import { contentOf } from '@/lib/diagnosis/content'
import { PHOTO_CROPS, reportableClasses } from '@/lib/diagnosis/crops'
import {
  countsByArea,
  isRepeat,
  MIN_UNION,
  MIN_UPAZILA,
  parseReport,
  REPORT_WINDOW_DAYS,
  reportAlertFor,
  type ReportRow,
  reportSms,
  smsKey,
  upazilaLine,
} from '@/lib/reports'

const TODAY = '2026-12-12'
const SHIBGANJ = upazilaById('bogura-shibganj')!
const [U1, U2, U3] = SHIBGANJ.unions.map((u) => u.id)
const OTHER = upazilaById('dinajpur-kaharole')!.unions[0].id

const valid = { date: TODAY, unionId: U1, crop: 'paddy', classId: 'blast', source: 'photo' }

// `n` phones reporting a crop and class in a union, on one date.
const rows = (n: number, unionId: string, opts: Partial<ReportRow> = {}, from = 0): ReportRow[] =>
  Array.from({ length: n }, (_, i) => ({ userId: `u${from + i}`, crop: 'paddy', classId: 'blast', unionId, date: TODAY, ...opts }))

describe('parseReport', () => {
  it('keeps the date, union, crop, class and source', () => {
    assert.deepEqual(parseReport(valid, TODAY), valid)
    assert.deepEqual(parseReport({ ...valid, crop: 'potato', classId: 'late_blight', source: 'answer' }, TODAY), {
      ...valid,
      crop: 'potato',
      classId: 'late_blight',
      source: 'answer',
    })
  })

  it('stores nothing finer than the union: a photo, a location or a name sent along is dropped', () => {
    const report = parseReport({ ...valid, photo: 'data:image/jpeg;base64,AAAA', lat: 24.9, lon: 89.3, village: 'x', phone: '017' }, TODAY)
    assert.deepEqual(Object.keys(report).sort(), ['classId', 'crop', 'date', 'source', 'unionId'])
  })

  it('stores an old bare Shibganj union id by its full id', () => {
    const bare = U1.split('.')[1]
    assert.equal((parseReport({ ...valid, unionId: bare }, TODAY) as { unionId: string }).unionId, U1)
  })

  it('refuses a missing or unknown union, or an upazila or district in its place', () => {
    for (const unionId of [undefined, null, '', 'nowhere.x', 'bogura-shibganj', 'bogura']) {
      assert.deepEqual(parseReport({ ...valid, unionId }, TODAY), { error: 'unknown unionId' }, String(unionId))
    }
  })

  it('takes only reports still in the window, and tomorrow from a clock running ahead as today', () => {
    assert.equal((parseReport({ ...valid, date: addDays(TODAY, -(REPORT_WINDOW_DAYS - 1)) }, TODAY) as { date: string }).date, addDays(TODAY, -13))
    assert.equal((parseReport({ ...valid, date: addDays(TODAY, 1) }, TODAY) as { date: string }).date, TODAY)
    for (const date of [addDays(TODAY, -REPORT_WINDOW_DAYS), addDays(TODAY, 2), '2026-02-30', 'today', 1765497600000]) {
      assert.deepEqual(parseReport({ ...valid, date }, TODAY), { error: 'bad date' }, String(date))
    }
  })

  it('refuses a healthy leaf, a class of another crop, a crop without a model, and a bad source', () => {
    assert.deepEqual(parseReport({ ...valid, classId: 'healthy' }, TODAY), { error: 'bad classId' })
    assert.deepEqual(parseReport({ ...valid, classId: 'late_blight' }, TODAY), { error: 'bad classId' })
    assert.deepEqual(parseReport({ ...valid, classId: 'other' }, TODAY), { error: 'bad classId' })
    assert.deepEqual(parseReport({ ...valid, crop: 'wheat' }, TODAY), { error: 'bad crop' })
    assert.deepEqual(parseReport({ ...valid, source: 'officer' }, TODAY), { error: 'bad source' })
    assert.deepEqual(parseReport('blast', TODAY), { error: 'report must be an object' })
  })
})

describe('reportableClasses', () => {
  it('keeps maize bacterial leaf streak out until BWMRI confirms it in Bangladesh', () => {
    assert.ok(!reportableClasses('maize').includes('bacterial_leaf_streak'))
    assert.ok(reportableClasses('maize').includes('fall_armyworm'))
    assert.deepEqual(parseReport({ ...valid, crop: 'maize', classId: 'bacterial_leaf_streak' }, TODAY), { error: 'bad classId' })
    assert.equal((parseReport({ ...valid, crop: 'maize', classId: 'fall_armyworm' }, TODAY) as { classId: string }).classId, 'fall_armyworm')
  })

  it('is every class of a crop with a model except healthy, and nothing for a crop without one', () => {
    assert.deepEqual(reportableClasses('potato').sort(), ['early_blight', 'late_blight'])
    for (const crop of CROP_IDS) {
      if (PHOTO_CROPS.includes(crop)) assert.ok(reportableClasses(crop).length > 0 && !reportableClasses(crop).includes('healthy'), crop)
      else assert.deepEqual(reportableClasses(crop), [], crop)
    }
  })
})

describe('isRepeat: one report per phone per crop and class every 14 days', () => {
  it('refuses a second report within the window, either way, and takes one after it', () => {
    assert.equal(isRepeat([], TODAY), false)
    assert.equal(isRepeat([TODAY], TODAY), true)
    assert.equal(isRepeat([addDays(TODAY, -13)], TODAY), true)
    assert.equal(isRepeat([addDays(TODAY, 13)], TODAY), true, 'a report kept offline that arrives late')
    assert.equal(isRepeat([addDays(TODAY, -14)], TODAY), false)
  })
})

describe('countsByArea', () => {
  it('hides a union below 3 phones and an upazila below 5', () => {
    const below = countsByArea([...rows(MIN_UNION - 1, U1), ...rows(2, U2, {}, 10)], TODAY)
    assert.deepEqual(below, { unions: [], upazilas: [] }, '2 + 2 phones: nothing shown')

    const some = countsByArea([...rows(MIN_UNION, U1), ...rows(1, U2, {}, 10)], TODAY)
    assert.deepEqual(some.unions, [{ area: U1, crop: 'paddy', classId: 'blast', n: 3 }])
    assert.deepEqual(some.upazilas, [], '4 phones in the upazila stay hidden')

    const enough = countsByArea([...rows(MIN_UNION, U1), ...rows(MIN_UPAZILA - MIN_UNION, U2, {}, 10)], TODAY)
    assert.deepEqual(enough.unions, [{ area: U1, crop: 'paddy', classId: 'blast', n: 3 }], 'U2 has 2: hidden')
    assert.deepEqual(enough.upazilas, [{ area: SHIBGANJ.id, crop: 'paddy', classId: 'blast', n: 5 }])
  })

  it('counts each phone once, however many reports it has', () => {
    const twice = [...rows(2, U1), ...rows(2, U1, { date: addDays(TODAY, -3) })]
    assert.deepEqual(countsByArea(twice, TODAY).unions, [])
  })

  it('counts only the last 14 days', () => {
    const old = [...rows(2, U1), ...rows(1, U1, { date: addDays(TODAY, -REPORT_WINDOW_DAYS) }, 5)]
    assert.deepEqual(countsByArea(old, TODAY).unions, [])
    const inside = [...rows(2, U1), ...rows(1, U1, { date: addDays(TODAY, -(REPORT_WINDOW_DAYS - 1)) }, 5)]
    assert.equal(countsByArea(inside, TODAY).unions[0].n, 3)
  })

  it('keeps crops, classes and upazilas apart', () => {
    const mixed = [...rows(2, U1), ...rows(2, U1, { classId: 'brown_spot' }, 10), ...rows(2, OTHER, {}, 20), ...rows(1, U3, { crop: 'potato', classId: 'late_blight' }, 30)]
    assert.deepEqual(countsByArea(mixed, TODAY), { unions: [], upazilas: [] })
  })

  it('shows only union and upazila ids, never a finer place', () => {
    const counts = countsByArea([...rows(5, U1), ...rows(5, OTHER, {}, 10)], TODAY)
    const ids = new Set([...SHIBGANJ.unions.map((u) => u.id), OTHER, SHIBGANJ.id, 'dinajpur-kaharole'])
    for (const c of [...counts.unions, ...counts.upazilas]) assert.ok(ids.has(c.area), c.area)
    assert.equal(counts.unions.length + counts.upazilas.length, 4)
  })

  it('drops reports from a union that no longer exists', () => {
    assert.deepEqual(countsByArea(rows(5, 'nowhere.x'), TODAY), { unions: [], upazilas: [] })
  })
})

describe('upazilaLine (Home)', () => {
  it('names the classes and counts, labelled যাচাই হয়নি, only for the crop asked', () => {
    const counts = countsByArea([...rows(5, U1), ...rows(6, U2, { classId: 'brown_spot' }, 10)], TODAY).upazilas
    assert.equal(upazilaLine(counts, SHIBGANJ.id, 'paddy'), 'আপনার উপজেলায় ১৪ দিনে: বাদামি দাগ ৬ জন, ব্লাস্ট ৫ জন (যাচাই হয়নি)')
    assert.equal(upazilaLine(counts, SHIBGANJ.id, 'potato'), null)
    assert.equal(upazilaLine(counts, 'dinajpur-kaharole', 'paddy'), null)
  })
})

describe('reportSms', () => {
  it('fits one Bengali SMS for every crop and class, at the biggest count shown', () => {
    for (const crop of PHOTO_CROPS) {
      for (const id of reportableClasses(crop)) {
        assert.ok(contentOf(crop, id)?.smsName, `${crop}.${id} needs a short smsName in content.ts`)
        for (const n of [MIN_UPAZILA, 99, 100, 12345]) {
          const text = reportSms(crop, id, n)
          assert.ok(text.length <= SMS_MAX_CHARS, `${crop}.${id} (${n}): ${text.length} chars: ${text}`)
          assert.match(text, /যাচাই হয়নি/)
          assert.match(text, /পরীক্ষামূলক/)
          assert.ok(!saysNoNeed(text) && !hasBrand(text), text)
        }
      }
    }
  })

  it('reads as the plan says', () => {
    assert.equal(reportSms('paddy', 'blast', 5), 'সবুজবিধি: উপজেলায় ৫ জনের ধানে ব্লাস্ট (যাচাই হয়নি, পরীক্ষামূলক)')
    assert.equal(reportSms('potato', 'late_blight', 120), 'সবুজবিধি: উপজেলায় ৯৯+ জনের আলুতে নাবি ধসা (যাচাই হয়নি, পরীক্ষামূলক)')
  })
})

describe('reportAlertFor', () => {
  const boro = [{ season: 'boro' as const, planted: '2026-11-25' }]
  const potato = [{ season: 'potato' as const, planted: '2026-11-10' }]
  const counts = countsByArea([...rows(5, U1), ...rows(7, U2, { classId: 'brown_spot' }, 10)], TODAY).upazilas
  const farmer = { unionId: U3, fields: boro }

  it('texts the biggest count in the farmer’s upazila for a crop in their fields', () => {
    assert.deepEqual(reportAlertFor(farmer, counts, {}, TODAY), { upazilaId: SHIBGANJ.id, crop: 'paddy', classId: 'brown_spot', n: 7 })
  })

  it('sends nothing for a crop that isn’t in the farmer’s fields', () => {
    assert.equal(reportAlertFor({ unionId: U3, fields: potato }, counts, {}, TODAY), null)
    // No field means the usual potato season, as for the weather alerts: still not paddy.
    assert.deepEqual(cropsToAlert([], TODAY), ['potato'])
    assert.equal(reportAlertFor({ unionId: U3, fields: [] }, counts, {}, TODAY), null)
  })

  it('sends nothing to another upazila, or below the threshold', () => {
    assert.equal(reportAlertFor({ unionId: OTHER, fields: boro }, counts, {}, TODAY), null)
    const few = countsByArea(rows(MIN_UPAZILA - 1, U1), TODAY).upazilas
    assert.equal(reportAlertFor(farmer, few, {}, TODAY), null)
  })

  it('sends one SMS per upazila, crop and class every 14 days, then the next one due', () => {
    const sentToday = { [smsKey(SHIBGANJ.id, 'paddy', 'brown_spot')]: TODAY }
    assert.equal(reportAlertFor(farmer, counts, sentToday, TODAY)?.classId, 'blast', 'brown spot was sent: blast is next')
    const both = { ...sentToday, [smsKey(SHIBGANJ.id, 'paddy', 'blast')]: addDays(TODAY, -13) }
    assert.equal(reportAlertFor(farmer, counts, both, TODAY), null)
    const later = addDays(TODAY, REPORT_WINDOW_DAYS)
    const stillThere = countsByArea([...rows(5, U1, { date: later }), ...rows(7, U2, { classId: 'brown_spot', date: later }, 10)], later).upazilas
    assert.equal(reportAlertFor(farmer, stillThere, both, later)?.classId, 'brown_spot', 'a new window, a new SMS')
  })
})
