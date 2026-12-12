// Builds the areas the app covers: all 64 districts, down to their unions, with real boundaries for
// the map and centroids for the forecast.
//   - src/lib/geo/areas.json: division → district → upazila → union, names and centroids, no shapes.
//   - src/lib/geo/shapes/<upazilaId>.json: each upazila's unions drawn for the map.
//   - src/lib/geo/shapes/index.ts: a loader per upazila, so the server only reads the one it needs.
//
// Sources (download once, anywhere outside the repo):
//   - geoBoundaries BGD ADM4 (unions), simplified:
//     https://github.com/wmgeolab/geoBoundaries/raw/9469f09/releaseData/gbOpen/BGD/ADM4/geoBoundaries-BGD-ADM4_simplified.geojson
//   - OCHA COD-AB admin 3 (upazilas, with their district and division), bgd_admin3.geojson from
//     https://data.humdata.org/dataset/cod-ab-bgd (bgd_admin_boundaries.geojson.zip, 2026-01-26)
//   - Bengali names: districts.json, upazilas.json and unions.json from nuhil/bangladesh-geocode (MIT)
//     at 5622f68, e.g. https://raw.githubusercontent.com/nuhil/bangladesh-geocode/5622f68/unions/unions.json.
//     Its master was regenerated in Nov 2026 with other spellings; the names below were matched on 5622f68.
// A union belongs to the upazila its centroid lies in. Bengali names are matched on the English
// spelling within the same upazila, then (second pass) by direction and within the district; any name
// that doesn't match must be added to BN by hand, and the build stops until it is.
//
// Run: npx tsx scripts/build-areas.ts <adm4.geojson> <bgd_admin3.geojson> <bangladesh-geocode dir>
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const OUT_DIR = 'src/lib/geo'
const SHAPES_DIR = join(OUT_DIR, 'shapes')
// The map's SVG width; the height follows the upazila's shape. MapView's offsets are tuned to it.
const VIEW_WIDTH = 338
const PAD = 6

const DIVISIONS: { pcode: string; id: string; nameBn: string }[] = [
  { pcode: 'BD55', id: 'rangpur', nameBn: 'রংপুর বিভাগ' },
  { pcode: 'BD50', id: 'rajshahi', nameBn: 'রাজশাহী বিভাগ' },
  { pcode: 'BD30', id: 'dhaka', nameBn: 'ঢাকা বিভাগ' },
  // Added after the potato divisions above, which stay first in the picker.
  { pcode: 'BD45', id: 'mymensingh', nameBn: 'ময়মনসিংহ বিভাগ' },
  { pcode: 'BD60', id: 'sylhet', nameBn: 'সিলেট বিভাগ' },
  { pcode: 'BD20', id: 'chattogram', nameBn: 'চট্টগ্রাম বিভাগ' },
  { pcode: 'BD40', id: 'khulna', nameBn: 'খুলনা বিভাগ' },
  { pcode: 'BD10', id: 'barishal', nameBn: 'বরিশাল বিভাগ' },
]

// OCHA district pcode → id for the first 17 districts, whose ids must not change (OCHA now spells
// Chapainawabganj "Chapainababganj"). Every other district's id is its OCHA name as a slug.
const KEPT_DISTRICTS: Record<string, string> = {
  BD5585: 'rangpur',
  BD5527: 'dinajpur',
  BD5594: 'thakurgaon',
  BD5577: 'panchagarh',
  BD5573: 'nilphamari',
  BD5552: 'lalmonirhat',
  BD5549: 'kurigram',
  BD5532: 'gaibandha',
  BD5081: 'rajshahi',
  BD5070: 'chapainawabganj',
  BD5064: 'naogaon',
  BD5069: 'natore',
  BD5010: 'bogura',
  BD5038: 'joypurhat',
  BD5088: 'sirajganj',
  BD5076: 'pabna',
  BD3059: 'munshiganj',
}

// City corporations are wards, not unions, and have no farms to speak of.
const SKIP_UPAZILA = /City Corporation/
const CITY_WARD = /^Ward No/
// The Sundarbans' forest ranges are in ADM4 as if they were unions; nobody farms there.
const FOREST_RANGE = / Range$/

// Upazila spellings too far apart to match on their own: OCHA name → bangladesh-geocode name.
const UPAZILA_ALIAS: Record<string, string> = {
  'Rajibpur': 'Charrajibpur',
  'Bogura Sadar': 'Bogra Sadar',
  'Tentulia': 'Tetulia',
  'Roumari': 'Rowmari',
  'Dupchachia': 'Dupchanchia',
  'Ishwardi': 'Ishurdi',
  'Louhajang': 'Louhajanj',
  'Matlab Dakkhin': 'Matlab South',
  'Matlab Uttar': 'Matlab North',
  'Adarsha Sadar': 'Comilla Sadar',
  'Sadar Dakkhin': 'Sadarsouth',
  'Lakkhichhari': 'Laxmichhari',
  'Bhuanpur': 'Bhuapur',
  'Dacope': 'Dakop',
  'Paikgachha': 'Paikgasa',
  'Ujirpur': 'Wazirpur',
  'Kanthalia': 'Kathalia',
  'Indurkani': 'Zianagar',
}

// Upazilas whose Bengali name the source lacks or has under an old name, by upazila id. With an
// UPAZILA_ALIAS entry the source's unions are still used; without one, the second pass finds them.
const UPAZILA_BN: Record<string, string> = {
  'cumilla-adarsha-sadar': 'কুমিল্লা আদর্শ সদর',
  'pirojpur-indurkani': 'ইন্দুরকানী', // was Zianagar (জিয়ানগর)
  'habiganj-shayestaganj': 'শায়েস্তাগঞ্জ', // carved out of Habiganj Sadar
}

// Misspellings in bangladesh-geocode's Bengali names.
const BN_FIX: Record<string, string> = {
  'দুপচাচিঁয়া': 'দুপচাঁচিয়া',
  'মুন্সিগঞ্জ': 'মুন্সীগঞ্জ',
  'মুন্সিগঞ্জ সদর': 'মুন্সীগঞ্জ সদর',
}
// The sources mix precomposed য়/ড় with য/ড + nukta; NFC makes one spelling of each name. Some names
// also carry invisible direction marks (U+200F in Araihazar's Brahmandi). ZWJ and ZWNJ stay, since
// Bengali spelling uses them.
const nfc = (s: string) =>
  s
    .replace(/[\u200B\u200E\u200F\u202A-\u202E\uFEFF]/g, '')
    .trim()
    .normalize('NFC')
const fixBn = (s: string) => {
  const n = nfc(s)
  return Object.entries(BN_FIX).find(([bad]) => nfc(bad) === n)?.[1].normalize('NFC') ?? n
}

