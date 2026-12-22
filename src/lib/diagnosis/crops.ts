// What the leaf-photo diagnosis needs per crop: the exported model's config, the two photos it asks
// for, and how honest its results can be. The weather side of each crop lives in src/lib/crops.ts.
import type { CropId } from '@/lib/crops'
import { LEAF_LIMITS, type LeafLimits } from '@/lib/imageQuality'

export type PhotoStep = {
  // The camera's instruction, and the line under it.
  title: string
  sub: string
  // Under the shutter, while this photo is being taken.
  counter: string
  // This photo in "কেন মনে হলো?" and the officer's summary.
  name: string
  // "In this photo", when the two photos disagree: "উপরের ছবিতে …, নিচেরটায় …".
  inPhoto: string
}

export type PhotoCropSpec = {
  configUrl: string
  // The classes the exported config must have (without "other") and their Bengali names, which the
  // config must match (tested). Advice and questions are written for these, and the officer's list
  // reads them, so a crop's cases can be shown on the server without its config.
  labelsBn: Record<string, string>
  photos: { top: PhotoStep; under: PhotoStep }
  // What the photos are of, in the possessive: "পাতার" (ছবি).
  subjectOfBn: string
  // Where the thresholds were checked: shown on every result.
  validation: string
  // The weather risk shown next to a result, e.g. "ধসার আবহাওয়া-ঝুঁকি"; null for a crop without a
  // weather rule, whose result shows no weather line.
  riskLabel: string | null
  // The camera's green-share limits: below `absent` there is no leaf in the frame, below `near` it
  // asks to come closer. { absent: 0, near: 0 } skips both, keeping the light and focus checks.
  leaf: LeafLimits
  // Whether a disease the photos are sure of must be confirmed by the farmer before it is shown: the
  // farmer answers "yes" to its hallmark question (`confirms` in questions.ts), or the result is
  // "can't identify" with the officer. Decided per crop from its own leave-one-dataset-out and field
  // numbers. A healthy result is never held back.
  confirmDiseases: boolean
  // Classes kept out of the area reports and their SMS (reportableClasses): one with no Bangladeshi
  // record yet, whose result sends the farmer to the officer instead.
  unreported?: string[]
}

