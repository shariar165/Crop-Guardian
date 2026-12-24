import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { hasBrand } from '@/lib/assistant/guard'
import { CROP_IDS } from '@/lib/crops'
import type { DiagnosisRecord } from '@/lib/captureStore'
import type { CombinedResult } from '@/lib/diagnosis/combine'
import { allSteps, CLASS_CONTENT, sourceOf, stepsFor } from '@/lib/diagnosis/content'
import { classesOf, PHOTO_SPECS } from '@/lib/diagnosis/crops'
import { CONFIDENCE_WORD, knownList, photoLine, resultWord, riskLine } from '@/lib/diagnosis/explain'
import { finalOf } from '@/lib/diagnosis/flow'
import { QUESTIONS } from '@/lib/diagnosis/questions'
import { configOf, fixtureDiagnosis, realConfig } from '@/lib/diagnosis/__fixtures__'

// Pulling up or burying plants or leaves.
const UPROOT = /পুঁতে|উপড়ে|তুলে ফেল|পুড়িয়ে/

// A record of one crop whose photos were sure of one class, with the farmer's answers.
const sureOf = (crop: DiagnosisRecord['crop'], id: string, answers: DiagnosisRecord['answers'] = []): DiagnosisRecord => ({
  createdAt: 0,
  crop,
  result: { decision: 'confident', candidates: [id] } as CombinedResult,
  answers,
})

describe('resultWord', () => {
  it('names a final answer, and never a disease the farmer has yet to confirm', () => {
    assert.equal(resultWord(sureOf('potato', 'healthy')), 'সুস্থ')
    assert.equal(resultWord(sureOf('potato', 'late_blight')), CONFIDENCE_WORD.uncertain)
    assert.equal(resultWord(sureOf('potato', 'late_blight', [{ question: 'spores', answer: 'yes' }])), 'নাবি ধসা')
    assert.equal(resultWord(fixtureDiagnosis('uncertain', realConfig)), CONFIDENCE_WORD.uncertain)
    assert.equal(resultWord(fixtureDiagnosis('unknown', realConfig)), CONFIDENCE_WORD.unknown)
  })
})