// Bengali names the sources don't give or spell differently, keyed by `${upazilaId}/${ADM4 name}`.
// [id, Bengali name]; the id is optional and kept for Shibganj (Bogura), whose union ids predate
// the other districts and are still in cookies and saved cases.
const BN: Record<string, [string | null, string]> = {
  'bogura-shibganj/Atmul': ['atmul', 'আটমূল'],
  'bogura-shibganj/Bihar': ['bihar', 'বিহার'],
  'bogura-shibganj/Buriganj': ['buriganj', 'বুড়িগঞ্জ'],
  'bogura-shibganj/Deuli': ['deuli', 'দেউলী'],
  'bogura-shibganj/Kichak': ['kichak', 'কিচক'],
  'bogura-shibganj/Maidanhata': ['maidanhata', 'ময়দানহাট্টা'],
  'bogura-shibganj/Majhihatta': ['majhihatta', 'মাঝিহট্ট'],
  'bogura-shibganj/Mokamtala': ['mokamtala', 'মোকামতলা'],
  'bogura-shibganj/Pirab': ['pirab', 'পীরব'],
  'bogura-shibganj/Roynagar': ['roynagar', 'রায়নগর'],
  'bogura-shibganj/Saidpur': ['saidpur', 'সৈয়দপুর'],
  'bogura-shibganj/Shibganj': ['shibganj', 'শিবগঞ্জ'],
  'bogura-shibganj/Shibganj Paurashava': ['shibganj-pourashava', 'শিবগঞ্জ পৌরসভা'],
  // The ADM4 spelling is too far from bangladesh-geocode's, or a town isn't in it. Checked by hand;
  // where no Bengali source was found, the English name is written in Bengali letters.
  'rangpur-badarganj/Badarganj': [null, 'বদরগঞ্জ'],
  'rangpur-gangachara/Lakshmitari': [null, 'লক্ষীটারী'],
  'rangpur-kaunia/Kaunia Bala Para': [null, 'বালাপাড়া'],
  'rangpur-pirgachha/Chhaola': [null, 'ছাওলা'],
  'rangpur-sadar/Khaleya': [null, 'খলেয়া'],
  'rangpur-taraganj/Kursha': [null, 'কুর্শা'],
  'dinajpur-bochaganj/Chhatail': [null, 'ছাতইল'],
  'dinajpur-bochaganj/Mushidhat': [null, 'মুর্শিদহাট'],
  'dinajpur-bochaganj/Setabganj Paurashava': [null, 'সেতাবগঞ্জ পৌরসভা'],
  'dinajpur-chirirbandar/Saintara': [null, 'সাইতারা'],
  'dinajpur-chirirbandar/Tentulia': [null, 'তেতুলিয়া'],
  'dinajpur-fulbari/Kazihal': [null, 'কাজীহাল'],
  'dinajpur-kaharole/Targaon': [null, 'তারগাঁও'],
  'thakurgaon-sadar/Akcha': [null, 'আকচা'],
  'panchagarh-boda/Benghari Banagram': [null, 'বেংহারী বনগ্রাম'],
  'panchagarh-debiganj/Hazradanga': [null, 'চেংঠী হাজরা ডাঙ্গা'],
  'panchagarh-tentulia/Bhojanpur': [null, 'ভজনপুর'],
  'panchagarh-tentulia/Bhojanpur Debnagar': [null, 'দেবনগর'],
  'panchagarh-tentulia/Tirnaihat': [null, 'তিরনইহাট'],
  'nilphamari-jaldhaka/Kanthali': [null, 'কাঠালী'],
  'lalmonirhat-hatibandha/Baura': [null, 'বাউড়া'],
  'kurigram-phulbari/Naodanga': [null, 'নাওডাঙ্গা'],
  'kurigram-roumari/Dantbhanga': [null, 'দাঁতভাঙ্গা'],
  'kurigram-roumari/Raumari': [null, 'রৌমারী'],
  'kurigram-ulipur/Gunaigachh': [null, 'গুনাইগাছ'],
  'gaibandha-sadullapur/Khurda Kamarpur': [null, 'খোদকোমরপুর'],
  'rajshahi-bagmara/Bhabanigonj Paurashava': [null, 'ভবানীগঞ্জ পৌরসভা'],
  'rajshahi-bagmara/Dwippur': [null, 'দ্বীপপুর'],
  'rajshahi-bagmara/Maria': [null, 'মাড়িয়া'],
  'rajshahi-bagmara/Tahirpur Paurashava': [null, 'তাহেরপুর পৌরসভা'],
  'rajshahi-charghat/Katakhali Paurashava': [null, 'কাটাখালী পৌরসভা'],
  'rajshahi-durgapur/Dharmapur (Pananagar)': [null, 'পানানগর'],
  'rajshahi-godagari/Char Ashariadaha': [null, 'চর আষাড়িয়াদহ'],
  'rajshahi-godagari/Deopara': [null, 'দেওপাড়া'],
  'rajshahi-godagari/Kakanhat Paurashava': [null, 'কাকনহাট পৌরসভা'],
  'rajshahi-mohanpur/Kesharhat Paurashava': [null, 'কেশরহাট পৌরসভা'],
  'rajshahi-paba/Noahata Paurashava': [null, 'নওহাটা পৌরসভা'],
  'rajshahi-puthia/Brahmapur': [null, 'ব্রহ্মপুর'],
  'rajshahi-puthia/Jeopara': [null, 'জিউপাড়া'],
  'rajshahi-tanore/Mundumala Paurashava': [null, 'মুন্ডুমালা পৌরসভা'],
  'rajshahi-tanore/Pachandar': [null, 'পাঁচন্দর'],
  'chapainawabganj-sadar/Chapai Nababganj Paurashava': [null, 'চাঁপাইনবাবগঞ্জ পৌরসভা'],
  'chapainawabganj-sadar/Dhainagar': [null, 'ধাইনগর'],
  'chapainawabganj-shibganj/Naya Naobhanga': [null, 'নয়ালাভাঙ্গা'],
  'naogaon-atrai/Bhopara': [null, 'ভোঁপাড়া'],
  'naogaon-manda/Kanso Para': [null, 'কাঁশোপাড়া'],
  'naogaon-manda/Mainani': [null, 'মৈনম'],
  'naogaon-manda/Tentulia': [null, 'তেঁতুলিয়া'],
  'naogaon-porsha/Tentulia': [null, 'তেঁতুলিয়া'],
  'naogaon-raninagar/Raninagar': [null, 'খট্টেশ্বর রাণীনগর'],
  'naogaon-sapahar/Aihai': [null, 'আইহাই'],
  'natore-baraigram/Banpara Paurashava': [null, 'বনপাড়া পৌরসভা'],
  'natore-lalpur/Arjunpur Boromhati': [null, 'অর্জুনপুর বরমহাটী'],
  'natore-lalpur/Gopalpur (Lalpur) Paurashav': [null, 'গোপালপুর পৌরসভা'],
  'natore-lalpur/Walia': [null, 'ওয়ালিয়া'],
  'natore-naldanga/Bipra Belgharia': [null, 'বিপ্রবেলঘড়িয়া'],
  'natore-naldanga/Khajuria': [null, 'খাজুরা'],
  'natore-naldanga/Madhnagar': [null, 'মাধনগর'],
  'natore-naldanga/Piprul': [null, 'পিপরুল'],
  'natore-sadar/Kafuria': [null, 'কাফুরিয়া'],
  'bogura-adamdighi/Champapur': [null, 'চাঁপাপুর'],
  'bogura-sadar/Bogra Paurashava': [null, 'বগুড়া পৌরসভা'],
  'bogura-dhunat/Chaukibari': [null, 'চৌকিবাড়ী'],
  'bogura-kahaloo/Kalai Majh Para': [null, 'কালাই'],
  'bogura-kahaloo/Urail': [null, 'মুরইল'],
  'bogura-sariakandi/Fulbari': [null, 'হাটফুলবাড়ী'],
  'bogura-shajahanpur/Sultanganj (Part)': [null, 'সুলতানগঞ্জ'],
  'joypurhat-khetlal/Batara': [null, 'বড়তারা'],
  'joypurhat-khetlal/Khetlal': [null, 'ক্ষেতলাল'],
  'sirajganj-rayganj/Royganj Paurashava': [null, 'রায়গঞ্জ পৌরসভা'],
  'sirajganj-sadar/Chhangachha': [null, 'ছোনগাছা'],
  'sirajganj-sadar/Kaoakola': [null, 'কাওয়াখোলা'],
  'sirajganj-sadar/Mechhra': [null, 'মেছড়া'],
  'sirajganj-ullapara/Salap': [null, 'সলপ'],
  'pabna-atgharia/Atgharia Paurashava': [null, 'আটঘরিয়া পৌরসভা'],
  'pabna-bera/Masundia': [null, 'মাসুমদিয়া'],
  'pabna-ishwardi/Ishwardi Paurashava': [null, 'ঈশ্বরদী পৌরসভা'],
  'pabna-bhangura/Munotosh': [null, 'মন্ডতোষ'],
  'pabna-santhia/Ataikola': [null, 'আর-আতাইকুলা'],
  'pabna-santhia/Karanja': [null, 'করমজা'],
  'pabna-sujanagar/Sujanagar': [null, 'সুজানগর'],
  'munshiganj-sadar/Mirkadim Paurashava': [null, 'মিরকাদিম পৌরসভা'],
  'munshiganj-tongibari/Arial': [null, 'আড়িয়ল'],

  // Added by hand in Dec 2026 for the other 47 districts, in two groups.
  // Paired: the Bengali name is bangladesh-geocode's (5622f68, or its Nov 2026 data where noted) for a
  // union it spells too differently to match, an unused name in the same upazila. Most were confirmed
  // by the union's position in the Nov 2026 data, within about 1 km.
  'bandarban-alikadam/Chokhyong': [null, 'চৈক্ষ্যং'],
  'bandarban-naikkhongchhari/Dochhari': [null, 'দোছড়ি'],
  'brahmanbaria-ashuganj/Ashugang': [null, 'আশুগঞ্জ সদর'],
  'brahmanbaria-bijoynagar/Dakshin Singerbil': [null, 'সিংগারবিল'],
  'brahmanbaria-bijoynagar/Uttar Ichhapur': [null, 'ইছাপুরা'],
  'brahmanbaria-sadar/Dakshin Shuhilpur': [null, 'সুহিলপুর'],
  'brahmanbaria-sadar/Purba Talsahar': [null, 'তালশহর'],
  'brahmanbaria-sarail/Uttar Panisar': [null, 'পানিশ্বর'],
  'chandpur-faridganj/Paschim Baluthupa': [null, 'বালিথুবা (পশ্চিম)'],
  'chandpur-faridganj/Purba Baluthupa': [null, 'বালিথুবা (পূর্ব)'], // Nov 2026
  'chandpur-matlab-dakkhin/Uttar Nayergaon': [null, 'নায়েরগাঁও (উত্তর)'],
  'chattogram-banshkhali/Silkup': [null, 'শীলকুপ'],
  'chattogram-fatikchhari/Jafarnagar': [null, 'জাফতনগর'],
  'chattogram-hathazari/Chhibatali': [null, 'ছিপাতলী'],
  'chattogram-mirsarai/Zorwarganj': [null, 'জোরারগঞ্জ'],
  'chattogram-rangunia/Rangunia': [null, 'স্বনির্ভর রাঙ্গুনিয়া'],
  'coxs-bazar-chakaria/Purba Barabheola': [null, 'পূর্ব বড় ভেওলা'], // Nov 2026 has পশ্চিম বড় ভেওলা
  'coxs-bazar-sadar/Jhilwanja': [null, 'ঝিলংঝা'],
  'coxs-bazar-sadar/Patali Machhuakhali': [null, 'পিএমখালী'],
  'coxs-bazar-kutubdia/Baraghop': [null, 'বড়ঘোপ'],
  'coxs-bazar-ramu/Kauarkhop': [null, 'কাউয়ারখোপ'],
  'coxs-bazar-teknaf/St.Martin Dwip': [null, 'সেন্ট মার্টিন'],
  'cumilla-barura/Dakshin Khosbas': [null, 'দক্ষিন খোশবাস'],
  'cumilla-barura/Uttar Payalgachha': [null, 'পয়ালগাছা'],
  'cumilla-chandina/Bara Karai (uttar Bara Karai)': [null, 'বরকরই'],
  'cumilla-chandina/Barkait (purba Chandina Uni)': [null, 'বরকইট'],
  'cumilla-chandina/Batakashi (purba Silpur)': [null, 'বাতাঘাসি'],
  'cumilla-daudkandi/Paschim Panchgachhia': [null, 'পশ্চিম পাঁচগাছিয়া'],
  'cumilla-daudkandi/Uttar Daudkandi': [null, 'দাউদকান্দি'],
  'cumilla-laksam/Laksam': [null, 'লাকসাম পূর্ব'],
  'cumilla-lalmai/Baghmara': [null, 'বাগমারা (দক্ষিন)'],
  'cumilla-lalmai/Belghar': [null, 'বেলঘর (দক্ষিন)'],
  'cumilla-lalmai/Bholain (Uttar)': [null, 'ভূলইন (উত্তর)'],
  'cumilla-manoharganj/Lakshmanpur': [null, 'লক্ষনপুর'],
  'cumilla-muradnagar/Andikot': [null, 'আন্দিকোট'],
  'cumilla-muradnagar/Kanalla': [null, 'কামাল্লা'],
  'cumilla-nangalkot/Daulkhar': [null, 'দৌলখাঁড়'],
  'cumilla-sadar-dakkhin/Chouara': [null, 'চৌয়ারা'],
  'feni-sadar/Sanua': [null, 'ছনুয়া'],
  'khagrachhari-guimara/Hapchhari': [null, 'হাফছড়ি'],
  'lakshmipur-sadar/Dakshin Hamchadi': [null, 'হামছাদী (দক্ষিন)'],
  'lakshmipur-sadar/Uttar Hamchadi': [null, 'হামছাদী (উত্তর)'],
  'lakshmipur-sadar/Uttar Joypur': [null, 'উত্তর জয়পুর'],
  'noakhali-sadar/Ewazbalia': [null, 'এওজবালিয়া'],
  'noakhali-sadar/Niazpur': [null, 'নিয়াজপুর'],
  'rangamati-barkal/Aiba Chhara': [null, 'আইমাছড়া'],
  'faridpur-bhanga/Kaolibera': [null, 'কাউলিবেড়া'],
  'faridpur-madhukhali/Noapara': [null, 'নওপাড়া'],
  'faridpur-saltha/Majhardia': [null, 'মাঝারদিয়া'],
  'gazipur-kaliakair/Dhaljora': [null, 'ঢালজোড়া'],
  'gazipur-kaliganj/Jamalpur': [null, 'জামালপুর'],
  'gopalganj-muksudpur/Nanikshir': [null, 'ননীক্ষীর'],
  'kishoreganj-austagram/Deoghar': [null, 'দেওঘর'],
  'kishoreganj-itna/Chauganga': [null, 'চৌগাংগা'],
  'kishoreganj-sadar/Chauddasata': [null, 'চৌদ্দশত'],
  'manikganj-daulatpur/Dhamsar': [null, 'ধামশ্বর'],
  'narayanganj-araihazar/Haizadi': [null, 'হাইজাদী'],
  'narayanganj-bandar/Kalagachhia': [null, 'কলাগাছিয়া'],
  'narayanganj-sonargaon/Kachpur': [null, 'কাচপুর'],
  'narsingdi-sadar/Kanthalia': [null, 'কাঠালিয়া'],
  'rajbari-baliakandi/Jangal': [null, 'জঙ্গল'],
  'rajbari-kalukhali/Saorail': [null, 'সাওরাইল'],
  'shariatpur-bhedarganj/Chhaygaon': [null, 'ছয়গাঁও'],
  'shariatpur-bhedarganj/Digar Mahishkhali': [null, 'ডি.এম খালি'],
  'shariatpur-naria/Noapara': [null, 'নওপাড়া'],
  'shariatpur-zajira/Bara Krishnagar': [null, 'বি. কে. নগর'],
  'shariatpur-zajira/Naodoba': [null, 'নাওডোবা'],
  'shariatpur-zajira/Zanjira': [null, 'জাজিরা সদর'],
  'tangail-mirzapur/Uarsi': [null, 'ওয়ার্শী'],
  'tangail-nagarpur/Bekra': [null, 'বেকরা আটগ্রাম'],
  'bagerhat-mongla/Chandpi': [null, 'চাঁদপাই'],
  'bagerhat-rampal/Banshtali': [null, 'বাঁশতলী'],
  'bagerhat-rampal/Bhojpatia': [null, 'ভোজপাতিয়া'],
  'bagerhat-sharankhola/Dakshin Khali Union': [null, 'সাউথখালী'],
  'jashore-abhaynagar/Subha Para': [null, 'শুভরাড়া'],
  'jashore-sadar/Diara': [null, 'দেয়ারা মডেল'],
  'jashore-jhikargachha/Ganganandapur': [null, 'গংগানন্দপুর'],
  'jhenaidah-harinakundu/Palsi': [null, 'ফলসী'],
  'jhenaidah-maheshpur/S.k.b.(sundarpur)': [null, 'এস, বি, কে'],
  'khulna-dacope/Dacope': [null, 'দাকোপ'],
  'khulna-dumuria/Sarappur': [null, 'শরাফপুর'],
  'khulna-rupsa/Aijganti': [null, 'আইচগাতী'],
  'khulna-rupsa/T. S. Bahirdia': [null, 'টিএসবি'],
  'khulna-terokhada/Sagladah': [null, 'ছাগলাদহ'],
  'kushtia-kumarkhali/Sadipur': [null, 'চরসাদীপুর'],
  'magura-sadar/Chaulia': [null, 'চাউলিয়া'],
  'meherpur-sadar/Amjhupi': [null, 'আমঝুপি'],
  'meherpur-mujibnagar/Bagoan': [null, 'বাগোয়ান'],
  'narail-kalia/Babra Hachla': [null, 'বাবরা-হাচলা'],
  'narail-sadar/Bichhali': [null, 'বিছালী'],
  'satkhira-kalaroa/Nangalthara': [null, 'লাঙ্গলঝাড়া'],
  'barguna-sadar/Gaurichanna': [null, 'গৌরিচন্না'],
  'barishal-babuganj/Dehergati': [null, 'দেহেরগতি'],
  'barishal-sadar-kotwali/Char Kowa': [null, 'চরকাউয়া'],
  'barishal-muladi/Gachhua': [null, 'গাছুয়া'],
  'bhola-sadar/Char Shibpur': [null, 'শিবপুর'],
  'bhola-sadar/Paschim Illisha': [null, 'পশ্চিম ইলিশা'],
  'bhola-charfasson/Char Kukri Mukri': [null, 'কুকরীমূকরী'],
  'bhola-charfasson/Ewajpur': [null, 'আওয়াজপুর'],
  'bhola-tazumuddin/Bara Malancha': [null, 'বড় মলংচড়া'],
  'jhalokati-kanthalia/Adrabunia': [null, 'আওরাবুনিয়া'],
  'patuakhali-bauphal/Noamala': [null, 'নওমালা'],
  'pirojpur-mathbaria/Bara Machhua': [null, 'বড়মাছুয়া'],
  'pirojpur-mathbaria/Gulishakhali': [null, 'হলতাগুলিশাখালী'],
  'pirojpur-nesarabad-swarupkathi/Nesarabad (Swarupkati)': [null, 'স্বরূপকাঠী'],
  'jamalpur-bakshiganj/Nilakshmia': [null, 'নিলক্ষিয়া'],
  'jamalpur-dewanganj/Char Aomkhaoa': [null, 'চর আমখাওয়া'],
  'jamalpur-islampur/Patharsi': [null, 'পাথশী'],
  'jamalpur-sadar/Ghoradhap': [null, 'ঘোড়াধাপ'],
  'jamalpur-sadar/Sreepur': [null, 'শ্রীপুর'],
  'mymensingh-gouripur/Dowhakhala': [null, 'ডৌহাখলা'],
  'mymensingh-tarakanda/Balikhan': [null, 'বালিখা'],
  'netrakona-durgapur/Gaokandia': [null, 'গাঁওকান্দিয়া'],
  'netrakona-mohanganj/Loneshwar': [null, 'লুনেশ্বর'],
  'netrakona-mohanganj/Tentulia': [null, 'তেতুলিয়া'],
  'netrakona-sadar/Lakshmiganj': [null, 'লক্ষীগঞ্জ'],
  'sherpur-jhenaigati/Kangsha': [null, 'কাংশা'],
  'sherpur-nalitabari/Poragaon': [null, 'পোড়াগাও'],
  'sherpur-sreebardi/Tantihati': [null, 'তাতীহাটি'],
  'habiganj-baniachong/Dakshin Paschim Baniyachang': [null, 'বানিয়াচং দক্ষিণ পশ্চিম'],
  'habiganj-baniachong/Dakshin Purba Baniyachang': [null, 'বানিয়াচং দক্ষিণ পূর্ব'],
  'habiganj-baniachong/Uttar Paschim Baniyachang': [null, 'বানিয়াচং উত্তর পশ্চিম'],
  'habiganj-baniachong/Uttar Purba Baniachang': [null, 'বানিয়াচং উত্তর পূর্ব'],
  'habiganj-chunarughat/Mirahi': [null, 'মিরাশী'],
  'habiganj-madhabpur/Andiurauk': [null, 'আন্দিউড়া'],
  'habiganj-madhabpur/Chowmohani': [null, 'চৌমুহনী'],
  'habiganj-nabiganj/Paniunda': [null, 'পানিউমদা'],
  'moulvibazar-juri/Purba Juri': [null, 'পূর্ব জুড়ী'],
  'moulvibazar-sadar/Chandighat': [null, 'চাঁদনীঘাট'],
  'sunamganj-chhatak/Jawar Bazar': [null, 'জাউয়া বাজার'],
  'sunamganj-tahirpur/Dakshin Badal': [null, 'বড়দল দক্ষিণ'],
  'sunamganj-tahirpur/Uttar Badal': [null, 'বড়দল উত্তর'], // Nov 2026
  'sylhet-balaganj/Boaljur Bazar': [null, 'বোয়ালজুর'],
  'sylhet-bishwanath/Deokalas': [null, 'দেওকলস'],
  'sylhet-bishwanath/Khazanchigaon': [null, 'খাজাঞ্চী'],
  'sylhet-companiganj/Ranikhai Dakshin': [null, 'দক্ষিন রনিখাই'],
  'sylhet-kanaighat/Paschim Lakshmip Rasad': [null, 'লক্ষীপ্রাসাদ পশ্চিম'],

  // To check first: no union of that name in the source, or the pairing is a guess. Written from the
  // English name in Bengali letters, or a source name with the direction ADM4 gives.
  'bandarban-naikkhongchhari/Ghandung': [null, 'ঘুমধুম'], // Naikhongchhari's Ghumdhum (BBS), the one union of its 5 not drawn
  'brahmanbaria-banchharampur/Dakshin Banchharampur': [null, 'বাঞ্ছারামপুর (দক্ষিণ)'], // Uttar Banchharampur has বাঞ্ছারামপুর
  'chandpur-sadar/Sakhua': [null, 'লক্ষ্মীপুর মডেল'], // the one Chandpur Sadar union the source has and no shape does
  'chattogram-satkania/Dharmapur': [null, 'ধর্মপুর'], // a Dharmapur elsewhere in the Nov 2026 data
  'brahmanbaria-banchharampur/Paschim Saifullakandi': [null, 'ছয়ফুল্লাকান্দি (পশ্চিম)'],
  'brahmanbaria-banchharampur/Purba Saifullakandi': [null, 'ছয়ফুল্লাকান্দি (পূর্ব)'],
  'brahmanbaria-banchharampur/Paschim Ujan Char': [null, 'উজানচর পশ্চিম'],
  'brahmanbaria-banchharampur/Purba Rupasdi': [null, 'রুপসদী পূর্ব'],
  'chandpur-matlab-dakkhin/Matlab Paurashava': [null, 'মতলব পৌরসভা'],
  'chandpur-matlab-uttar/Sengarchar Paurashava': [null, 'ছেংগারচর পৌরসভা'],
  'chandpur-shahrasti/Tamta Paschim': [null, 'টামটা (পশ্চিম)'],
  'chandpur-shahrasti/Tamta Purba': [null, 'টামটা (পূর্ব)'],
  'chattogram-fatikchhari/Dhurung': [null, 'ধুরুং'],
  'chattogram-fatikchhari/Khiram': [null, 'খিরাম'],
  'chattogram-fatikchhari/Rangamatia': [null, 'রাঙ্গামাটিয়া'],
  'chattogram-hathazari/Burir Char': [null, 'বুড়িশ্চর'],
  'chattogram-mirsarai/Baroiar Hat Paurashava': [null, 'বারইয়ারহাট পৌরসভা'],
  'chattogram-rangunia/Chandraghona Kadamtali': [null, 'চন্দ্রঘোনা কদমতলী'],
  'chattogram-rangunia/Padua': [null, 'পদুয়া'],
  'chattogram-sandwip/Digghapar': [null, 'দীর্ঘাপাড়'],
  'coxs-bazar-chakaria/Lakhyarchar': [null, 'লক্ষ্যারচর'],
  'coxs-bazar-ramu/Naikhongchhari': [null, 'নাইক্ষ্যংছড়ি সদর'], // Naikhongchhari Sadar union (BBS); ADM4 puts it in Ramu
  'cumilla-adarsha-sadar/Kalir Bazar (Dakshin)': [null, 'কালীর বাজার (দক্ষিণ)'],
  'cumilla-adarsha-sadar/Kalir Bazar (Uttar)': [null, 'কালীর বাজার (উত্তর)'],
  'cumilla-barura/Deora': [null, 'দেওড়া'],
  'cumilla-chauddagram/Chauddagram': [null, 'চৌদ্দগ্রাম'],
  'cumilla-chauddagram/Ujirpur': [null, 'উজিরপুর'],
  'cumilla-debidwar/Dakshin Dhamti': [null, 'ধামতী (দক্ষিণ)'],
  'cumilla-debidwar/Uttar Dhamti': [null, 'ধামতী (উত্তর)'],
  'cumilla-debidwar/Debidwar': [null, 'দেবিদ্বার'],
  'cumilla-debidwar/Isab Pur': [null, 'ইউসুফপুর'], // the source's only unused name in Debidwar that is close
  'cumilla-homna/Homna Union': [null, 'হোমনা'],
  'cumilla-nangalkot/Nangalkot': [null, 'নাঙ্গলকোট'],
  'feni-sonagazi/Musapur': [null, 'মুছাপুর'],
  'khagrachhari-guimara/Beimar': [null, 'বাইমার'],
  'khagrachhari-guimara/Sindukchari': [null, 'সিন্দুকছড়ি'],
  'khagrachhari-panchhari/Ulta Chari': [null, 'উল্টাছড়ি'],
  'lakshmipur-sadar/Mandari': [null, 'মান্দারী'],
  'noakhali-begumganj/Chaumohani Paurashava': [null, 'চৌমুহনী পৌরসভা'],
  'noakhali-companiganj/Basurhat Paurashava': [null, 'বসুরহাট পৌরসভা'],
  'noakhali-hatiya/Chandnandi': [null, 'চানন্দী'],
  'noakhali-hatiya/Harni': [null, 'হরণী'],
  'noakhali-subarnachar/Char Gazi': [null, 'চর গাজী'],
  'dhaka-savar/Banagram': [null, 'বনগাঁও'], // the source's Bongaon; ADM4 spells it Banagram
  'faridpur-nagarkanda/Maharajpur': [null, 'মহারাজপুর'],
  'gazipur-kaliganj/Kaliganj': [null, 'কালীগঞ্জ'],
  'gopalganj-kotalipara/Nabagram': [null, 'নবগ্রাম'],
  'gopalganj-kotalipara/Suagram': [null, 'সুয়াগ্রাম'],
  'kishoreganj-katiadi/Katiadi': [null, 'কটিয়াদী'],
  'manikganj-daulatpur/Bhadra': [null, 'ভাদ্রা'],
  'narayanganj-araihazar/Araihazar': [null, 'আড়াইহাজার'],
  'narayanganj-araihazar/Sadasardi': [null, 'সদাসদী'],
  'narayanganj-sadar/Fatullah (part)': [null, 'ফতুল্লা'],
  'narayanganj-rupganj/Kanchan Paurashava': [null, 'কাঞ্চন পৌরসভা'],
  'narayanganj-rupganj/Tarabo Paurashava': [null, 'তারাব পৌরসভা'],
  'narsingdi-sadar/Madhabdi Paurashava': [null, 'মাধবদী পৌরসভা'],
  'narsingdi-palash/Ghorashal Paurashava': [null, 'ঘোড়াশাল পৌরসভা'],
  'narsingdi-raipura/Mirzapur': [null, 'মির্জাপুর'],
  'narsingdi-raipura/Radhanagar': [null, 'রাধানগর'],
  'rajbari-goalanda/Goalandaghat Paurashava': [null, 'গোয়ালন্দ পৌরসভা'],
  'shariatpur-bhedarganj/Tarabunia': [null, 'উত্তর তারাবুনিয়া'], // the source's only unused Tarabunia
  'shariatpur-gosairhat/Gariber Char': [null, 'আলাওলপুর'], // the one Gosairhat union (BBS) no shape has
  'shariatpur-naria/Chamta': [null, 'চামটা'],
  'shariatpur-zajira/Zanjira Paurashava': [null, 'জাজিরা পৌরসভা'],
  'tangail-bhuanpur/Birhati': [null, 'আলোয়া'], // 2 km from Aloa union (Wikipedia), the one Bhuapur union no shape has
  'tangail-dhanbari/Dhanbari': [null, 'ধনবাড়ী'],
  'tangail-kalihati/Elenga': [null, 'এলেঙ্গা'],
  'bagerhat-chitalmari/Matibhanga': [null, 'মাটিভাঙ্গা'],
  'bagerhat-mollahat/Pahardanga': [null, 'পহরডাঙ্গা'], // Kalia's Pahordanga (the source's spelling), 2 km away; ADM4 puts it in Mollahat
  'bagerhat-mongla/Mongla Port Paurashava': [null, 'মোংলা পোর্ট পৌরসভা'],
  'chuadanga-damurhuda/Darshana Paurashava': [null, 'দর্শনা পৌরসভা'],
  'jashore-abhaynagar/Noapara Paurashava': [null, 'নওয়াপাড়া পৌরসভা'],
  'jhenaidah-harinakundu/Manohardia': [null, 'মনোহরদিয়া'],
  'khulna-dacope/Chalna Paurashava': [null, 'চালনা পৌরসভা'],
  'khulna-paikgachha/Jalalpur': [null, 'জালালপুর'],
  'khulna-paikgachha/Paikgachha Paurashava': [null, 'পাইকগাছা পৌরসভা'],
  'kushtia-sadar/Jagati': [null, 'জগতি'],
  'magura-mohammadpur/Kamarkhali': [null, 'কামারখালী'],
  'narail-kalia/Chanchari': [null, 'চাচুড়ী'], // the source's Chacuri, 2 consonants apart
  'barishal-babuganj/Agarpur': [null, 'জাহাঙ্গীর নগর'], // Babuganj's 6 unions (BBS) have no Agarpur; Jahangirnagar is the one no shape has
  'barishal-bakerganj/Dapdapia': [null, 'দপদপিয়া'],
  'barishal-banaripara/Baisari Para': [null, 'বাইশারী'],
  'barishal-ujirpur/Shikarpur': [null, 'শিকারপুর উজিরপুর'], // the source's Shikerpur Wazirpur
  'bhola-borhanuddin/Gangapur': [null, 'গঙ্গাপুর'],
  'bhola-borhanuddin/Hassan Nagar': [null, 'হাসাননগর'],
  'bhola-borhanuddin/Sachra': [null, 'সাচড়া'],
  'bhola-borhanuddin/Tabgi': [null, 'টবগী'],
  'patuakhali-galachipa/Kalyankalas': [null, 'কলাগাছিয়া'], // the one Galachipa union (BBS) no shape has, beside Bakulbaria
  'patuakhali-kalapara/Khaprabhanga': [null, 'খাপড়াভাঙ্গা'],
  'pirojpur-kawkhali/Chira Para Parsaturia': [null, 'চিরাপাড়া পারসাতুরিয়া'],
  'pirojpur-nazirpur/Purba Deulbaridobra': [null, 'দেউলবাড়ী দোবড়া'], // the source's name; there is no Paschim
  'pirojpur-sadar/Maghia': [null, 'মঘিয়া'], // Kachua's Moghia (the source's spelling), 2 km away; ADM4 puts it in Pirojpur Sadar
  'netrakona-kendua/Roailbari': [null, 'রোয়াইলবাড়ী আমতলা'], // the source's Roailbari Amtala
  'sherpur-jhenaigati/Hatibandha Malijhikanda': [null, 'হাতিবান্দা'], // Malijhikanda has its own shape; the source's Hatibandha has none
  'sherpur-nalitabari/Ramchandrakura Mandalia': [null, 'রামচন্দ্রকুড়া মন্ডলিয়া'],
  'sherpur-sadar/Rauha Betmari': [null, 'রৌহা'], // the source's Rouha
  'habiganj-shayestaganj/Shayestagang Paurashava': [null, 'শায়েস্তাগঞ্জ পৌরসভা'],
  'sunamganj-chhatak/Dakshin Islampur': [null, 'ইসলামপুর'], // the source's name; Chhatak has one Islampur
  'sunamganj-chhatak/Saidergaon': [null, 'গোবিন্দগঞ্জ-সৈদেরগাঁও'], // the source's name
  'sunamganj-dowarabazar/Dakshin Dowarabazar': [null, 'দোয়ারাবাজার'], // the source's Dowarabazar
  'sunamganj-jagannathpur/Haldipur': [null, 'চিলাউড়া হলদিপুর'], // the source's Chilaura Holdipur
  'sunamganj-jagannathpur/Syed Pur': [null, 'সৈয়দপুর শাহাড়পাড়া'], // the source's name
  'sunamganj-tahirpur/Uttar Badaghat': [null, 'বাদাঘাট'], // the source's name; Badaghat Dakshin is in Bishwambharpur
  'sylhet-beanibazar/Beani Bazar': [null, 'বিয়ানীবাজার'],
  'sylhet-golapganj/Amura': [null, 'পশ্চিম আমুড়া'], // the source's Paschim Amura; Golapganj has one
  'sylhet-golapganj/Bagha': [null, 'বাঘা'],
  'sylhet-kanaighat/Paschim Dighirpar': [null, 'সাতবাঁক'], // BBS: Satbak [Paschim Dighirpar]
  'sylhet-osmaninagar/Burunga': [null, 'বুরুঙ্গা'],
}

