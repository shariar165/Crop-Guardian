// Fixed advice for each class a crop's model can name. Doses are never given here: always the label's,
// or the agriculture officer's. The text should be reviewed by an agronomist before field use.
import type { CropId } from '@/lib/crops'

export type Source = { label: string; href: string }

export type ClassContent = {
  en: string
  // What the farmer can see on the leaf.
  sign: string
  // Shown under the name: urgent for disease, reassuring for a healthy leaf.
  banner: { text: string; tone: 'danger' | 'watch' | 'ok' }
  steps: string[]
  // Steps that destroy plants or leaves (pull up, bury): shown before `steps`, and only once the
  // farmer has confirmed the class by its hallmark (`Final.confirmed`). Never on the model's word.
  confirmedSteps?: string[]
  // After the farmer didn't confirm this class ("no" or "জানি না" to its hallmark question): what to
  // look for next, under "can't identify". It doesn't name the class: the farmer never saw it named.
  notConfirmed?: string[]
  // Where the steps come from, when not the crop's usual source.
  source?: Source
  // The crop and class in a few words for the area-report SMS (src/lib/reports.ts), e.g. «ধানে
  // ব্লাস্ট». Every reportable class has one, short enough for one SMS (tested). None for healthy.
  smsName?: string
  // Advice with no Bangladeshi source yet, to check with BARI or an agronomist: its source line says
  // so (TO_CHECK) instead of naming one.
  toCheck?: true
  // An insect, not a disease: /docs marks it so.
  pest?: true
}

const RECHECK = '৫–৭ দিন পর আবার পাতার ছবি তুলুন'
const LABEL = 'মাত্রা: বোতলের লেবেল অনুযায়ী'
const SPRAY = `অনুমোদিত ছত্রাকনাশক স্প্রে করুন। কোন ওষুধ দেবেন, উপসহকারী কৃষি কর্মকর্তার কাছে জেনে নিন। ${LABEL}`

const POTATO: Record<string, ClassContent> = {
  late_blight: {
    smsName: 'আলুতে নাবি ধসা',
    en: 'Late blight',
    sign: 'পানিভেজা বাদামি দাগ, কিনারায় ফ্যাকাশে বলয়',
    banner: { text: 'দ্রুত ছড়ায় — আজই ব্যবস্থা নিন', tone: 'danger' },
    confirmedSteps: ['আক্রান্ত পাতা ও গাছ তুলে মাটিতে পুঁতে ফেলুন'],
    steps: [SPRAY, RECHECK],
    // The white growth shows best in the damp early morning.
    notConfirmed: [
      'কাল ভোরে আবার পাতা উল্টে দেখুন: কোনো দাগের কিনারায় সাদা তুলার মতো আস্তরণ দেখলে আবার ছবি তুলুন',
      'দাগ ছড়াতে থাকলে আজই কৃষি কর্মকর্তাকে দেখান',
    ],
  },
  early_blight: {
    smsName: 'আলুতে আগাম ধসা',
    en: 'Early blight',
    sign: 'গোল দাগের ভেতর চাকতির মতো রিং',
    banner: { text: 'নিচের পাতা থেকে ওপরে ছড়ায় — এ সপ্তাহেই ব্যবস্থা নিন', tone: 'watch' },
    confirmedSteps: ['দাগওয়ালা নিচের পাতা তুলে মাটিতে পুঁতে ফেলুন'],
    steps: [SPRAY, RECHECK],
  },
  healthy: {
    en: 'Healthy',
    sign: 'দাগ নেই, পাতা সবুজ ও সতেজ',
    banner: { text: 'এই পাতায় রোগের লক্ষণ নেই', tone: 'ok' },
    steps: ['অন্য গাছের পাতাও দেখুন', 'হোমে রোজ আবহাওয়ার ঝুঁকি দেখুন', 'নতুন দাগ দেখলে বা ৫–৭ দিন পর আবার ছবি তুলুন'],
  },
}

// BRRI's plant pathology division, "ব্লাস্ট রোগ দমনে জরুরী সতর্কবার্তা", 19 March 2023: blast and BLB.
const BRRI_ALERT: Source = {
  label: 'সূত্র: ব্রি উদ্ভিদ রোগতত্ত্ব বিভাগ, ব্লাস্ট ও পাতাপোড়া সতর্কবার্তা (২০২৩)',
  href: 'https://brri.portal.gov.bd/sites/default/files/files/brri.portal.gov.bd/news/245bba32_a089_4da8_9845_d9afcddf455f/2023-04-05-05-24-b9fb45272dcf3a51acb0e89254944725.pdf',
}
// Rice Doctor fact sheets (Lucid, with IRRI) for the diseases the BRRI alert doesn't cover.
const RICE_DOCTOR = (page: string): Source => ({
  label: 'সূত্র: Rice Doctor ফ্যাক্টশিট (IRRI-র সহযোগী)',
  href: `https://keyserver.lucidcentral.org/key-server/data/0e090d01-0209-460e-810c-0d060708030c/media/Html/${page}.htm`,
})

