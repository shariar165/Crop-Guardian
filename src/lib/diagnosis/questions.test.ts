import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { AnswerRecord } from '@/lib/captureStore'
import type { DiagnosisRecord } from '@/lib/captureStore'
import { belongsOn, finalOf, notConfirmedHints, screenFor, toConfirm } from '@/lib/diagnosis/flow'
import { answerLine, nextQuestion, QUESTIONS, questionCount, remainingAfter } from '@/lib/diagnosis/questions'
import { CROP_IDS } from '@/lib/crops'
import type { CombinedResult } from '@/lib/diagnosis/combine'
import { CLASS_CONTENT, contentOf } from '@/lib/diagnosis/content'
import { classesOf, PHOTO_SPECS } from '@/lib/diagnosis/crops'
import { fixtureDiagnosis, realConfig } from '@/lib/diagnosis/__fixtures__'

const [EARLY, HEALTHY, LATE] = realConfig.diseases
const ans = (question: string, answer: AnswerRecord['answer']): AnswerRecord => ({ question, answer })

describe('the question bank', () => {
  it("only rules out each crop's own classes", () => {
    for (const crop of CROP_IDS) {
      const classes = classesOf(crop)
      for (const q of QUESTIONS[crop]) {
        for (const id of [...q.rulesOut.yes, ...q.rulesOut.no]) assert.ok(classes.includes(id), `${crop} ${q.id}: ${id}`)
      }
    }
  })

  it('has question ids unique across crops, since answers are stored by id', () => {
    const ids = CROP_IDS.flatMap((c) => QUESTIONS[c].map((q) => q.id))
    assert.equal(new Set(ids).size, ids.length)
  })

  it('has one confirming question for each disease of a crop that confirms, whose "yes" keeps it', () => {
    for (const crop of CROP_IDS) {
      for (const q of QUESTIONS[crop]) if (q.confirms) assert.ok(classesOf(crop).includes(q.confirms), `${crop} ${q.id}`)
      if (!PHOTO_SPECS[crop].confirmDiseases) continue
      for (const id of classesOf(crop).filter((c) => c !== 'healthy')) {
        const qs = QUESTIONS[crop].filter((q) => q.confirms === id)
        assert.equal(qs.length, 1, `${crop} ${id}: otherwise it could never be shown`)
        assert.ok(!qs[0].rulesOut.yes.includes(id) && qs[0].rulesOut.no.includes(id), `${crop} ${id} via ${qs[0].id}`)
      }
    }
  })

  it('ties the white growth to a patch, since potato leaves are hairy underneath', () => {
    const spores = QUESTIONS.potato.find((q) => q.id === 'spores')!
    assert.equal(spores.confirms, 'late_blight')
    assert.match(spores.text, /দাগের কিনারায়/)
    assert.match(spores.subject, /দাগের কিনারায়/)
  })

  for (const crop of ['paddy', 'brinjal', 'maize', 'mango'] as const) {
    it(`can narrow any two ${crop} classes down to one`, () => {
      const classes = classesOf(crop)
      for (const a of classes) {
        for (const b of classes.filter((x) => x > a)) {
          const q = nextQuestion([a, b], [], crop)
          assert.ok(q, `${a} / ${b}: no question splits them`)
          const yes = remainingAfter([a, b], [{ question: q.id, answer: 'yes' }], crop)
          const no = remainingAfter([a, b], [{ question: q.id, answer: 'no' }], crop)
          assert.ok(yes.length === 1 || no.length === 1, `${a} / ${b} via ${q.id}`)
        }
      }
    })

    it(`names in every ${crop} question the class it is about, and rules that class out on "no"`, () => {
      for (const q of QUESTIONS[crop]) {
        assert.ok(q.about && classesOf(crop).includes(q.about), q.id)
        assert.ok(q.rulesOut.no.includes(q.about!) || q.about === 'healthy', q.id)
        if (q.confirms) assert.equal(q.confirms, q.about, q.id)
      }
    })
  }
})

