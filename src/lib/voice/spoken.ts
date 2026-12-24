// Written Bengali as it is said: digits, ranges, units and Latin words in full. Every voice (recorded,
// from the server, or the phone's own) reads this text, because numbers and symbols are what Bengali
// voices get wrong most. The screens keep the short written form.
import { fromBnDigits } from '@/lib/bn'

const TO_99 = (
  'শূন্য এক দুই তিন চার পাঁচ ছয় সাত আট নয় দশ এগারো বারো তেরো চৌদ্দ পনেরো ষোলো সতেরো আঠারো উনিশ ' +
  'বিশ একুশ বাইশ তেইশ চব্বিশ পঁচিশ ছাব্বিশ সাতাশ আটাশ ঊনত্রিশ ত্রিশ একত্রিশ বত্রিশ তেত্রিশ চৌত্রিশ পঁয়ত্রিশ ছত্রিশ সাঁইত্রিশ আটত্রিশ ঊনচল্লিশ ' +
  'চল্লিশ একচল্লিশ বিয়াল্লিশ তেতাল্লিশ চুয়াল্লিশ পঁয়তাল্লিশ ছেচল্লিশ সাতচল্লিশ আটচল্লিশ ঊনপঞ্চাশ পঞ্চাশ একান্ন বাহান্ন তিপ্পান্ন চুয়ান্ন পঞ্চান্ন ছাপ্পান্ন সাতান্ন আটান্ন ঊনষাট ' +
  'ষাট একষট্টি বাষট্টি তেষট্টি চৌষট্টি পঁয়ষট্টি ছেষট্টি সাতষট্টি আটষট্টি ঊনসত্তর সত্তর একাত্তর বাহাত্তর তিয়াত্তর চুয়াত্তর পঁচাত্তর ছিয়াত্তর সাতাত্তর আটাত্তর ঊনআশি ' +
  'আশি একাশি বিরাশি তিরাশি চুরাশি পঁচাশি ছিয়াশি সাতাশি আটাশি ঊননব্বই নব্বই একানব্বই বিরানব্বই তিরানব্বই চুরানব্বই পঁচানব্বই ছিয়ানব্বই সাতানব্বই আটানব্বই নিরানব্বই'
).split(' ')

/** 0 to 99,99,99,999 in words: 1250 → "এক হাজার দুইশ পঞ্চাশ". */
export function numberWords(n: number): string {
  if (n < 100) return TO_99[n]
  const parts: string[] = []
  const take = (size: number, word: string) => {
    if (n >= size) parts.push(`${numberWords(Math.floor(n / size))} ${word}`)
    n %= size
  }
  take(10_000_000, 'কোটি')
  take(100_000, 'লাখ')
  take(1000, 'হাজার')
  if (n >= 100) parts.push(`${TO_99[Math.floor(n / 100)]}শ`)
  if (n % 100) parts.push(TO_99[n % 100])
  return parts.join(' ')
}

const digitByDigit = (digits: string) => [...digits].map((d) => TO_99[Number(d)]).join(' ')

// "১,২৫০" and "০.৫" as one number. A leading zero, or more digits than any amount here has, is a phone
// number: said digit by digit.
function sayNumber(written: string): string {
  const [whole, fraction] = fromBnDigits(written).replace(/,/g, '').split('.')
  const said = (whole.length > 1 && whole.startsWith('0')) || whole.length > 8 ? digitByDigit(whole) : numberWords(Number(whole))
  return fraction ? `${said} দশমিক ${digitByDigit(fraction)}` : said
}

const NUMBER = '[০-৯0-9]+(?:,[০-৯0-9]{2,3})*(?:\\.[০-৯0-9]+)?'

// Latin words and short forms that the app's texts use, as a farmer hears them. voice/lines.test.ts fails
// when a fixed line has a Latin word that isn't here.
const LATIN: Record<string, string> = {
  SMS: 'এসএমএস',
  WhatsApp: 'হোয়াটসঅ্যাপ',
  Google: 'গুগল',
  Chrome: 'ক্রোম',
  // The phone's own menus, in the steps to install a Bengali voice.
  'Text-to-speech': 'টেক্সট টু স্পিচ',
  'Speech Services by Google': 'স্পিচ সার্ভিসেস বাই গুগল',
  'Install voice data': 'ইনস্টল ভয়েস ডেটা',
  'Language & input': 'ল্যাঙ্গুয়েজ অ্যান্ড ইনপুট',
  'General management': 'জেনারেল ম্যানেজমেন্ট',
  System: 'সিস্টেম',
  // The mark on a fall armyworm's head.
  Y: 'ওয়াই',
}

// Longest first, so a name isn't cut by a shorter one inside it.
const LATIN_NAMES = new RegExp(`\\b(?:${Object.keys(LATIN).sort((a, b) => b.length - a.length).join('|')})\\b`, 'g')

export function spoken(text: string): string {
  return (
    text
      .replace(LATIN_NAMES, (w) => LATIN[w])
      .replace(/⚙/g, 'চাকা চিহ্ন')
      // «শুনুন» is the name of a button: the quotes are for the eye. Brackets are a pause.
      .replace(/[«»‘’“”"]/g, '')
      .replace(/\s*\)\s*(?=[।?!]|$)/g, '')
      .replace(/\s*[()]\s*/g, ', ')
      .replace(/\s*\+\s*/g, ' আর ')
      .replace(/°\s*সে\.?/g, ' ডিগ্রি সেলসিয়াস')
      .replace(new RegExp(`(${NUMBER})\\s*%`, 'g'), '$1 শতাংশ')
      .replace(new RegExp(`৳\\s*(${NUMBER})`, 'g'), '$1 টাকা')
      // A range, "৫–৭ দিন": also with a hyphen, which between numbers means the same.
      .replace(new RegExp(`(${NUMBER})\\s*[–-]\\s*(?=${NUMBER})`, 'g'), '$1 থেকে ')
      // Elsewhere a long dash is a pause.
      .replace(/\s*[—–]\s*/g, ', ')
      .replace(/\s*→\s*/g, ', তারপর ')
      .replace(/\s*\/\s*/g, ' বা ')
      .replace(new RegExp(NUMBER, 'g'), sayNumber)
      // An ending written after a hyphen is said as part of the word: "শতাংশ-এর" is শতাংশের. Any other
      // hyphen joins two words that are said together.
      .replace(/([\u0995-\u09B9\u09BC\u09CE\u09DC-\u09DF])-এ(র?)(?![\u0980-\u09FF])/g, '$1ে$2')
      .replace(/-/g, ' ')
      .replace(/\s+([,।?!:;])/g, '$1')
      .replace(/([,;:])(?:\s*[,;:])+/g, '$1')
      // A pause right before the end of the sentence is just its end.
      .replace(/[,;:]\s*(?=[।?!])/g, '')
      .replace(/^[\s,;:]+/, '')
      .replace(/\s+/g, ' ')
      .trim()
  )
}