const PADDY: Record<string, ClassContent> = {
  blast: {
    smsName: 'ধানে ব্লাস্ট',
    en: 'Blast',
    sign: 'চোখের মতো লম্বাটে দাগ, দুই মাথা সরু, মাঝখানটা ছাই রঙের',
    banner: { text: 'মেঘলা-বৃষ্টিতে দ্রুত ছড়ায় — আজই ব্যবস্থা নিন', tone: 'danger' },
    steps: [
      `ট্রাইসাইক্লাজোল বা স্ট্রোবিলুরিন গ্রুপের ছত্রাকনাশক স্প্রে করুন, ৭–১০ দিন পর আরেকবার। ${LABEL}`,
      'শীষ বের হওয়ার সময় হলে তখনও একইভাবে স্প্রে করুন, যেন শীষ ব্লাস্ট না হয়',
      'বৃষ্টি দেখে স্প্রে করুন, যেন ওষুধ ধুয়ে না যায়',
    ],
    source: BRRI_ALERT,
  },
  bacterial_leaf_blight: {
    smsName: 'ধানে পাতা পোড়া',
    en: 'Bacterial leaf blight',
    sign: 'পাতার আগা থেকে কিনারা ধরে হলুদ-সাদাটে হয়ে খড়ের মতো শুকায়',
    banner: { text: 'ঝড়-বৃষ্টির পর বাড়ে — এ সপ্তাহেই ব্যবস্থা নিন', tone: 'watch' },
    steps: [
      'এখন ইউরিয়া সার দেবেন না',
      'ঝড়-বৃষ্টি থামলে পটাশ সার ও জিপসাম দিন। মাত্রা: কৃষি কর্মকর্তার পরামর্শে',
      'বেশি ছড়ালে কৃষি কর্মকর্তাকে দেখান: পটাশ, জিপসাম ও দস্তা গুলে স্প্রে করা যায়',
      RECHECK,
    ],
    source: BRRI_ALERT,
  },
  brown_spot: {
    smsName: 'ধানে বাদামি দাগ',
    en: 'Brown spot',
    sign: 'গোল বা ডিমের মতো বাদামি দাগ, মাঝখানটা হালকা, কিনারা লালচে বাদামি',
    banner: { text: 'দুর্বল মাটিতে বাড়ে — সার ঠিক করুন', tone: 'watch' },
    steps: [
      'কৃষি কর্মকর্তার কাছে মাটি পরীক্ষা করিয়ে যে সার কম, তা দিন',
      'পরের বার বীজ শোধন করে বুনুন (গরম পানিতে, বা ছত্রাকনাশকে লেবেল অনুযায়ী)',
      RECHECK,
    ],
    source: RICE_DOCTOR('Brown_spot'),
  },
  sheath_blight: {
    smsName: 'ধানে খোল পোড়া',
    en: 'Sheath blight',
    sign: 'গোড়ার খোলে পানির ঠিক ওপরে ধূসর-সবুজ ডিমের মতো ছোপ, ওপরে ছড়ায়',
    banner: { text: 'ঘন, ভেজা জমিতে ছড়ায় — এ সপ্তাহেই ব্যবস্থা নিন', tone: 'watch' },
    steps: [
      'ইউরিয়া বেশি দেবেন না, পরিমিত দিন',
      'জমি ও আইলের আগাছা পরিষ্কার করুন',
      'পরের বার চারা একটু ফাঁকা করে লাগান, যেন গোড়ায় বাতাস চলে',
      RECHECK,
    ],
    source: RICE_DOCTOR('Sheath_blight'),
  },
  tungro: {
    smsName: 'ধানে টুংরো',
    en: 'Tungro',
    sign: 'গাছ খাটো, কুশি কম, পাতা আগা থেকে কমলা-হলুদ',
    // Yellowing alone looks like a nitrogen or zinc shortage; Rice Doctor warns sight alone is unreliable.
    banner: { text: 'সার কম হলেও এমন দেখায় — কর্মকর্তাকে দেখিয়ে নিশ্চিত হোন', tone: 'watch' },
    steps: [
      'হলুদ দেখে শুধু ইউরিয়া দেবেন না, আগে কৃষি কর্মকর্তাকে দেখান',
      'জমিতে সবুজ পাতাফড়িং আছে কি না দেখুন: এরাই রোগ ছড়ায়',
      'ধান কাটার পরই নাড়া চাষ দিয়ে মাটিতে মিশিয়ে দিন',
      'পরের বার পাশের জমির সাথে একই সময়ে, দেরি না করে রোপণ করুন',
    ],
    source: RICE_DOCTOR('Tungro'),
  },
  healthy: {
    en: 'Healthy',
    sign: 'দাগ নেই, পাতা সবুজ ও সতেজ',
    banner: { text: 'এই পাতায় রোগের লক্ষণ নেই', tone: 'ok' },
    steps: ['অন্য গোছার পাতাও দেখুন', 'হোমে রোজ আবহাওয়ার ঝুঁকি দেখুন', 'নতুন দাগ দেখলে বা ৫–৭ দিন পর আবার ছবি তুলুন'],
  },
}

