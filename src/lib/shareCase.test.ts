import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { caseSummary, uploadFields, whatsappUrl } from '@/lib/shareCase'
import { fixtureDiagnosis, realConfig } from '@/lib/diagnosis/__fixtures__'

const DATE = '2026-10-19'
const PLACE = 'কিচক, শিবগঞ্জ'

describe('caseSummary', () => {
  it('gives the date, place and the model’s guess for a potato disease the farmer must confirm', () => {
    assert.equal(
      caseSummary(fixtureDiagnosis('confident', realConfig), realConfig, DATE, PLACE),
      [
        'সবুজবিধি — আলুর পাতা (পরীক্ষামূলক অ্যাপ)',
        'তারিখ: ১৯ অক্টোবর ২০২৬',
        'এলাকা: কিচক, শিবগঞ্জ',
        'অ্যাপের ফল: ছবিতে মনে হচ্ছে — নাবি ধসা',
        'দুই ছবিতেই একই ফল: নাবি ধসা (ছবিতে মনে হচ্ছে)',
        'দয়া করে দেখে পরামর্শ দিন।',
      ].join('\n'),
    )
  })

  it('lists the candidates and the farmer’s answers when uncertain', () => {
    const answers = [{ question: 'rings', answer: 'no' as const }, { question: 'spores', answer: 'yes' as const }]
    const record = { ...fixtureDiagnosis('uncertain', realConfig), answers }
    const text = caseSummary(record, realConfig, DATE, PLACE)
    assert.match(text, /অ্যাপের ফল: নিশ্চিত নই — আগাম ধসা বা নাবি ধসা/)
    assert.match(text, /কৃষকের উত্তর: দাগের ভেতরে চাকতির মতো রিং নেই/)
    assert.match(text, /উত্তর মিলিয়ে বাকি: নাবি ধসা/)
  })

  it('names no answer-narrowed result until the farmer confirmed late blight', () => {
    const record = { ...fixtureDiagnosis('uncertain', realConfig), answers: [{ question: 'rings', answer: 'no' as const }] }
    assert.doesNotMatch(caseSummary(record, realConfig, DATE, PLACE), /উত্তর মিলিয়ে বাকি/)
  })

  it('says plainly when the app could not identify it', () => {
    assert.match(caseSummary(fixtureDiagnosis('unknown', realConfig), realConfig, DATE, PLACE), /অ্যাপের ফল: চিনতে পারিনি\n/)
  })
})

it('uploads the result, the final answer and the union, not the probabilities', () => {
  const answers = [{ question: 'rings', answer: 'no' as const }, { question: 'spores', answer: 'yes' as const }]
  const diagnosis = { ...fixtureDiagnosis('uncertain', realConfig), answers }
  const fields = uploadFields({ sentAt: 1, diagnosis, photos: [], via: 'share', unionId: 'kichak' })
  assert.deepEqual(fields, {
    sentAt: 1,
    crop: 'potato',
    unionId: 'kichak',
    decision: 'uncertain',
    candidates: diagnosis.result.candidates,
    finalId: 'late_blight',
    answers,
  })
})

it('titles a paddy case as paddy', () => {
  const record = { ...fixtureDiagnosis('confident', realConfig), crop: 'paddy' as const }
  assert.match(caseSummary(record, realConfig, DATE, PLACE), /^সবুজবিধি — ধানের পাতা \(পরীক্ষামূলক অ্যাপ\)\n/)
  // Paddy doesn't need confirming yet, so its sure result keeps the model's word.
  assert.match(caseSummary(record, realConfig, DATE, PLACE), /\nঅ্যাপের ফল: ছবিতে মিলেছে — /)
  assert.equal(uploadFields({ sentAt: 1, diagnosis: record, photos: [], via: 'share' }).crop, 'paddy')
})

it('puts the whole summary in the WhatsApp link', () => {
  const url = whatsappUrl('নাবি ধসা\nলাইন ২')
  assert.ok(url.startsWith('https://wa.me/?text='))
  assert.equal(decodeURIComponent(url.slice('https://wa.me/?text='.length)), 'নাবি ধসা\nলাইন ২')
})