type Ring = [number, number][]
type Geometry = { type: 'Polygon'; coordinates: Ring[] } | { type: 'MultiPolygon'; coordinates: Ring[][] }
type Feature = { properties: Record<string, unknown>; geometry: Geometry }
type Named = { id: string; name: string; bn_name: string }

const outerRings = (g: Geometry): Ring[] => (g.type === 'Polygon' ? [g.coordinates[0]] : g.coordinates.map((p) => p[0]))

function inRing([x, y]: [number, number], ring: Ring): boolean {
  let inside = false
  for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) {
    const [xi, yi] = ring[i]
    const [xk, yk] = ring[k]
    if (yi > y !== yk > y && x < ((xk - xi) * (y - yi)) / (yk - yi) + xi) inside = !inside
  }
  return inside
}

// Area-weighted centroid of the outer rings, as [lon, lat].
function centroid(g: Geometry): [number, number] {
  let a = 0
  let cx = 0
  let cy = 0
  for (const ring of outerRings(g)) {
    for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) {
      const f = ring[k][0] * ring[i][1] - ring[i][0] * ring[k][1]
      a += f
      cx += (ring[k][0] + ring[i][0]) * f
      cy += (ring[k][1] + ring[i][1]) * f
    }
  }
  return [cx / (3 * a), cy / (3 * a)]
}