// The fruit and shoot borer's integrated control, worked out by BARI and AVRDC on farms in Jessore:
// Alam et al. (2003), AVRDC Technical Bulletin 28, and AVRDC's farmers' guide of the same year
// (https://assets.publishing.service.gov.uk/media/57a08d0fed915d3cfd0017b6/ipm_eggplant_borer.pdf).
const EFSB_IPM: Source = {
  label: 'সূত্র: বারি ও এভিআরডিসি, বেগুনের ডগা ও ফল ছিদ্রকারী পোকার সমন্বিত দমন (২০০৩)',
  href: 'https://assets.publishing.service.gov.uk/media/57a08cf6e5274a27b200153f/TB28.pdf',
}
// BARI plant pathology, Gazipur: Islam et al. (2020), J. Science Foundation 18(2). It compares
// fungicides by brand and dose; only the chemical group is taken from it. The weather in the steps is
// from the DAE/BAMIS brinjal fruit-rot calendars (e.g. bamis.gov.bd/res/calendars/2023/04/17/27285.pdf).
const PHOMOPSIS_STUDY: Source = {
  label: 'সূত্র: বারি উদ্ভিদ রোগতত্ত্ব বিভাগ, গাজীপুর: ফোমপসিস ব্লাইট দমন গবেষণা (২০২০)',
  href: 'https://banglajol.info/index.php/JSF/article/view/52783/37307',
}
// For advice marked toCheck: it names no source, and sends the farmer to the officer.
const TO_CHECK: Source = { label: 'সূত্র: যাচাই বাকি, কৃষি কর্মকর্তার সাথে মিলিয়ে নিন', href: 'https://dae.gov.bd' }

const RECHECK_FRUIT = '৫–৭ দিন পর আবার আক্রান্ত পাতা, ডগা বা ফলের ছবি তুলুন'
// The borer guides warn that frequent insecticide kills its natural enemies and breeds tolerance.
const SPRAY_PEST = `ঘন ঘন কীটনাশক দিলে মাকড়সা, লেডিবার্ডের মতো উপকারী পোকা মরে, আর এই পোকা ওষুধ সহ্য করতে শেখে। কীটনাশক দিতে হলে কোনটা দেবেন, উপসহকারী কৃষি কর্মকর্তার কাছে জেনে নিন। ${LABEL}`