describe('brinjal questions', () => {
  it('confirms phomopsis only by its own black pinpoint dots, which verticillium wilt does not show', () => {
    const q = QUESTIONS.brinjal.find((q) => q.confirms === 'phomopsis_blight')!
    assert.match(q.text, /কালো বিন্দু/)
    assert.match(q.subject, /কালো বিন্দু/)
  })

  it('holds back a sure phomopsis until the farmer has seen the dots', () => {
    // The unseen verticillium wilt came out like this, confidently, 128 of 160 times.
    assert.equal(nextQuestion(['phomopsis_blight'], [], 'brinjal')?.id, 'brinjal_dots')
    assert.equal(nextQuestion(['phomopsis_blight'], [ans('brinjal_dots', 'no')], 'brinjal'), null)
    assert.deepEqual(remainingAfter(['phomopsis_blight'], [ans('brinjal_dots', 'no')], 'brinjal'), [])
  })

  it('asks about the borer by the wilted shoot or the bored fruit', () => {
    const q = QUESTIONS.brinjal.find((q) => q.confirms === 'shoot_fruit_borer')!
    assert.match(q.text, /ডগা/)
    assert.match(q.text, /ফুটো/)
  })
})

describe('maize questions', () => {
  it('asks about fall armyworm first when it is a candidate', () => {
    assert.equal(nextQuestion(['fall_armyworm', 'leaf_blight'], [], 'maize')?.id, 'maize_armyworm')
  })

  it('holds back a sure leaf blight until the farmer has seen the cigar-shaped spots, then points to the whorl', () => {
    assert.equal(nextQuestion(['leaf_blight'], [], 'maize')?.id, 'maize_cigar')
    assert.equal(nextQuestion(['leaf_blight'], [ans('maize_cigar', 'no')], 'maize'), null)
    assert.match(contentOf('maize', 'leaf_blight')!.notConfirmed!.join(' '), /পাকানো কচি পাতা/)
  })

  it('confirms every disease and the pest by one question of its own', () => {
    for (const id of classesOf('maize').filter((id) => id !== 'healthy')) {
      assert.equal(QUESTIONS.maize.filter((q) => q.confirms === id).length, 1, id)
    }
  })
})

describe('mango questions', () => {
  it('confirms powdery mildew only by white or grey powder, which the black sooty mould is not', () => {
    const q = QUESTIONS.mango.find((q) => q.confirms === 'powdery_mildew')!
    assert.match(q.text, /সাদা বা ধূসর/)
    assert.equal(nextQuestion(['powdery_mildew'], [], 'mango')?.id, 'mango_powder')
    assert.equal(nextQuestion(['powdery_mildew'], [ans('mango_powder', 'no')], 'mango'), null)
    assert.match(contentOf('mango', 'powdery_mildew')!.notConfirmed!.join(' '), /কালো ঝুল/)
  })

  it('confirms every disease and the pest by one question of its own', () => {
    for (const id of classesOf('mango').filter((id) => id !== 'healthy')) {
      assert.equal(QUESTIONS.mango.filter((q) => q.confirms === id).length, 1, id)
    }
  })
})

describe('paddy questions', () => {
  it('rules out blast when the spots are not eye-shaped', () => {
    assert.equal(nextQuestion(['blast', 'brown_spot'], [], 'paddy')?.id, 'rice_eye')
    assert.deepEqual(remainingAfter(['blast', 'brown_spot'], [ans('rice_eye', 'no')], 'paddy'), ['brown_spot'])
    assert.deepEqual(remainingAfter(['blast', 'brown_spot'], [ans('rice_eye', 'yes')], 'paddy'), ['blast'])
  })

  it('asks first whether there is any symptom when healthy is a candidate', () => {
    assert.equal(nextQuestion(['healthy', 'tungro'], [], 'paddy')?.id, 'rice_symptom')
    assert.deepEqual(remainingAfter(['healthy', 'tungro'], [ans('rice_symptom', 'no')], 'paddy'), ['healthy'])
  })

  it("never asks about a disease that isn't a candidate", () => {
    const left = ['bacterial_leaf_blight', 'tungro', 'sheath_blight', 'healthy']
    const asked = []
    for (let q = nextQuestion(left, [], 'paddy'), answers: AnswerRecord[] = []; q; q = nextQuestion(left, answers, 'paddy')) {
      asked.push(q.id)
      answers = [...answers, { question: q.id, answer: 'unsure' }]
    }
    assert.ok(!asked.includes('rice_eye'), asked.join())
    assert.equal(questionCount(left, [], 'paddy'), 4)
  })

  it('ignores answers to the other crop’s questions', () => {
    assert.deepEqual(remainingAfter(['blast', 'tungro'], [ans('rings', 'yes')], 'paddy'), ['blast', 'tungro'])
    assert.equal(answerLine(ans('rings', 'yes'), 'paddy'), null)
  })
})