export const PHOTO_SPECS: Record<CropId, PhotoCropSpec> = {
  potato: {
    configUrl: '/model/crop_guardian_config.json',
    labelsBn: { early_blight: 'আগাম ধসা', healthy: 'সুস্থ', late_blight: 'নাবি ধসা' },
    photos: {
      top: { title: 'পাতার উপরের দিকটা তুলুন', sub: 'পুরো পাতা ফ্রেমের ভেতরে রাখুন', counter: 'পাতার উপরের দিক', name: 'পাতার উপরের দিক', inPhoto: 'উপরের ছবিতে' },
      under: { title: 'এবার পাতার নিচের দিকটা তুলুন', sub: 'দাগ চিনতে নিচের দিকটা জরুরি', counter: 'উপরের দিক তোলা হয়েছে', name: 'নিচের দিক', inPhoto: 'নিচেরটায়' },
    },
    subjectOfBn: 'পাতার',
    validation: 'পরীক্ষামূলক: ইন্দোনেশিয়ার মাঠের ছবিতে যাচাই করা',
    riskLabel: 'ধসার আবহাওয়া-ঝুঁকি',
    leaf: LEAF_LIMITS,
    // On 67 BARI photos (docs/field-photo-test.md) 2 of 18 confident answers were right, and 9 of 45
    // unseen diseases (mostly leaf roll) were called late blight with confidence; in the field a
    // healthy leaf with rolled edges came out late blight. Until v3, the farmer's eyes decide.
    confirmDiseases: true,
  },
  paddy: {
    configUrl: '/model/paddy/crop_guardian_paddy_config.json',
    labelsBn: {
      bacterial_leaf_blight: 'পাতা পোড়া',
      blast: 'ব্লাস্ট',
      brown_spot: 'বাদামি দাগ',
      healthy: 'সুস্থ',
      sheath_blight: 'খোল পোড়া',
      tungro: 'টুংরো',
    },
    // The training photos are single leaves (or sheaths) from the top, so the second photo is
    // another affected leaf, not the underside.
    photos: {
      top: { title: 'দাগওয়ালা পাতাটা কাছ থেকে তুলুন', sub: 'দাগ পাতায় বা খোলে থাকলে সেটাই ফ্রেমে রাখুন', counter: 'প্রথম পাতা', name: 'প্রথম পাতা', inPhoto: 'প্রথম ছবিতে' },
      under: { title: 'এবার আরেকটা আক্রান্ত পাতা তুলুন', sub: 'অন্য গোছা থেকে নিলে ভালো', counter: 'প্রথম পাতা তোলা হয়েছে', name: 'দ্বিতীয় পাতা', inPhoto: 'দ্বিতীয়টায়' },
    },
    subjectOfBn: 'পাতার',
    // Leave-one-dataset-out accuracy is 9–37% (docs/model-card-paddy.md): photos from a new area
    // may well be misread, so the badge says so instead of claiming it was checked.
    validation: 'পরীক্ষামূলক: নতুন এলাকার ছবিতে এখনো নির্ভরযোগ্য নয়',
    riskLabel: 'ব্লাস্টের আবহাওয়া-ঝুঁকি (পরীক্ষামূলক)',
    // A rice leaf is a narrow blade: close up it still fills a tenth of the frame (the narrow brown
    // spot parity photos are 0.10–0.16), so potato's 0.25 would always say "come closer".
    leaf: { absent: LEAF_LIMITS.absent, near: 0.08 },
    // Kept as it was for now; docs/quantity-plan.md says when this turns true.
    confirmDiseases: false,
  },
  brinjal: {
    configUrl: '/model/brinjal/crop_guardian_brinjal_config.json',
    labelsBn: {
      alternaria_leaf_spot: 'অলটারনারিয়া পাতার দাগ',
      cercospora_leaf_spot: 'সারকোস্পোরা পাতার দাগ',
      healthy: 'সুস্থ',
      mosaic_virus: 'মোজাইক ভাইরাস',
      phomopsis_blight: 'ফোমপসিস ব্লাইট',
      powdery_mildew: 'পাউডারি মিলডিউ',
      shoot_fruit_borer: 'ডগা ও ফল ছিদ্রকারী পোকা',
    },
    // The training photos are single leaves or fruits, and the borer is seen on fruit and shoots,
    // so both photos are of whatever is affected.
    photos: {
      top: { title: 'দাগওয়ালা পাতা বা ফুটো হওয়া ফল/ডগা কাছ থেকে তুলুন', sub: 'যেটায় দাগ বা ফুটো, সেটাই ফ্রেমে রাখুন', counter: 'প্রথম ছবি', name: 'প্রথম ছবি', inPhoto: 'প্রথম ছবিতে' },
      under: { title: 'এবার আরেকটা আক্রান্ত পাতা, ফল বা ডগা তুলুন', sub: 'অন্য গাছ থেকে নিলে ভালো', counter: 'প্রথম ছবি তোলা হয়েছে', name: 'দ্বিতীয় ছবি', inPhoto: 'দ্বিতীয়টায়' },
    },
    subjectOfBn: 'পাতা, ডগা বা ফলের',
    // Leave-one-dataset-out accuracy is 23–83% (docs/model-card-brinjal.md).
    validation: 'পরীক্ষামূলক: নতুন এলাকার ছবিতে এখনো নির্ভরযোগ্য নয়',
    riskLabel: null,
    // A brinjal fruit is purple and the borer is judged on fruit and shoots, so the green share says
    // nothing about distance or presence: only light and focus are checked.
    leaf: { absent: 0, near: 0 },
    // Up to 37% of answers on a never-seen dataset were confident and wrong, and the unseen
    // verticillium wilt came out confidently as phomopsis blight 128 of 160 times.
    confirmDiseases: true,
  },
  maize: {
    configUrl: '/model/maize/crop_guardian_maize_config.json',
    labelsBn: {
      bacterial_leaf_streak: 'ব্যাকটেরিয়াজনিত পাতার রেখা',
      common_rust: 'মরিচা রোগ',
      fall_armyworm: 'ফল আর্মিওয়ার্ম',
      gray_leaf_spot: 'পাতার ধূসর দাগ',
      healthy: 'সুস্থ',
      leaf_blight: 'পাতা ঝলসানো',
    },
    // The training photos are single leaves from the top, and armyworm damage shows on the leaves
    // and in the whorl, so the second photo is another affected leaf.
    photos: {
      top: { title: 'দাগ বা খাওয়া পাতাটা কাছ থেকে তুলুন', sub: 'দাগ বা ফুটো যেখানে, সেটাই ফ্রেমে রাখুন', counter: 'প্রথম পাতা', name: 'প্রথম পাতা', inPhoto: 'প্রথম ছবিতে' },
      under: { title: 'এবার আরেকটা আক্রান্ত পাতা তুলুন', sub: 'অন্য গাছ থেকে নিলে ভালো', counter: 'প্রথম পাতা তোলা হয়েছে', name: 'দ্বিতীয় পাতা', inPhoto: 'দ্বিতীয়টায়' },
    },
    subjectOfBn: 'পাতার',
    // Leave-one-dataset-out accuracy is 23–45% (docs/model-card-maize.md).
    validation: 'পরীক্ষামূলক: নতুন এলাকার ছবিতে এখনো নির্ভরযোগ্য নয়',
    riskLabel: null,
    // All 12 parity photos pass potato's limits (a maize leaf is broad and green close up).
    leaf: LEAF_LIMITS,
    // On a never-seen dataset up to 24% of answers were confident and wrong, and 14 of 89 photos of
    // the unseen chlorotic mottle virus came out confidently healthy.
    confirmDiseases: true,
    // No Bangladeshi record of bacterial leaf streak was found; BWMRI has to confirm it first.
    unreported: ['bacterial_leaf_streak'],
  },
  mango: {
    configUrl: '/model/mango/crop_guardian_mango_config.json',
    labelsBn: {
      anthracnose: 'অ্যানথ্রাকনোজ',
      bacterial_canker: 'ব্যাকটেরিয়াল ক্যাংকার',
      die_back: 'আগা মরা',
      gall_midge: 'গল মাছি',
      healthy: 'সুস্থ',
      powdery_mildew: 'পাউডারি মিলডিউ',
    },
    // Every training photo is a leaf picked off and laid on white or pale paper, so the camera asks
    // for that: a leaf on the tree, against other leaves, is a photo the model never saw.
    photos: {
      top: { title: 'দাগওয়ালা পাতাটা ছিঁড়ে কাছ থেকে তুলুন', sub: 'পারলে হালকা রঙের কাগজের ওপর রেখে তুলুন', counter: 'প্রথম পাতা', name: 'প্রথম পাতা', inPhoto: 'প্রথম ছবিতে' },
      under: { title: 'এবার আরেকটা আক্রান্ত পাতা তুলুন', sub: 'অন্য ডাল থেকে নিলে ভালো', counter: 'প্রথম পাতা তোলা হয়েছে', name: 'দ্বিতীয় পাতা', inPhoto: 'দ্বিতীয়টায়' },
    },
    subjectOfBn: 'পাতার',
    // Leave-one-dataset-out accuracy is 61–72% (docs/model-card-mango.md).
    validation: 'পরীক্ষামূলক: নতুন এলাকার ছবিতে এখনো নির্ভরযোগ্য নয়',
    riskLabel: null,
    // A mango leaf is long and narrow: the healthy parity photos fill 0.23–0.28 of the frame, so
    // potato's 0.25 would ask half of them to come closer.
    leaf: { absent: LEAF_LIMITS.absent, near: 0.2 },
    // Up to 12% of answers on a never-seen dataset were confident and wrong, and the unseen sooty
    // mould was no better than chance for p_other (AUROC 0.50): 59 of 492 came out powdery mildew.
    confirmDiseases: true,
  },
}