// Drafts to read with BARI or an agronomist. The borer follows the BARI/AVRDC IPM, phomopsis the BARI
// Gazipur study; the leaf spots, powdery mildew and mosaic have no Bangladeshi source yet (toCheck).
const BRINJAL: Record<string, ClassContent> = {
  phomopsis_blight: {
    smsName: 'বেগুনে ফোমপসিস',
    en: 'Phomopsis blight',
    sign: 'পাতা বা ফলে বাদামি দাগ, দাগের ভেতর আলপিনের মাথার মতো কালো বিন্দু; ফল পচে যায়',
    banner: { text: 'ফল পচিয়ে দেয় — এ সপ্তাহেই ব্যবস্থা নিন', tone: 'danger' },
    steps: [
      `কার্বেন্ডাজিম গ্রুপের ছত্রাকনাশক স্প্রে করুন: বারির গবেষণায় এটা সবচেয়ে ভালো কাজ করেছে। কোনটা দেবেন, উপসহকারী কৃষি কর্মকর্তার কাছে জেনে নিন। ${LABEL}`,
      'গরম আর ভেজা আবহাওয়ায় রোগ বাড়ে: ফল ধরার সময় বেশি নজর রাখুন',
      RECHECK_FRUIT,
    ],
    // The unseen verticillium wilt came out as this class; a wilting plant is the officer's to see.
    notConfirmed: [
      'গাছ কি ঢলে পড়ছে, বা পাতা এক পাশ থেকে হলুদ হয়ে শুকাচ্ছে? তাহলে গাছটা কৃষি কর্মকর্তাকে দেখান',
      'দাগ বা পচা ফল বাড়তে থাকলে ২–৩ দিন পর আবার ছবি তুলুন',
    ],
    source: PHOMOPSIS_STUDY,
  },
  shoot_fruit_borer: {
    pest: true,
    smsName: 'বেগুনে ফল-পোকা',
    en: 'Shoot and fruit borer',
    sign: 'ডগার আগা নেতিয়ে ঝুলে পড়ে; ফলে ছোট ফুটো, ভেতরে পোকার বিষ্ঠা',
    banner: { text: 'ডগা থেকে ফলে যায় — আজ থেকেই ব্যবস্থা নিন', tone: 'danger' },
    confirmedSteps: [
      'নেতানো ডগা ভেতরের পোকাসহ কেটে ফেলুন, সপ্তাহে অন্তত একবার, শেষ তোলা পর্যন্ত। কাটা ডগা জমিতে ফেলবেন না: পুড়িয়ে ফেলুন বা মাটিতে পুঁতে দিন',
      'ফুটো হওয়া ফল তুলে পুড়িয়ে ফেলুন বা মাটিতে পুঁতে দিন',
      'শেষ তোলার পর পুরোনো গাছ আর শুকনো বেগুন গাছের স্তূপ পুড়িয়ে বা পুঁতে নষ্ট করুন: এর নিচের মাটিতে পোকা থাকে',
    ],
    steps: [
      'চারা লাগানোর ৩–৪ সপ্তাহ পর থেকে শেষ তোলা পর্যন্ত সেক্স ফেরোমন ফাঁদ দিন: ফাঁদ থেকে ফাঁদ ১০–১৫ মিটার দূরে, গাছের মাথার ঠিক ওপরে',
      'পাশের বেগুন চাষিদের সাথে একসাথে ডগা কাটুন ও ফাঁদ দিন: মথ এক জমি থেকে আরেক জমিতে উড়ে যায়',
      SPRAY_PEST,
      'পরের বার চারা পুরোনো বেগুন খেত বা শুকনো গাছের স্তূপ থেকে দূরে, পারলে নাইলনের জালের নিচে তুলুন',
    ],
    notConfirmed: ['কয়েক দিন ডগার আগা আর ফল দেখুন: নেতানো ডগা বা ফুটো ফল দেখলে আবার ছবি তুলুন'],
    source: EFSB_IPM,
  },
  alternaria_leaf_spot: {
    smsName: 'বেগুনে রিং-দাগ',
    en: 'Alternaria leaf spot',
    sign: 'পাতায় বাদামি দাগ, ভেতরে চাকতির মতো গোল গোল রিং',
    banner: { text: 'নিচের পাতা থেকে ওপরে ছড়ায় — এ সপ্তাহেই ব্যবস্থা নিন', tone: 'watch' },
    confirmedSteps: ['দাগওয়ালা নিচের পাতা তুলে মাটিতে পুঁতে ফেলুন'],
    steps: [SPRAY, RECHECK_FRUIT],
    toCheck: true,
  },
  cercospora_leaf_spot: {
    smsName: 'বেগুনে পাতা-দাগ',
    en: 'Cercospora leaf spot',
    sign: 'পাতায় এলোমেলো আকারের হলদে-বাদামি দাগ, পাতার নিচে দাগের ওপর ধূসর আস্তরণ',
    banner: { text: 'ভেজা আবহাওয়ায় পাতা থেকে পাতায় ছড়ায় — এ সপ্তাহেই ব্যবস্থা নিন', tone: 'watch' },
    confirmedSteps: ['দাগওয়ালা পাতা তুলে মাটিতে পুঁতে ফেলুন'],
    steps: [SPRAY, RECHECK_FRUIT],
    toCheck: true,
  },
  powdery_mildew: {
    smsName: 'বেগুনে পাউডারি',
    en: 'Powdery mildew',
    sign: 'পাতায় সাদা পাউডারের মতো গুঁড়া, আঙুলে ঘষলে উঠে আসে',
    banner: { text: 'পাতা হলুদ হয়ে ঝরে যায় — এ সপ্তাহেই ব্যবস্থা নিন', tone: 'watch' },
    confirmedSteps: ['বেশি আক্রান্ত পাতা তুলে মাটিতে পুঁতে ফেলুন'],
    steps: [SPRAY, RECHECK_FRUIT],
    toCheck: true,
  },
  mosaic_virus: {
    smsName: 'বেগুনে মোজাইক',
    en: 'Mosaic virus',
    sign: 'পাতায় হালকা ও গাঢ় সবুজের ছোপ ছোপ নকশা, পাতা কুঁচকানো ও ছোট',
    banner: { text: 'গাছ থেকে গাছে ছড়ায় — কৃষি কর্মকর্তাকে দেখান', tone: 'watch' },
    confirmedSteps: ['আক্রান্ত গাছ তুলে মাটিতে পুঁতে ফেলুন, যেন অন্য গাছে না ছড়ায়'],
    steps: [
      'পাতার নিচে জাবপোকা বা সাদা মাছির মতো ছোট পোকা আছে কি না দেখুন: এরা রোগ ছড়াতে পারে',
      'আক্রান্ত গাছ ধরার পর হাত ধুয়ে অন্য গাছ ধরুন',
      'কী করবেন, উপসহকারী কৃষি কর্মকর্তার কাছে জেনে নিন',
      RECHECK_FRUIT,
    ],
    toCheck: true,
  },
  healthy: {
    en: 'Healthy',
    sign: 'দাগ বা ফুটো নেই, পাতা সবুজ ও সতেজ',
    banner: { text: 'এই ছবিতে রোগ বা পোকার লক্ষণ নেই', tone: 'ok' },
    steps: [
      'অন্য গাছের পাতা, ডগা আর ফলও দেখুন',
      'ডগার আগা নেতিয়ে পড়লে বা ফলে ফুটো দেখলে আবার ছবি তুলুন',
      'নতুন দাগ দেখলে বা ৫–৭ দিন পর আবার ছবি তুলুন',
    ],
  },
}