const readFeatures = (path: string): Feature[] => (JSON.parse(readFileSync(path, 'utf8')) as { features: Feature[] }).features

// bangladesh-geocode files are phpMyAdmin exports: the rows are in the one "table" entry.
// Some union names carry the end of their website's name ("Ramnathpurupb", "Kurshaupk"); only
// unions, since an upazila may really end that way (Shailkupa).
function readGeocode(dir: string, name: string): (Named & Record<string, string>)[] {
  const rows = JSON.parse(readFileSync(join(dir, `${name}.json`), 'utf8')) as { type: string; data?: (Named & Record<string, string>)[] }[]
  const clip = (s: string) => (name === 'unions' ? s.replace(/(?<=\w{4})up[a-z]$/, '') : s)
  return rows
    .find((r) => r.type === 'table')!
    .data!.map((r) => ({ ...r, name: clip(r.name.trim()), bn_name: fixBn(r.bn_name) }))
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/'/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

// English spellings of the same Bengali name vary a lot (Pirgonj/Pirganj, Nawabganj/Nababganj,
// Syedpur/Saidpur), so names are compared by their consonants.
function skeleton(s: string): string {
  return s
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/\b(union|paurashava|paurashav|pourashava|upazila|sadar)\b/g, '')
    .replace(/[^a-z]/g, '')
    .replace(/gonj/g, 'ganj')
    .replace(/x/g, 'ks')
    .replace(/ph/g, 'f')
    .replace(/h/g, '')
    .replace(/w|v/g, 'b')
    .replace(/z/g, 'j')
    .replace(/q/g, 'k')
    .replace(/[aeiouy]/g, '')
    .replace(/(.)\1+/g, '$1')
}