// Crops whose model and config are in public/model. Add a crop once the training notebook's export
// is in place; the tests check the files, the classes, the advice and the questions.
export const PHOTO_CROPS: CropId[] = ['potato', 'paddy', 'brinjal', 'maize', 'mango']

export const canDiagnose = (crop: CropId) => PHOTO_CROPS.includes(crop)

// Diagnoses saved before paddy were all potato.
export const cropOfRecord = (record: { crop?: CropId }): CropId => record.crop ?? 'potato'

export const configUrlOf = (crop: CropId) => PHOTO_SPECS[crop].configUrl
export const leafLimitsOf = (crop: CropId) => PHOTO_SPECS[crop].leaf

// A class the photos alone may not name on this crop: a disease, when the crop needs confirming.
export const mustConfirm = (crop: CropId, id: string) => PHOTO_SPECS[crop].confirmDiseases && id !== 'healthy'

export const classesOf = (crop: CropId) => Object.keys(PHOTO_SPECS[crop].labelsBn)

// The classes a farmer can add to the area reports (src/lib/reports.ts): every class of a crop the
// camera can diagnose, except a healthy leaf and the crop's `unreported`. A new crop's classes join
// when its model lands.
export const reportableClasses = (crop: CropId): string[] =>
  canDiagnose(crop)
    ? classesOf(crop).filter((id) => id !== 'healthy' && !(PHOTO_SPECS[crop].unreported ?? []).includes(id))
    : []