// BWMRI, CIMMYT and Virginia Tech, «ভুট্টার ক্ষতিকর পোকামাকড় ও রোগবালাই এবং তাদের সমন্বিত দমন
// ব্যবস্থাপনা» (Shah et al., July 2024): fall armyworm (pp. 6–9) and leaf blight (pp. 17–18). It
// gives doses and brands; only the methods and the chemical groups are taken from it.
const MAIZE_IPM: Source = {
  label: 'সূত্র: গম ও ভুট্টা গবেষণা ইনস্টিটিউট ও সিমিট, ভুট্টার পোকা ও রোগের সমন্বিত দমন (২০২৪)',
  href: 'https://hdl.handle.net/10568/155539',
}

// The whorl, where fall armyworm feeds and hides: the rolled young leaves at the top of the plant.
const WHORL = 'গাছের মাথার পাকানো কচি পাতা'
const CHECK_WHORL = `${WHORL} ফাঁক করে দেখুন: ভেতরে পোকা বা কাঠের গুঁড়ার মতো বিষ্ঠা থাকলে আবার ছবি তুলুন`
// Yellow stripes are maize streak or a virus (the unseen chlorotic mottle virus came out healthy 14
// of 89 times), or downy mildew: none is a class the model knows.
const STRIPES_TO_OFFICER = 'পাতায় লম্বা হলুদ ডোরা বা ছোপ, বা পাতার নিচে সাদা আস্তরণ থাকলে গাছটা কৃষি কর্মকর্তাকে দেখান'

