import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CROP_IDS } from '@/lib/crops'
import { GUIDE_CROPS, GUIDE_SOURCES, GUIDES } from '@/lib/cropGuides'

const guides = GUIDE_CROPS.map((crop) => ({ crop, sections: GUIDES[crop]! }))
const linesOf = (sections: { title: string; lines: string[] }[]) => sections.flatMap((s) => [s.title, ...s.lines])

test('every guide belongs to a crop and has sections', () => {
  assert.ok(GUIDE_CROPS.includes('potato'))
  for (const { crop, sections } of guides) {
    assert.ok(CROP_IDS.includes(crop), crop)
    assert.ok(sections.length > 0, crop)
  }
})

test('the advice never gives a dose', () => {
  for (const { crop, sections } of guides) {
    const lines = linesOf(sections)
    for (const line of lines) assert.doesNotMatch(line, /[\d০-৯]+\s*(গ্রাম|মিলি|কেজি|লিটার|g\b|ml\b|kg\b)/i, `${crop}: ${line}`)
    if (lines.some((l) => /স্প্রে|ছত্রাকনাশক|কীটনাশক/.test(l))) assert.ok(lines.some((l) => l.includes('লেবেল অনুযায়ী')), crop)
  }
})

test('every section says where its advice comes from', () => {
  for (const { crop, sections } of guides) {
    for (const s of sections) assert.ok(s.source.length > 0, `${crop}.${s.id}`)
    assert.ok((GUIDE_SOURCES[crop] ?? []).length > 0, crop)
  }
})

// Indian papers are a source of general facts only; no Indian place reaches the farmer.
test('the advice names no Indian places', () => {
  for (const { crop, sections } of guides) {
    for (const line of linesOf(sections)) {
      assert.doesNotMatch(line, /ভারত|বিহার|উত্তর প্রদেশ|পাঞ্জাব|হরিয়ানা|মহারাষ্ট্র|মধ্যপ্রদেশ|পশ্চিমবঙ্গ|ছত্তিশগড়|তামিলনাড়ু|অন্ধ্র/, `${crop}: ${line}`)
    }
  }
})

test('section ids are unique within each guide', () => {
  for (const { crop, sections } of guides) assert.equal(new Set(sections.map((s) => s.id)).size, sections.length, crop)
})
