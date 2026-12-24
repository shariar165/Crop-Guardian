// Which crop a farmer's words name, typed or spoken. Apart from kb.ts, so the phone can use it without
// loading the whole knowledge base.
import { CROP_IDS, type CropId } from '@/lib/crops'
import { wordsOf } from './tokens'

// The endings a crop word takes in a question (আলুর, আলুতে, ধানের, ধানে, শীষে, হিমাগারে), and a few
// compounds (ধানক্ষেত, আলুচাষ). Nothing else, so a word only counts whole: প্রধান, সমাধান and
// আমন্ত্রণ aren't paddy, and once mango joins, আমার and আমি won't be mango.
const ENDINGS = new Set(
  ['', 'র', 'ের', 'এর', 'ে', 'তে', 'য়', 'কে', 'টা', 'টি', 'ও', 'ই', 'সহ', 'গুলো', 'গুলোর', 'গুলোতে', 'চাষ', 'চাষে', 'চাষের', 'ক্ষেত', 'ক্ষেতে', 'ক্ষেতের', 'গাছ', 'গাছে', 'গাছের', 's'].map((e) =>
    e.normalize('NFC'),
  ),
)
const cropWord = (stems: string[]) => {
  const list = stems.map((s) => s.normalize('NFC'))
  return (word: string) => list.some((s) => word.startsWith(s) && ENDINGS.has(word.slice(s.length)))
}

// The crop's name and things only that crop has.
const CROP_WORD: Record<CropId, (word: string) => boolean> = {
  potato: cropWord(['আলু', 'ধসা', 'হিমাগার', 'potato', 'potatoe']),
  paddy: cropWord(['ধান', 'বোরো', 'আমন', 'ব্লাস্ট', 'টুংরো', 'শীষ', 'paddy', 'rice']),
  // বেগুনি (purple) takes no listed ending, so a purple spot names no crop.
  brinjal: cropWord(['বেগুন', 'ফোমপসিস', 'brinjal', 'eggplant', 'aubergine']),
  // ভূট্টা is a common spelling. Not মোচা: it is also the banana flower.
  maize: cropWord(['ভুট্টা', 'ভূট্টা', 'আর্মিওয়ার্ম', 'maize', 'corn']),
  // আম takes only the listed endings, so আমার, আমি, আমরা and আমন aren't mango.
  mango: cropWord(['আম', 'আমবাগান', 'mango', 'mangoe']),
}

export const namedCrops = (text: string): CropId[] => {
  const words = wordsOf(text)
  return CROP_IDS.filter((c) => words.some((w) => CROP_WORD[c](w)))
}