// Drafts to read with BWMRI or an agronomist. Fall armyworm and leaf blight follow the BWMRI–CIMMYT
// brochure; rust is only named there, and grey leaf spot and bacterial leaf streak aren't in it
// (toCheck). No Bangladeshi record of bacterial leaf streak was found, so it sends the farmer to the
// officer and stays out of the area reports (`unreported` in crops.ts).
const MAIZE: Record<string, ClassContent> = {
  fall_armyworm: {
    pest: true,
    smsName: 'ভুট্টায় পোকা',
    en: 'Fall armyworm',
    sign: `পাতায় জানালার মতো পাতলা স্বচ্ছ দাগ বা এলোমেলো ফুটো; ${WHORL}র ভেতর কাঠের গুঁড়ার মতো বিষ্ঠা`,
    banner: { text: 'গাছের মাথা খেয়ে ফেলে — আজ থেকেই ব্যবস্থা নিন', tone: 'danger' },
    confirmedSteps: [
      'পাতায় ডিমের গাদা আর দল বেঁধে থাকা সদ্য ফোটা ছোট পোকা হাতে তুলে মেরে ফেলুন, বা অন্তত এক ফুট গভীরে মাটিতে পুঁতে দিন',
    ],
    steps: [
      'সপ্তাহে অন্তত একবার জমি ঘুরে দেখুন। প্রতি ৫টা গাছের ১টার বেশি আক্রান্ত হলে আর দেরি করবেন না, কৃষি কর্মকর্তাকে জানান',
      'চারা গজানোর পর থেকেই জমিতে সেক্স ফেরোমন ফাঁদ দিন: ফাঁদ থেকে ফাঁদ প্রায় ৫০ মিটার দূরে',
      'আক্রান্ত জমিতে সেচ দিতে হলে প্লাবন সেচ দিন',
      'লেডিবার্ড, মাকড়সা, বোলতার মতো উপকারী পোকা বাঁচিয়ে রাখুন। জৈব বালাইনাশক (এসএফএনপিভি) পাওয়া যায় কি না, কৃষি কর্মকর্তার কাছে জেনে নিন',
      `রাসায়নিক কীটনাশক শেষ উপায়: বেশি দিন ভালো কাজ করে না, উপকারী পোকাও মারে। দিতে হলে কোনটা দেবেন, উপসহকারী কৃষি কর্মকর্তার কাছে জেনে নিন। ${LABEL}`,
      'পরের বার ভুট্টার সাথে ধনিয়া, মুলা বা ডাল জাতীয় সাথী ফসল দিন, আর পরের মৌসুমে এই জমিতে অন্য ফসল',
    ],
    notConfirmed: [`কাল সকালে ${CHECK_WHORL}`],
    source: MAIZE_IPM,
  },
  leaf_blight: {
    smsName: 'ভুট্টায় ঝলসানো',
    en: 'Leaf blight',
    sign: 'পাতায় লম্বা, চুরুটের মতো ধূসর-বাদামি দাগ, শিরা বরাবর বাড়ে; পাতা পুড়ে যাওয়ার মতো শুকায়',
    banner: { text: 'ভেজা আবহাওয়ায় পাতা থেকে পাতায় ছড়ায় — এ সপ্তাহেই ব্যবস্থা নিন', tone: 'watch' },
    confirmedSteps: ['ফসল তোলার পর আক্রান্ত গাছের অবশিষ্ট অংশ পুড়িয়ে বা মাটিতে পুঁতে নষ্ট করুন'],
    steps: [
      `অনুমোদিত ছত্রাকনাশক স্প্রে করুন (গম ও ভুট্টা গবেষণা ইনস্টিটিউট প্রোপিকোনাজল বা টেবুকোনাজল গ্রুপের কথা বলে)। কোনটা দেবেন, উপসহকারী কৃষি কর্মকর্তার কাছে জেনে নিন। ${LABEL}`,
      'জমি আগাছামুক্ত রাখুন, সুষম সার আর পরিমিত সেচ দিন',
      'পরের বার রোগ সহনশীল জাত আর রোগমুক্ত, শোধন করা বীজ নিন; একই জমিতে বারবার ভুট্টা দেবেন না',
      RECHECK,
    ],
    // Both leaf blight parity photos look more like feeding holes than cigar-shaped spots.
    notConfirmed: [CHECK_WHORL, 'দাগ বাড়তে থাকলে কৃষি কর্মকর্তাকে দেখান'],
    source: MAIZE_IPM,
  },
  common_rust: {
    smsName: 'ভুট্টায় মরিচা',
    en: 'Common rust',
    sign: 'পাতার দুই পিঠে ছোট উঁচু লালচে-বাদামি ফুসকুড়ি; আঙুলে ঘষলে মরিচার মতো গুঁড়া লাগে',
    banner: { text: 'বাতাসে ছড়ায় — এ সপ্তাহেই ব্যবস্থা নিন', tone: 'watch' },
    steps: [SPRAY, 'পরের বার রোগ সহনশীল জাতের কথা কৃষি কর্মকর্তার কাছে জেনে নিন', RECHECK],
    notConfirmed: ['দাগ বাড়তে থাকলে কৃষি কর্মকর্তাকে দেখান'],
    toCheck: true,
  },
  gray_leaf_spot: {
    smsName: 'ভুট্টায় ধূসর',
    en: 'Grey leaf spot',
    sign: 'পাতায় সরু, লম্বাটে, চারকোনা ধূসর-বাদামি দাগ, দুই শিরার মাঝে আটকে থাকে',
    banner: { text: 'গরম ভেজা আবহাওয়ায় বাড়ে — এ সপ্তাহেই ব্যবস্থা নিন', tone: 'watch' },
    confirmedSteps: ['ফসল তোলার পর আক্রান্ত গাছের অবশিষ্ট অংশ পুড়িয়ে বা মাটিতে পুঁতে নষ্ট করুন'],
    steps: [SPRAY, 'পরের বার একই জমিতে পরপর ভুট্টা না দিয়ে অন্য ফসল দিন', RECHECK],
    notConfirmed: ['দাগ বাড়তে থাকলে কৃষি কর্মকর্তাকে দেখান'],
    toCheck: true,
  },
  bacterial_leaf_streak: {
    en: 'Bacterial leaf streak',
    sign: 'দুই শিরার মাঝে সরু লম্বা হলদে-বাদামি রেখা, কিনারা ঢেউখেলানো; আলোর দিকে ধরলে রেখা দিয়ে আলো আসে',
    banner: { text: 'বাংলাদেশে এখনো নিশ্চিত নয় — কৃষি কর্মকর্তাকে দেখান', tone: 'watch' },
    steps: [
      'আক্রান্ত পাতাটা উপসহকারী কৃষি কর্মকর্তাকে দেখান: এই রোগের কোনো বাংলাদেশি নথি এখনো পাইনি, তাই তাঁর যাচাই দরকার',
      'কী করবেন, কর্মকর্তা দেখে বলবেন',
      RECHECK,
    ],
    notConfirmed: [STRIPES_TO_OFFICER],
    toCheck: true,
  },
  healthy: {
    en: 'Healthy',
    sign: 'দাগ বা খাওয়ার চিহ্ন নেই, পাতা সবুজ ও সতেজ',
    banner: { text: 'এই পাতায় রোগ বা পোকার লক্ষণ নেই', tone: 'ok' },
    steps: [CHECK_WHORL, STRIPES_TO_OFFICER, 'অন্য গাছের পাতাও দেখুন; নতুন দাগ দেখলে বা ৫–৭ দিন পর আবার ছবি তুলুন'],
  },
}