function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return d[a.length][b.length]
}

// The one candidate whose name matches: the same skeleton, or unless strict a single closest one,
// at most one consonant away (two for long names). Ambiguous or distant names return null.
function match<T extends { name: string }>(name: string, candidates: T[], strict = false): T | null {
  const k = skeleton(name)
  if (!k) return null
  const same = candidates.filter((c) => skeleton(c.name) === k)
  if (same.length === 1) return same[0]
  if (same.length > 1) return same.find((c) => c.name.toLowerCase() === name.toLowerCase()) ?? null
  if (strict) return null
  const scored = candidates.map((c) => ({ c, d: distance(k, skeleton(c.name)) })).sort((x, y) => x.d - y.d)
  const most = k.length >= 8 ? 2 : k.length >= 5 ? 1 : 0
  if (scored[0] && scored[0].d <= most && (scored.length === 1 || scored[1].d > scored[0].d)) return scored[0].c
  return null
}

// "Dakshin Akhaura", "Bholain (Uttar)": the direction is matched against the one in the source's
// Bengali name («আখাউড়া (দঃ)»), and only the rest of the name is compared, because the source's English
// is often clipped from a website name with the direction's letter left on ("Akhauras").
// The Bengali direction must be a word of its own: «দক্ষিণভাগ (উত্তর)» is the north one.
const bnWord = (words: string) => new RegExp(`(^|[\\s(])(${words})($|[\\s)])`)
const DIRECTIONS: { letter: string; en: RegExp; bn: RegExp }[] = [
  { letter: 'n', en: /\b(uttar|uttor|north)\b/i, bn: bnWord('উত্তর|উঃ') },
  { letter: 's', en: /\b(dakshin|dakkhin|dakhin|dakhsin|dhakhin|south)\b/i, bn: bnWord('দক্ষিণ|দক্ষিন|দঃ') },
  { letter: 'e', en: /\b(purba|purbo|east)\b/i, bn: bnWord('পূর্ব|পুর্ব|পূঃ') },
  { letter: 'w', en: /\b(paschim|pashchim|pachim|west)\b/i, bn: bnWord('পশ্চিম|পঃ') },
]
const SOURCE_DIRECTION = /\(?\b(north|south|east|west|uttar|uttor|dakshin|dakkhin|purba|purbo|paschim)\b\)?|(north|south|east|west)$/gi

