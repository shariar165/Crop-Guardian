// What a farmer's spoken answer to a yes/no question means. Only a plain answer counts: "yes" can confirm a
// disease, so anything mixed or unclear is null, and the app asks again.
export type Reply = 'yes' | 'no' | 'unsure'

const YES = new Set('হ্যাঁ হ্যা হাঁ হা হ হুম হুঁ হু হয় হে জি জ্বি জ্বী জী আছে আছেতো আছেই এটাই এইটাই এইডাই ঠিক অবশ্যই ইয়েস yes'.normalize('NFC').split(' '))
const NO = new Set('না নাহ নাহ্ নাই নেই নাইতো নেইতো নাতো নাইকা নাইক্কা নো no'.normalize('NFC').split(' '))
// Said to be polite, before a yes or a no alike: "জি না" is a no.
const POLITE = new Set('জি জ্বি জ্বী জী'.normalize('NFC').split(' '))

// Before the plain words, because each of these has a "না" or a "হয়" in it. Not having looked, or only
// thinking so, is not an answer either.
const UNSURE = [
  /জানি ?(না|নে|নাই)/,
  /জানা নাই|জানা নেই/,
  /বুঝ\S* ?(পার\S* )?(না|নে|নাই)(?!\S)/,
  /(বলতে|কইতে|দেখতে|চিনতে|ধরতে) পার\S* ?(না|নে|নাই)(?!\S)/,
  /নিশ্চিত (না|নই|নয়)/,
  /দেখি ?(নাই|নি)(?!\S)/,
  /মনে (হয়|হচ্ছে|হইতেছে|নাই|নেই)/,
  /হতে পারে|হইতে পারে|হয়তো|হয়ত/,
  /সন্দেহ/,
]

export function replyIn(heard: string): Reply | null {
  const text = heard
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (UNSURE.some((r) => r.test(text))) return 'unsure'
  const words = text.split(' ')
  const no = words.some((w) => NO.has(w))
  const yes = words.filter((w) => YES.has(w))
  if (no) return yes.every((w) => POLITE.has(w)) ? 'no' : null
  return yes.length ? 'yes' : null
}
