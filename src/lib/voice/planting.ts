// What a farmer's words say about a field: "দুই সপ্তাহ আগে আলু লাগিয়েছি", "বোরো ধান, পনেরো জানুয়ারি". The form
// shows and the voice says back what was understood, and the farmer saves it with a tap, so a round date for
// "নভেম্বরের মাঝামাঝি" is better than asking a third time.
import { namedCrops } from '@/lib/assistant/cropWords'
import { fromBnDigits } from '@/lib/bn'
import { paddySeasonFor, type SeasonId, seasonsOf } from '@/lib/crops'
import { addDays, addMonths, daysBetween } from '@/lib/dates'
import { numberWords } from './spoken'

export type SaidField = { season: SeasonId | null; date: string | null }

const nfc = (s: string) => s.normalize('NFC')
const NUMBER = new Map<string, number>([
  ...Array.from({ length: 100 }, (_, n): [string, number] => [nfc(numberWords(n)), n]),
  // Other spellings, days of the month with names of their own, and halves.
  ...Object.entries({
    এগার: 11, বার: 12, তের: 13, চোদ্দ: 14, পনের: 15, ষোল: 16, সতের: 17, আঠার: 18, উনত্রিশ: 29, পঁয়তাল্লিশ: 45,
    পহেলা: 1, পয়লা: 1, দোসরা: 2, তেসরা: 3, চৌঠা: 4, দেড়: 1.5, আড়াই: 2.5,
  }).map(([word, n]): [string, number] => [nfc(word), n]),
])

function numberOf(word: string | undefined): number | null {
  if (!word) return null
  const digits = /^(\d{1,3})(\p{L}|\p{M})*$/u.exec(word)
  if (digits) return Number(digits[1])
  // "পনেরোই", "একুশে", "দুইটা"
  return NUMBER.get(word) ?? NUMBER.get(word.replace(/(ই|ে|টা)$/, '')) ?? null
}

const MONTHS = [/^জানু/, /^ফেব্রু/, /^মার্চ/, /^এপ্রিল/, /^মে(র|তে)?$/, /^জুন/, /^জুলাই/, /^আগ[সষ]্ট/, /^সেপ্টে/, /^অক্টো|^অক্টব/, /^নভে/, /^ডিসে/]
const PART_OF_MONTH: [RegExp, number][] = [[/^শুরু|^প্রথম/, 5], [/^মাঝ/, 15], [/^শেষ/, 25]]

function dateIn(words: string[], today: string): string | null {
  // Not planted yet.
  if (words.some((w) => /^(পরে|আগামী|সামনে)$/.test(w))) return null

  const month = words.findIndex((w) => MONTHS.some((m) => m.test(w)))
  if (month >= 0) {
    const m = MONTHS.findIndex((r) => r.test(words[month])) + 1
    // "১৫ নভেম্বর", or "নভেম্বর মাসের ১৫ তারিখ".
    const day = numberOf(words[month - 1]) ?? words.slice(month + 1, month + 3).map(numberOf).find((n) => n !== null) ?? PART_OF_MONTH.find(([r]) => words.some((w) => r.test(w)))?.[1]
    if (!day || !Number.isInteger(day)) return null
    const year = Number(today.slice(0, 4))
    const on = (y: number) => `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    const exists = (iso: string) => new Date(`${iso}T00:00:00Z`).toJSON()?.slice(0, 10) === iso
    // The last one that has been.
    const iso = on(year) <= today ? on(year) : on(year - 1)
    return exists(iso) ? iso : null
  }

  const unit = words.findIndex((w) => /^(দিন|সপ্তাহ|হপ্তা|মাস)/.test(w))
  if (unit >= 0) {
    const half = words[unit - 2] === nfc('সাড়ে') ? 0.5 : 0
    const said = numberOf(words[unit - 1])
    // "মাসখানেক আগে", "গত সপ্তাহে"
    const n = said !== null ? said + half : /খানেক/.test(words[unit]) || words[unit - 1] === 'গত' ? 1 : null
    if (n === null) return null
    if (words[unit].startsWith('দিন')) return addDays(today, -Math.round(n))
    if (words[unit].startsWith('মাস')) return Number.isInteger(n) ? addMonths(today, -n) : addDays(today, -Math.round(n * 30))
    return addDays(today, -Math.round(n * 7))
  }

  if (words.some((w) => /^আজ(কে|ই)?$/.test(w))) return today
  if (words.some((w) => /^(গত)?কাল(কে|ই)?$/.test(w))) return addDays(today, -1)
  if (words.some((w) => /^(গত)?পরশু/.test(w))) return addDays(today, -2)
  return null
}

export function plantingIn(heard: string, today: string): SaidField {
  const words = nfc(fromBnDigits(heard)).toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean)
  const crops = namedCrops(heard)
  const boro = words.some((w) => w.startsWith('বোরো'))
  const aman = words.some((w) => w.startsWith('আমন') && !w.startsWith('আমন্ত্রণ'))
  const season = crops.length !== 1 ? null : crops[0] !== 'paddy' ? seasonsOf(crops[0])[0] : boro !== aman ? (boro ? 'boro' : 'aman') : paddySeasonFor(today)
  const date = dateIn(words, today)
  const days = date ? daysBetween(date, today) : -1
  return { season, date: days >= 0 && days <= 400 ? date : null }
}