function byDirection<T extends Named>(en: string, candidates: T[], strict = false): T | null {
  const dir = DIRECTIONS.find((d) => d.en.test(en))
  if (!dir) return null
  const stem = en.replace(dir.en, '').replace(/[()]/g, '').trim()
  const same = candidates
    .filter((c) => dir.bn.test(c.bn_name))
    .map((c) => ({
      c,
      name: c.name
        .replace(SOURCE_DIRECTION, '')
        .trim()
        .replace(new RegExp(`(?<=[a-z]{4})${dir.letter}$`), ''),
    }))
  return match(stem, same, strict)?.c ?? null
}

function projector(features: Feature[]) {
  const points = features.flatMap((f) => outerRings(f.geometry).flat())
  const lons = points.map((p) => p[0])
  const lats = points.map((p) => p[1])
  const [minLon, maxLon, minLat, maxLat] = [Math.min(...lons), Math.max(...lons), Math.min(...lats), Math.max(...lats)]
  // Equirectangular, scaled by cos(latitude) so the shape isn't stretched.
  const kx = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180)
  const scale = (VIEW_WIDTH - 2 * PAD) / ((maxLon - minLon) * kx)
  const viewHeight = Math.ceil((maxLat - minLat) * scale + 2 * PAD)
  const project = ([lon, lat]: [number, number]): [number, number] => [
    Math.round(((lon - minLon) * kx * scale + PAD) * 10) / 10,
    Math.round(((maxLat - lat) * scale + PAD) * 10) / 10,
  ]
  return { viewBox: [0, 0, VIEW_WIDTH, viewHeight], project }
}