describe('nextQuestion', () => {
  it('asks about rings to split early from late blight', () => {
    assert.equal(nextQuestion([LATE, EARLY], [], 'potato')?.id, 'rings')
    assert.deepEqual(remainingAfter([LATE, EARLY], [ans('rings', 'yes')], 'potato'), [EARLY])
    assert.deepEqual(remainingAfter([LATE, EARLY], [ans('rings', 'no')], 'potato'), [LATE])
  })

  it('skips the rings question when it cannot split late blight from healthy', () => {
    assert.equal(nextQuestion([LATE, HEALTHY], [], 'potato')?.id, 'spores')
    assert.equal(questionCount([LATE, HEALTHY], [], 'potato'), 1)
    assert.deepEqual(remainingAfter([LATE, HEALTHY], [ans('spores', 'no')], 'potato'), [HEALTHY])
  })

  it('splits early blight from healthy with the rings question', () => {
    assert.equal(nextQuestion([EARLY, HEALTHY], [], 'potato')?.id, 'rings')
    assert.deepEqual(remainingAfter([EARLY, HEALTHY], [ans('rings', 'no')], 'potato'), [HEALTHY])
  })

  it('asks both questions when all three are left, and stops once one is left', () => {
    const all = [EARLY, HEALTHY, LATE]
    assert.equal(questionCount(all, [], 'potato'), 2)
    assert.equal(nextQuestion(all, [ans('rings', 'yes')], 'potato'), null)
    assert.equal(nextQuestion(all, [ans('rings', 'no')], 'potato')?.id, 'spores')
    assert.deepEqual(remainingAfter(all, [ans('rings', 'no'), ans('spores', 'yes')], 'potato'), [LATE])
  })

  it('rules nothing out for "জানি না" and moves on', () => {
    assert.deepEqual(remainingAfter([LATE, EARLY], [ans('rings', 'unsure')], 'potato'), [LATE, EARLY])
    assert.equal(nextQuestion([LATE, EARLY], [ans('rings', 'unsure')], 'potato')?.id, 'spores')
    assert.equal(nextQuestion([LATE, EARLY], [ans('rings', 'unsure'), ans('spores', 'unsure')], 'potato'), null)
  })

  it('can be left with nothing when the answers contradict the photos', () => {
    assert.deepEqual(remainingAfter([LATE, EARLY], [ans('rings', 'yes'), ans('spores', 'yes')], 'potato'), [])
  })
})

// A record whose photos were sure of one class.
const sure = (crop: DiagnosisRecord['crop'], id: string, answers: AnswerRecord[] = []): DiagnosisRecord => ({
  createdAt: 0,
  crop,
  result: { decision: 'confident', candidates: [id] } as CombinedResult,
  answers,
})