// BARI (RARS Burirhat) and BAU plant pathology: Sarker, Islam and Hossain (2016), J. Agricultural
// Science 8(1), a survey of mango nurseries in Chapai Nawabganj, Rajshahi, Dinajpur and Mymensingh
// and a spray trial at BAU. The signs are its descriptions; only the chemical groups are taken from
// its trial (by brand and dose), with BARI's earlier finding for anthracnose that it cites. It
// tested seedlings, not grown trees, so its source line says so.
const MANGO_STUDY: Source = {
  label: 'সূত্র: বারি ও বাকৃবি, আমের চারার রোগ ও দমন গবেষণা (২০১৬)',
  href: 'https://doi.org/10.5539/jas.v8n1p205',
}
const RECHECK_MANGO = '৭–১০ দিন পর নতুন পাতা দেখুন, দাগ বাড়লে আবার ছবি তুলুন'
// Sooty mould, unseen in training, came out as powdery mildew or canker 73 of 492 times; it is a
// black coating that rubs off, left by sap-sucking insects.
const SOOTY = 'পাতায় কালো ঝুলের মতো আস্তরণ, যা ঘষলে উঠে যায়? তাহলে পাতার নিচে বা কচি ডগায় রস চোষা পোকা আছে কি না দেখে কৃষি কর্মকর্তাকে দেখান'

// Drafts to read with BARI's fruit researchers or an agronomist. Anthracnose, powdery mildew and the
// die-back spray follow the BARI/BAU study; canker and gall midge have no Bangladeshi source (toCheck).
const MANGO: Record<string, ClassContent> = {
  anthracnose: {
    smsName: 'আমে এনথ্রাকনোজ',
    en: 'Anthracnose',
    sign: 'পাতার আগা বা কিনারায় এলোমেলো বাদামি-কালো দাগ; বড় হয়ে পাতা ফুটো বা ছেঁড়া-ছেঁড়া হয়, কচি পাতা ঝুলে শুকিয়ে যায়',
    banner: { text: 'কচি পাতা আর মুকুলে ছড়ায় — এ সপ্তাহেই ব্যবস্থা নিন', tone: 'watch' },
    steps: [
      `ম্যানকোজেব গ্রুপের ছত্রাকনাশক বা ট্রাইকোডার্মার জৈব ছত্রাকনাশক স্প্রে করুন: বারি আর বাকৃবির গবেষণায় এগুলো ভালো কাজ করেছে। কোনটা দেবেন, উপসহকারী কৃষি কর্মকর্তার কাছে জেনে নিন। ${LABEL}`,
      'কচি পাতায় রোগ বেশি ধরে: নতুন পাতা এলে বেশি নজর রাখুন',
      RECHECK_MANGO,
    ],
    notConfirmed: ['দাগ ছোট, কালো আর কোনাচে, চারপাশে হলুদ বলয়? তাহলে পাতাটা কৃষি কর্মকর্তাকে দেখান'],
    source: MANGO_STUDY,
  },
  powdery_mildew: {
    smsName: 'আমে পাউডারি',
    en: 'Powdery mildew',
    sign: 'কচি পাতায় সাদা বা ধূসর পাউডারের মতো গুঁড়া; কচি পাতা কুঁকড়ে যায়',
    banner: { text: 'কচি পাতা আর মুকুল নষ্ট করে — এ সপ্তাহেই ব্যবস্থা নিন', tone: 'watch' },
    steps: [
      `কার্বেন্ডাজিম বা ম্যানকোজেব গ্রুপের ছত্রাকনাশক, বা ট্রাইকোডার্মার জৈব ছত্রাকনাশক স্প্রে করুন: বারি আর বাকৃবির গবেষণায় এগুলো ভালো কাজ করেছে। কোনটা দেবেন, উপসহকারী কৃষি কর্মকর্তার কাছে জেনে নিন। ${LABEL}`,
      RECHECK_MANGO,
    ],
    notConfirmed: [SOOTY],
    source: MANGO_STUDY,
  },
  die_back: {
    smsName: 'আমে আগা মরা',
    en: 'Die-back',
    sign: 'ডালের আগা থেকে পাতা বাদামি হয়ে শুকায়, পাতার কিনারা ওপরে গুটিয়ে যায়; ডালের ছাল কালচে হয়',
    banner: { text: 'ডাল থেকে ডালে নামে — এ সপ্তাহেই ব্যবস্থা নিন', tone: 'watch' },
    confirmedSteps: ['শুকানো ডাল আক্রান্ত অংশের কিছুটা নিচ থেকে কেটে সরিয়ে পুড়িয়ে ফেলুন'],
    steps: [
      `কার্বেন্ডাজিম গ্রুপের ছত্রাকনাশক স্প্রে করুন: বারি আর বাকৃবির গবেষণায় চারায় এটা সবচেয়ে ভালো কাজ করেছে। কোনটা দেবেন, উপসহকারী কৃষি কর্মকর্তার কাছে জেনে নিন। ${LABEL}`,
      'বড় গাছে ডাল শুকাতে থাকলে কৃষি কর্মকর্তাকে দেখান',
      RECHECK_MANGO,
    ],
    // The pruning has no Bangladeshi source yet; the spray and the signs do.
    toCheck: true,
  },
  bacterial_canker: {
    smsName: 'আমে ক্যাংকার',
    en: 'Bacterial canker',
    sign: 'পাতায় ছোট ছোট কালো, কোনাচে দাগ, শিরার মাঝে আটকে থাকে, চারপাশে হলুদ বলয়; দাগ উঁচু আর খসখসে',
    banner: { text: 'বৃষ্টি আর বাতাসে ছড়ায় — কৃষি কর্মকর্তাকে দেখান', tone: 'watch' },
    confirmedSteps: ['বেশি আক্রান্ত পাতা আর ডাল ছেঁটে পুড়িয়ে ফেলুন'],
    steps: ['কোন ওষুধ দেবেন, উপসহকারী কৃষি কর্মকর্তার কাছে জেনে নিন। ' + LABEL, 'ঝড়-বৃষ্টির পর নতুন পাতা আর কচি ফল দেখুন', RECHECK_MANGO],
    notConfirmed: [SOOTY],
    toCheck: true,
  },
  gall_midge: {
    pest: true,
    smsName: 'আমে গল মাছি',
    en: 'Gall midge',
    sign: 'পাতার দুই পিঠে ছোট ছোট উঁচু গোটা, আঁচিলের মতো; পরে গোটার জায়গা বাদামি হয়ে ফুটো হতে পারে',
    banner: { text: 'কচি পাতায় ডিম পাড়ে — কৃষি কর্মকর্তাকে দেখান', tone: 'watch' },
    confirmedSteps: ['বেশি গোটাওয়ালা কচি পাতা ছেঁটে মাটিতে পুঁতে ফেলুন'],
    steps: [
      `কীটনাশক দিতে হলে কোনটা, কখন দেবেন, উপসহকারী কৃষি কর্মকর্তার কাছে জেনে নিন। ${LABEL}`,
      'নতুন পাতা আসার সময় গাছ বেশি দেখুন',
      RECHECK_MANGO,
    ],
    toCheck: true,
  },
  healthy: {
    en: 'Healthy',
    sign: 'দাগ, গুঁড়া বা গোটা নেই, পাতা সবুজ ও সতেজ',
    banner: { text: 'এই পাতায় রোগ বা পোকার লক্ষণ নেই', tone: 'ok' },
    steps: [SOOTY, 'অন্য ডালের পাতা, বিশেষ করে কচি পাতা আর মুকুলও দেখুন', 'নতুন দাগ দেখলে আবার ছবি তুলুন'],
  },
}