const round4 = (n: number) => Math.round(n * 1e4) / 1e4

const [adm4Path, adm3Path, geocodeDir] = process.argv.slice(2)
if (!adm4Path || !adm3Path || !geocodeDir) {
  console.error('Usage: npx tsx scripts/build-areas.ts <adm4.geojson> <bgd_admin3.geojson> <bangladesh-geocode dir>')
  process.exit(1)
}

const gDistricts = readGeocode(geocodeDir, 'districts')
const gUpazilas = readGeocode(geocodeDir, 'upazilas')
const gUnions = readGeocode(geocodeDir, 'unions')
const allAdm3 = readFeatures(adm3Path)
// Every district, in OCHA's order: "Cox's Bazar" → coxs-bazar.
const DISTRICTS: Record<string, string> = {}
for (const f of allAdm3) {
  const pcode = String(f.properties.adm2_pcode)
  DISTRICTS[pcode] ??= KEPT_DISTRICTS[pcode] ?? slug(String(f.properties.adm2_name))
}
const adm3 = allAdm3.filter((f) => !SKIP_UPAZILA.test(String(f.properties.adm3_name)))
const adm4 = readFeatures(adm4Path).map((f) => ({ f, c: centroid(f.geometry) }))

const problems: string[] = []
const fuzzy: string[] = []
const note = (from: string, to: string) => {
  if (from.toLowerCase() !== to.toLowerCase()) fuzzy.push(`${from} → ${to}`)
}

type UnionOut = { id: string; nameBn: string; nameEn: string; lat: number; lon: number }
type UpazilaOut = { id: string; nameBn: string; nameEn: string; lat: number; lon: number; unions: UnionOut[] }
type DistrictOut = { id: string; nameBn: string; nameEn: string; upazilas: UpazilaOut[] }

const districts: (DistrictOut & { division: string })[] = []
const shapes: Record<string, { viewBox: number[]; unions: { id: string; label: [number, number]; path: string }[] }> = {}
const claimed = new Set<Feature>()
const usedBn = new Set<string>()

type Item = { f: Feature; en: string; fixedId: string | null; nameBn: string | null; isTown: boolean }
type UpazilaIn = { upa: Feature; upaName: string; upazilaId: string; gUpa: Named; items: Item[] }