describe('class content', () => {
  it("has advice for every class of every crop's model, and nothing else", () => {
    for (const crop of CROP_IDS) assert.deepEqual(Object.keys(CLASS_CONTENT[crop]).sort(), classesOf(crop).sort(), crop)
    for (const id of realConfig.diseases) assert.ok(CLASS_CONTENT.potato[id], id)
  })

  it('never gives a dose, only the label or the officer', () => {
    for (const crop of CROP_IDS) {
      for (const [id, c] of Object.entries(CLASS_CONTENT[crop])) {
        for (const step of c.steps) {
          assert.doesNotMatch(step, /[০-৯0-9]+\s*(মিলি|গ্রাম|কেজি|ml|g\b|kg)/i, `${crop} ${id}`)
          // The officer chooses the medicine, so no step names a brand.
          assert.ok(!hasBrand(step), `${crop} ${id}: ${step}`)
          // A step that names something to apply says who sets the amount.
          if (/ছত্রাকনাশক|ট্রাইসাইক্লাজোল|স্ট্রোবিলুরিন|পটাশ|জিপসাম/.test(step) && !/দেবেন না/.test(step)) {
            assert.match(step, /লেবেল অনুযায়ী|কর্মকর্তা/, `${crop} ${id}: ${step}`)
          }
        }
      }
    }
  })

  it('keeps pulling up and burying out of the steps every result shows, in confirmedSteps', () => {
    for (const crop of CROP_IDS) {
      for (const [id, c] of Object.entries(CLASS_CONTENT[crop])) {
        for (const step of c.steps) assert.doesNotMatch(step, UPROOT, `${crop} ${id}: ${step}`)
        assert.deepEqual(stepsFor(c, { confirmed: false }), c.steps)
        assert.deepEqual(stepsFor(c, { confirmed: true }), allSteps(c))
      }
    }
    // The potato steps that were moved, so the pattern above would catch them.
    for (const id of ['late_blight', 'early_blight']) assert.match(CLASS_CONTENT.potato[id].confirmedSteps!.join(' '), UPROOT)
  })

  it('never shows pulling up or burying on a result the farmer has not confirmed', () => {
    for (const crop of CROP_IDS) {
      for (const id of classesOf(crop)) {
        const records = [sureOf(crop, id), ...QUESTIONS[crop].flatMap((q) => (['no', 'unsure'] as const).map((answer) => sureOf(crop, id, [{ question: q.id, answer }])))]
        for (const record of records) {
          const final = finalOf(record)
          if (!final) continue
          assert.equal(final.confirmed, false, `${crop} ${id}`)
          for (const step of stepsFor(CLASS_CONTENT[crop][id], final)) assert.doesNotMatch(step, UPROOT, `${crop} ${id}: ${step}`)
        }
      }
    }
  })

  it("words what to look for after an unconfirmed class without naming any of the crop's classes", () => {
    for (const crop of CROP_IDS) {
      for (const [id, c] of Object.entries(CLASS_CONTENT[crop])) {
        for (const line of c.notConfirmed ?? []) {
          for (const name of Object.values(PHOTO_SPECS[crop].labelsBn)) assert.ok(!line.includes(name), `${crop} ${id}: ${line}`)
          assert.doesNotMatch(line, UPROOT, `${crop} ${id}: ${line}`)
        }
      }
    }
    assert.match(CLASS_CONTENT.potato.late_blight.notConfirmed!.join(' '), /ভোরে.*আবার ছবি তুলুন.*আজই কৃষি কর্মকর্তাকে/)
  })

  it('cites a source for every class, over https', () => {
    for (const crop of CROP_IDS) {
      for (const id of classesOf(crop)) assert.match(sourceOf(crop, id).href, /^https:\/\//, `${crop} ${id}`)
    }
  })
})

describe('photoLine', () => {
  it('says once when both photos agree', () => {
    const r = fixtureDiagnosis('healthy', realConfig).result
    assert.equal(photoLine(r, realConfig, 'potato'), 'দুই ছবিতেই একই ফল: সুস্থ (ছবিতে মিলেছে)')
  })

  it('calls a potato disease from the photos a guess, never «ছবিতে মিলেছে»', () => {
    assert.equal(photoLine(fixtureDiagnosis('confident', realConfig).result, realConfig, 'potato'), 'দুই ছবিতেই একই ফল: নাবি ধসা (ছবিতে মনে হচ্ছে)')
    for (const kind of ['confident', 'uncertain', 'unknown'] as const) {
      assert.ok(!photoLine(fixtureDiagnosis(kind, realConfig).result, realConfig, 'potato').includes(CONFIDENCE_WORD.confident), kind)
    }
  })

  it('keeps «ছবিতে মিলেছে» for a crop that does not confirm yet (paddy)', () => {
    const paddy = configOf('paddy')!
    assert.equal(PHOTO_SPECS.paddy.confirmDiseases, false)
    assert.match(photoLine(fixtureDiagnosis('confident', paddy).result, paddy, 'paddy'), /\(ছবিতে মিলেছে\)$/)
  })

  it('names each photo when they differ', () => {
    assert.equal(
      photoLine(fixtureDiagnosis('uncertain', realConfig).result, realConfig, 'potato'),
      'উপরের ছবিতে আগাম ধসার মতো, নিচেরটায় নাবি ধসার মতো',
    )
    assert.equal(
      photoLine(fixtureDiagnosis('unknown', realConfig).result, realConfig, 'potato'),
      'উপরের ছবিতে নাবি ধসার মতো, নিচেরটায় কিছু চেনা যায়নি',
    )
  })
})

it('names the paddy photos as two leaves, not top and underside', () => {
  const r = fixtureDiagnosis('uncertain', realConfig).result
  assert.match(photoLine(r, realConfig, 'paddy'), /^প্রথম ছবিতে .*, দ্বিতীয়টায় /)
})

describe('riskLine', () => {
  it("states today's risk and its reason", () => {
    assert.equal(riskLine({ today: 'danger', reason: 'আগামী ৩ দিন' }, 'potato'), 'আজ এলাকায় ধসার আবহাওয়া-ঝুঁকি: বিপদ। আগামী ৩ দিন')
  })

  it('labels the paddy blast risk as experimental', () => {
    assert.match(riskLine({ today: 'watch', reason: 'r' }, 'paddy'), /^আজ এলাকায় ব্লাস্টের আবহাওয়া-ঝুঁকি \(পরীক্ষামূলক\): সতর্ক।/)
  })

  it('says when the weather is unavailable instead of guessing', () => {
    assert.match(riskLine('unavailable', 'potato'), /পাওয়া যায়নি/)
  })
})

it('lists the classes the model knows, without "other"', () => {
  assert.equal(knownList(realConfig), 'আগাম ধসা, সুস্থ, নাবি ধসা')
})