export const CLASS_CONTENT: Record<CropId, Record<string, ClassContent>> = { potato: POTATO, paddy: PADDY, brinjal: BRINJAL, maize: MAIZE, mango: MANGO }

const CROP_SOURCE: Record<CropId, Source> = {
  potato: { label: 'সূত্র: কৃষি সম্প্রসারণ অধিদপ্তরের নির্দেশিকা', href: 'https://dae.gov.bd' },
  paddy: { label: 'সূত্র: বাংলাদেশ ধান গবেষণা ইনস্টিটিউট (ব্রি)', href: 'https://brri.gov.bd' },
  // Only a healthy brinjal result uses it: every other class has its own source or is toCheck.
  brinjal: { label: 'সূত্র: কৃষি সম্প্রসারণ অধিদপ্তর', href: 'https://dae.gov.bd' },
  // Only a healthy maize result uses it, for its whorl check.
  maize: MAIZE_IPM,
  // Only a healthy mango result uses it.
  mango: MANGO_STUDY,
}

export const contentOf = (crop: CropId, id: string): ClassContent | undefined => CLASS_CONTENT[crop][id]

// The steps for a farmer's result: the plant-destroying ones only when the farmer confirmed it.
export const stepsFor = (c: ClassContent, final: { confirmed: boolean }): string[] =>
  final.confirmed ? [...(c.confirmedSteps ?? []), ...c.steps] : c.steps

// Every step, in order, for text about the class in general (the assistant's passages, MCP), not
// about one farmer's leaf.
export const allSteps = (c: ClassContent): string[] => [...(c.confirmedSteps ?? []), ...c.steps]

export function sourceOf(crop: CropId, id: string): Source {
  const c = contentOf(crop, id)
  return c?.toCheck ? TO_CHECK : (c?.source ?? CROP_SOURCE[crop])
}