for (const [pcode, districtId] of Object.entries(DISTRICTS)) {
  const upas = adm3.filter((f) => f.properties.adm2_pcode === pcode)
  const nameEn = String(upas[0]?.properties.adm2_name)
  const gDistrict = match(districtId, gDistricts) ?? match(nameEn, gDistricts)
  if (!gDistrict) {
    problems.push(`district ${districtId}: no Bengali name`)
    continue
  }
  const district: DistrictOut & { division: string } = {
    id: districtId,
    nameBn: gDistrict.bn_name,
    nameEn: gDistrict.name,
    division: String(upas[0].properties.adm1_pcode),
    upazilas: [],
  }
  note(nameEn, gDistrict.name)

  const candidates = gUpazilas.filter((u) => u.district_id === gDistrict.id)
  // Each bangladesh-geocode union names one shape at most.
  const used = new Set<Named>()
  const take = (u: Named, item: Item, upazilaId: string) => {
    if (used.has(u)) problems.push(`${upazilaId}/${item.en}: ${u.name} (${u.bn_name}) already names another union`)
    used.add(u)
    item.nameBn = u.bn_name.trim()
    note(item.en, u.name)
  }

  // First pass: each union by the names of its own upazila.
  const upazilas: UpazilaIn[] = []
  for (const upa of upas) {
    const upaName = String(upa.properties.adm3_name)
    const upaSlug = slug(upaName)
    const upazilaId = upaSlug.startsWith(`${districtId}-`) ? upaSlug : `${districtId}-${upaSlug}`
    const alias = UPAZILA_ALIAS[upaName]
    const found = (alias ? candidates.find((u) => u.name === alias) : match(upaName, candidates)) ?? undefined
    const bn = UPAZILA_BN[upazilaId]
    // An upazila the source lacks has no unions of its own there; they are found by the second pass.
    const gUpa: Named | undefined = bn ? { ...(found ?? { id: '', name: upaName }), bn_name: nfc(bn) } : found
    if (!gUpa) {
      problems.push(`upazila ${upazilaId} (${upaName}): no Bengali name`)
      continue
    }
    note(upaName, gUpa.name)

    const rings = outerRings(upa.geometry)
    const inside = adm4.filter(({ f, c }) => !claimed.has(f) && rings.some((r) => inRing(c, r))).map(({ f }) => f)
    inside.forEach((f) => claimed.add(f))
    const gUnionsHere = gUnions.filter((u) => u.upazilla_id === gUpa.id)

    const items: Item[] = []
    for (const f of inside) {
      const en = String(f.properties.shapeName)
      if (CITY_WARD.test(en) || FOREST_RANGE.test(en)) continue
      const fixed = BN[`${upazilaId}/${en}`]
      if (fixed) usedBn.add(`${upazilaId}/${en}`)
      const item: Item = { f, en, fixedId: fixed?.[0] ?? null, nameBn: fixed ? nfc(fixed[1]) : null, isTown: /Paurashav/.test(en) }
      items.push(item)
      if (item.nameBn) continue
      if (item.isTown) {
        // A town: named after its upazila, its district, one of its unions or another upazila, in that
        // order. Only exact spellings, since a town's name is often close to an unrelated upazila's.
        const stem = en.replace(/\s*\(.*?\)|\s*Paurashava?$/g, '')
        const town = stem
          ? [[gUpa], [gDistrict], gUnionsHere, candidates].reduce<Named | null>((found, list) => found ?? match(stem, list, true), null)
          : gUpa
        if (town) {
          item.nameBn = `${town.bn_name.replace(/\s*সদর$/, '')} পৌরসভা`
          if (stem) note(stem, town.name)
        }
        continue
      }
      const u = match(en, gUnionsHere)
      if (u) take(u, item, upazilaId)
    }
    upazilas.push({ upa, upaName, upazilaId, gUpa, items })
  }

  // Second pass, for unions the first left unnamed: a direction name ("Dakshin Akhaura") among the
  // upazila's unused names, then the district's, which also covers upazilas split off after the
  // source was made (it still lists Eidgaon's unions under Cox's Bazar Sadar). District-wide, only
  // the same spelling counts, since nearby unions often have similar names.
  const gUpazilaIds = new Set(candidates.map((u) => u.id))
  const inDistrict = gUnions.filter((u) => gUpazilaIds.has(u.upazilla_id))
  for (const { upazilaId, gUpa, items } of upazilas) {
    for (const item of items) {
      if (item.nameBn || item.isTown) continue
      const free = inDistrict.filter((u) => !used.has(u))
      const u = byDirection(item.en, free.filter((x) => x.upazilla_id === gUpa.id)) ?? match(item.en, free, true) ?? byDirection(item.en, free, true)
      if (u) take(u, item, upazilaId)
    }
  }

  for (const { upa, upaName, upazilaId, gUpa, items } of upazilas) {
    const unions: (UnionOut & { f: Feature })[] = []
    const ids = new Set<string>()
    const missing = items.filter((x) => !x.nameBn).map((x) => x.en)
    if (missing.length) {
      const left = gUnions.filter((u) => u.upazilla_id === gUpa.id && !used.has(u)).map((u) => `${u.name}=${u.bn_name}`)
      problems.push(`${upazilaId} (${gUpa.bn_name}): ${missing.join(', ')}  [unused: ${left.join(', ')}]`)
    }
    for (const { f, en, fixedId, nameBn } of items) {
      if (!nameBn) continue
      let id = `${upazilaId}.${fixedId ?? slug(en)}`
      for (let n = 2; ids.has(id); n++) id = `${upazilaId}.${slug(en)}-${n}`
      ids.add(id)
      const [lon, lat] = centroid(f.geometry)
      unions.push({ id, nameBn: nfc(nameBn), nameEn: en, lat: round4(lat), lon: round4(lon), f })
    }
    if (unions.length === 0) {
      problems.push(`upazila ${upazilaId}: no unions`)
      continue
    }
    unions.sort((a, b) => a.nameBn.localeCompare(b.nameBn, 'bn'))

    const { viewBox, project } = projector(unions.map((u) => u.f))
    shapes[upazilaId] = {
      viewBox,
      unions: unions.map((u) => ({
        id: u.id,
        label: project([u.lon, u.lat]),
        path: outerRings(u.f.geometry)
          .map((ring) => 'M' + ring.map((p) => project(p).join(',')).join('L') + 'Z')
          .join(''),
      })),
    }
    const [lon, lat] = centroid(upa.geometry)
    district.upazilas.push({
      id: upazilaId,
      nameBn: gUpa.bn_name,
      nameEn: upaName,
      lat: round4(lat),
      lon: round4(lon),
      unions: unions.map((u) => ({ id: u.id, nameBn: u.nameBn, nameEn: u.nameEn, lat: u.lat, lon: u.lon })),
    })
  }
  district.upazilas.sort((a, b) => a.nameBn.localeCompare(b.nameBn, 'bn'))
  districts.push(district)
}

// A misspelled key would leave its union to the matcher without anyone noticing.
for (const key of Object.keys(BN)) if (!usedBn.has(key)) problems.push(`BN['${key}'] names no union`)

if (fuzzy.length) console.log(`Matched by spelling (check):\n  ${fuzzy.join('\n  ')}`)
if (problems.length) {
  console.error(`\n${problems.length} problems; add the names to BN or UPAZILA_ALIAS:\n  ${problems.join('\n  ')}`)
  process.exit(1)
}

const out = {
  source:
    'geoBoundaries BGD ADM4 (gbOpen, 9469f09) unions, by centroid in OCHA COD-AB admin 3 (BBS boundaries); Bengali names from nuhil/bangladesh-geocode',
  divisions: DIVISIONS.map((d) => ({
    id: d.id,
    nameBn: d.nameBn,
    districts: districts.filter((x) => x.division === d.pcode).map((x) => ({ id: x.id, nameBn: x.nameBn, nameEn: x.nameEn, upazilas: x.upazilas })),
  })),
}

mkdirSync(SHAPES_DIR, { recursive: true })
for (const f of readdirSync(SHAPES_DIR)) rmSync(join(SHAPES_DIR, f))
writeFileSync(join(OUT_DIR, 'areas.json'), JSON.stringify(out) + '\n')
for (const [id, s] of Object.entries(shapes)) writeFileSync(join(SHAPES_DIR, `${id}.json`), JSON.stringify(s) + '\n')
const ids = Object.keys(shapes).sort()
writeFileSync(
  join(SHAPES_DIR, 'index.ts'),
  `// Generated by scripts/build-areas.ts. One loader per upazila, so a page reads only the map it draws.\n` +
    `// The JSON is typed loosely (label: number[]); src/lib/shapes.ts gives it the UpazilaShapes type.\n` +
    `export const SHAPES: Record<string, () => Promise<{ default: unknown }>> = {\n` +
    ids.map((id) => `  '${id}': () => import('./${id}.json'),\n`).join('') +
    `}\n`,
)

for (const d of districts) console.log(`${d.nameEn.padEnd(16)} ${String(d.upazilas.length).padStart(3)} upazilas ${String(d.upazilas.reduce((n, u) => n + u.unions.length, 0)).padStart(4)} unions`)
console.log(`Wrote ${OUT_DIR}/areas.json and ${ids.length} upazila maps`)