describe('a potato disease the photos were sure of', () => {
  it('goes to its hallmark question first, unnamed and with no result', () => {
    const r = fixtureDiagnosis('confident', realConfig)
    assert.ok(toConfirm(r))
    assert.equal(finalOf(r), null)
    assert.equal(screenFor(r), '/result/uncertain')
    assert.ok(belongsOn('/result/uncertain', r) && belongsOn('/questions', r))
    assert.ok(!belongsOn('/result', r) && !belongsOn('/unknown', r))
    assert.equal(nextQuestion(r.result.candidates, [], 'potato')?.id, 'spores')
    assert.equal(questionCount(r.result.candidates, [], 'potato'), 1)
    assert.equal(nextQuestion([EARLY], [], 'potato')?.id, 'rings')
  })

  it('is shown after the farmer’s "yes", marked as from the answers and confirmed', () => {
    const r = sure('potato', LATE, [ans('spores', 'yes')])
    assert.deepEqual(finalOf(r), { id: LATE, via: 'questions', confirmed: true })
    assert.equal(screenFor(r), '/result')
    assert.equal(nextQuestion([LATE], r.answers, 'potato'), null)
    assert.deepEqual(finalOf(sure('potato', EARLY, [ans('rings', 'yes')])), { id: EARLY, via: 'questions', confirmed: true })
  })

  it('is "can’t identify" after "no" or "জানি না", with what to look for next', () => {
    for (const answer of ['no', 'unsure'] as const) {
      const r = sure('potato', LATE, [ans('spores', answer)])
      assert.equal(finalOf(r), null, answer)
      assert.equal(nextQuestion([LATE], r.answers, 'potato'), null, answer)
      assert.equal(screenFor(r), '/result/uncertain', answer)
      assert.ok(!belongsOn('/result', r), answer)
      assert.deepEqual(notConfirmedHints(r), CLASS_CONTENT.potato.late_blight.notConfirmed)
    }
    assert.deepEqual(notConfirmedHints(sure('potato', LATE)), [], 'nothing before the question is answered')
    assert.deepEqual(notConfirmedHints(sure('potato', EARLY, [ans('rings', 'no')])), [], 'early blight has no such lines')
  })

  it('never holds back a healthy leaf', () => {
    const r = fixtureDiagnosis('healthy', realConfig)
    assert.ok(!toConfirm(r))
    assert.deepEqual(finalOf(r), { id: HEALTHY, via: 'model', confirmed: false })
    assert.equal(screenFor(r), '/result')
  })

  it('needs the hallmark even when the answers ruled the others out', () => {
    const answers = [ans('rings', 'no')]
    const r = { ...fixtureDiagnosis('uncertain', realConfig), answers }
    assert.deepEqual(remainingAfter(r.result.candidates, answers, 'potato'), [LATE])
    assert.equal(finalOf(r), null)
    assert.equal(nextQuestion(r.result.candidates, answers, 'potato')?.id, 'spores')
    assert.equal(questionCount(r.result.candidates, answers, 'potato'), 2)
    const yes = { ...r, answers: [...answers, ans('spores', 'yes')] }
    assert.deepEqual(finalOf(yes), { id: LATE, via: 'questions', confirmed: true })
    assert.ok(belongsOn('/result', yes) && belongsOn('/result/uncertain', yes))
  })
})

describe('finalOf and the screen for a diagnosis', () => {
  it('takes a sure photo result as final on a crop that does not confirm (paddy)', () => {
    const r = sure('paddy', 'blast')
    assert.ok(!toConfirm(r))
    assert.deepEqual(finalOf(r), { id: 'blast', via: 'model', confirmed: false })
    assert.equal(screenFor(r), '/result')
    assert.ok(!belongsOn('/questions', r))
  })

  it('takes the one class the answers left on paddy, marked as from the questions', () => {
    const r = { ...sure('paddy', 'blast'), result: { decision: 'uncertain', candidates: ['blast', 'brown_spot'] } as CombinedResult, answers: [ans('rice_eye', 'yes')] }
    assert.deepEqual(finalOf(r), { id: 'blast', via: 'questions', confirmed: false })
  })

  it('has no final result while uncertain or unknown', () => {
    const u = fixtureDiagnosis('uncertain', realConfig)
    assert.equal(finalOf(u), null)
    assert.equal(screenFor(u), '/result/uncertain')
    assert.ok(!belongsOn('/result', u))
    assert.ok(belongsOn('/questions', u))
    const x = fixtureDiagnosis('unknown', realConfig)
    assert.equal(screenFor(x), '/unknown')
    assert.ok(!belongsOn('/questions', x))
  })
})

it('words the farmer’s answer for the "why" list', () => {
  assert.equal(answerLine(ans('spores', 'yes'), 'potato'), 'আপনার উত্তর: পাতার নিচে দাগের কিনারায় সাদা তুলার মতো আস্তরণ আছে')
  assert.equal(answerLine(ans('rings', 'unsure'), 'potato'), 'আপনার উত্তর: দাগের ভেতরে চাকতির মতো রিং আছে কি না জানা নেই')
  // The officer reads whose answer it is.
  assert.equal(answerLine(ans('spores', 'no'), 'potato', 'officer'), 'কৃষকের উত্তর: পাতার নিচে দাগের কিনারায় সাদা তুলার মতো আস্তরণ নেই')
})
