// The training notebook's inputs: each crop's spec in notebooks/crops/, and the FP16-weight compression
// it copies from scripts/compress_model.py. A spec that drifts from the app's labels would export a
// model whose classes the advice wasn't written for.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { CROP_IDS, type CropId } from '@/lib/crops'
import { PHOTO_SPECS } from '@/lib/diagnosis/crops'

const SPEC_DIR = join(process.cwd(), 'notebooks', 'crops')
const NOTEBOOK = join(process.cwd(), 'notebooks', 'crop_training.ipynb')

type Download =
  | { mendeley: string; version: number; mb?: number }
  | { dataverse_doi: string; mb?: number }
  | { kaggle_competition: string; mb?: number }
  | { url: string; mb?: number }
type Dataset = {
  folder: string
  name: string
  url: string
  authors: string
  licence: string
  place: string
  other_only?: boolean
  max_photos?: number
  download?: Download
  only_archives?: string[]
  only_dirs?: string[]
  expected_groups?: number
}
type Spec = {
  crop: string
  name_bn?: string
  version: number
  classes: string[]
  labels_bn: Record<string, string>
  synonyms?: Record<string, string>
  other_train?: string[]
  unseen?: string[]
  single_source_ok?: string[]
  exclude_path_patterns?: string[]
  drive_folder: string
  datasets: Dataset[]
}

const specs = readdirSync(SPEC_DIR)
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ file: f, spec: JSON.parse(readFileSync(join(SPEC_DIR, f), 'utf8')) as Spec }))

// The source of a top-level Python function: its def line and every line until the next unindented one.
function pythonFunction(source: string, name: string): string {
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  const start = lines.findIndex((l) => l.startsWith(`def ${name}(`))
  assert.ok(start >= 0, `no def ${name}`)
  const end = lines.findIndex((l, i) => i > start && l.trim() !== '' && !/^\s/.test(l))
  return lines
    .slice(start, end < 0 ? undefined : end)
    .join('\n')
    .trimEnd()
}

// A crop's model is trained before the app has the crop: these specs exist ahead of their crop in CROP_IDS and
// PHOTO_SPECS, which each gains in the PR where its model lands (and leaves this list then).
const SPEC_BEFORE_APP = ['brinjal', 'maize', 'mango', 'potol']

describe('notebooks/crops/<crop>.json', () => {
  it('has a spec for paddy at least', () => {
    assert.ok(specs.some((s) => s.file === 'paddy.json'))
  })

  for (const { file, spec } of specs) {
    it(`${file}: names a crop the app knows, after its own file name`, () => {
      assert.equal(file, `${spec.crop}.json`)
      if (SPEC_BEFORE_APP.includes(spec.crop)) assert.ok(!CROP_IDS.includes(spec.crop as CropId), `${spec.crop} is in the app now: take it off SPEC_BEFORE_APP`)
      else assert.ok(CROP_IDS.includes(spec.crop as CropId), `${spec.crop} is not in CROP_IDS`)
      assert.ok(Number.isInteger(spec.version) && spec.version >= 1)
      assert.ok(spec.drive_folder)
      if (spec.name_bn !== undefined) assert.match(spec.name_bn, /^[\u0980-\u09FF ]+$/, 'name_bn is in Bengali')
    })

    it(`${file}: classes, "other", other_train and unseen are distinct, and every class has a Bengali name`, () => {
      const ids = [...spec.classes, 'other', ...(spec.other_train ?? []), ...(spec.unseen ?? [])]
      assert.equal(new Set(ids).size, ids.length)
      assert.deepEqual(Object.keys(spec.labels_bn).sort(), [...spec.classes, 'other'].sort())
      for (const id of spec.single_source_ok ?? []) assert.ok(spec.classes.includes(id), `single_source_ok: ${id}`)
      for (const [name, id] of Object.entries(spec.synonyms ?? {})) assert.ok(ids.includes(id), `synonym ${name} → ${id}`)
    })

    // New classes join the app's labels in the PR where their model lands; the ones it has must not drift.
    it(`${file}: uses the app's Bengali name for every class the app already has`, () => {
      const app = PHOTO_SPECS[spec.crop as CropId]?.labelsBn ?? {}
      for (const [id, bn] of Object.entries(app)) {
        if (spec.classes.includes(id)) assert.equal(spec.labels_bn[id], bn, id)
      }
    })

    // The model card credits every dataset (CC BY 4.0 requires it). An unknown author or licence is left
    // empty, never guessed, and the card says "see link".
    it(`${file}: every dataset has a folder, name, link and place, with unique folders`, () => {
      assert.ok(spec.datasets.length >= 2)
      for (const d of spec.datasets) {
        for (const key of ['folder', 'name', 'url', 'place'] as const) assert.ok(d[key], `${d.folder}: ${key}`)
        for (const key of ['authors', 'licence'] as const) assert.equal(typeof d[key], 'string', `${d.folder}: ${key}`)
      }
      assert.equal(new Set(spec.datasets.map((d) => d.folder)).size, spec.datasets.length)
      // LODO needs 2 labelled datasets. With one (potol's only public source), every class is single-source, and
      // the model card says there is no LODO.
      const labelled = spec.datasets.filter((d) => !d.other_only)
      assert.ok(labelled.length >= 1, 'no labelled dataset')
      if (labelled.length === 1) assert.deepEqual([...(spec.single_source_ok ?? [])].sort(), [...spec.classes].sort(), 'one labelled dataset, so every class must be on single_source_ok')
    })

    // Drive has no room for the zips, so the notebook downloads every dataset at the start of a run.
    it(`${file}: every dataset says where to download it from, and a Mendeley id matches its link`, () => {
      for (const d of spec.datasets) {
        assert.ok(d.download, `${d.folder}: no download`)
        const kinds = Object.keys(d.download).filter((k) => k !== 'version' && k !== 'mb')
        assert.equal(kinds.length, 1, `${d.folder}: ${kinds}`)
        assert.ok(['mendeley', 'dataverse_doi', 'kaggle_competition', 'url'].includes(kinds[0]), `${d.folder}: ${kinds[0]}`)
        if ('mendeley' in d.download) {
          assert.ok(Number.isInteger(d.download.version), `${d.folder}: version`)
          assert.equal(d.url, `https://data.mendeley.com/datasets/${d.download.mendeley}/${d.download.version}`)
        }
        if ('dataverse_doi' in d.download) assert.match(d.download.dataverse_doi, /^doi:10\.\d+\//)
        if ('kaggle_competition' in d.download) assert.equal(d.url, `https://www.kaggle.com/competitions/${d.download.kaggle_competition}`)
        for (const a of d.only_archives ?? []) assert.match(a, /\.(zip|rar|7z)$/i, `${d.folder}: only_archives ${a}`)
      }
    })
  }
})

// Paddy Doctor's train.csv labels. The notebook drops a label that names nothing, so each must map to a
// class, "other" (other_train) or the unseen test; bacterial_leaf_streak stays the unseen one.
const PADDY_DOCTOR_LABELS = [
  'bacterial_leaf_blight',
  'bacterial_leaf_streak',
  'bacterial_panicle_blight',
  'blast',
  'brown_spot',
  'dead_heart',
  'downy_mildew',
  'hispa',
  'normal',
  'tungro',
]

// The notebook's norm(): lower-case letters only.
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '')

describe('notebooks/crops/paddy.json and Paddy Doctor', () => {
  const paddy = specs.find((s) => s.file === 'paddy.json')!.spec
  const ids = [...paddy.classes, ...(paddy.other_train ?? []), ...(paddy.unseen ?? [])]
  const synonyms = new Map<string, string>([
    ...ids.map((id): [string, string] => [norm(id), id]),
    ...Object.entries(paddy.synonyms ?? {}).map(([k, v]): [string, string] => [norm(k), v]),
  ])
  const role = (label: string) => {
    const id = synonyms.get(norm(label)) ?? ''
    if (paddy.classes.includes(id)) return 'class'
    if (paddy.other_train?.includes(id)) return 'other'
    if (paddy.unseen?.includes(id)) return 'unseen'
    return undefined
  }

  it('maps every Paddy Doctor label, so none of its photos is silently left out', () => {
    for (const label of PADDY_DOCTOR_LABELS) assert.ok(role(label), label)
  })

  it('trains downy mildew and bacterial panicle blight as "other", and keeps bacterial leaf streak unseen', () => {
    assert.equal(role('downy_mildew'), 'other')
    assert.equal(role('bacterial_panicle_blight'), 'other')
    assert.equal(role('bacterial_leaf_streak'), 'unseen')
    assert.equal(role('dead_heart'), 'class')
  })
})

// Each dataset's class folders as listed on Colab (2026-12-09), and what each must be read as. A folder that maps to
// nothing would leave its photos out without a word, and one that maps to the wrong id would mislabel them.
const LISTED: Record<string, Record<string, string>> = {
  brinjal: {
    // BrinjalFruitX
    'Brinjal Fruit Creaking': 'fruit_cracking',
    'Healty Brinjal': 'healthy',
    'Phomopsis Bright': 'phomopsis_blight',
    'Shoot and Fruit Borer': 'shoot_fruit_borer',
    'Wet Rot': 'wet_rot',
    // Brinjal (Eggplant) Leaf Disease Image Dataset
    'Alternaria Leaf Spot': 'alternaria_leaf_spot',
    'Cercospora Leaf Spot': 'cercospora_leaf_spot',
    'Downy mildew': 'downy_mildew',
    Healthy: 'healthy',
    'Phomopsis Blight': 'phomopsis_blight',
    'Powdery mildew': 'powdery_mildew',
    // Eggplant Leaf Disease Classification Dataset
    Cercospora: 'cercospora_leaf_spot',
    Curl: 'leaf_curl',
    FleaBeetles: 'flea_beetle',
    HaddaBeetles: 'hadda_beetle',
    LeafhopperJassids: 'jassid',
    MagnesiumDeficiency: 'magnesium_deficiency',
    PhomopsisBlight: 'phomopsis_blight',
    TMV: 'mosaic_virus',
    TubacooCaterpillar: 'tobacco_caterpillar',
    VerticilliumWilt: 'verticillium_wilt',
    // Brinjal Leaf Disease and Fruit Condition Image Dataset (RawDataset)
    Aphids: 'aphid',
    Cercospora_Leaf_Spot: 'cercospora_leaf_spot',
    Defect_Fruit: 'defect_fruit',
    Early_Blight: 'alternaria_leaf_spot',
    Healthy_Fruit: 'healthy',
    Healthy_Leaf: 'healthy',
    Magnesium_Deficiency: 'magnesium_deficiency',
    Mosaic_Virus: 'mosaic_virus',
    Phomopsis_Blight: 'phomopsis_blight',
    'Phytophthora Blight': 'phytophthora_blight',
    Powdery_Mildew: 'powdery_mildew',
  },
  maize: {
    // MLD
    Fall_Armyworm: 'fall_armyworm',
    Gray_Spot: 'gray_leaf_spot',
    Healthy: 'healthy',
    Leaf_Blight: 'leaf_blight',
    // Seasonal Corn Leaf Disease Dataset
    'Bacterial Leaf Streak': 'bacterial_leaf_streak',
    Common_rust: 'common_rust',
    Gray_leaf_spot: 'gray_leaf_spot',
    'Maize Chlorotic Mottle Virus': 'maize_chlorotic_mottle_virus',
    // Multi-format maize: RAW_Image (read), and the Annotation and converted copies (not read, but named the same)
    Bacterial_Leaf_Streak: 'bacterial_leaf_streak',
    Common_Rust: 'common_rust',
    Corn_Leaf_Blight: 'leaf_blight',
    Eyespot: 'eyespot',
    Gray_Leaf_Spot: 'gray_leaf_spot',
    Healthy_Leaf: 'healthy',
    Maize_Streak_Disease: 'maize_streak',
    'Corn Leaf Blight': 'leaf_blight',
    'Gray Leaf Spot': 'gray_leaf_spot',
    'Healthy Leaf': 'healthy',
    'Maize Streak Disease': 'maize_streak',
    '1. Corn Leaf Blight': 'leaf_blight',
    '6. Bacterial Leaf Streak': 'bacterial_leaf_streak',
    // KaraAgro: each archive unpacks into a folder named after it
    faw_01: 'fall_armyworm',
    healthy_01: 'healthy',
    maize_streak_01: 'maize_streak',
  },
  mango: {
    // MangoLeafBD
    Anthracnose: 'anthracnose',
    'Bacterial Canker': 'bacterial_canker',
    'Cutting Weevil': 'cutting_weevil',
    'Die Back': 'die_back',
    'Gall Midge': 'gall_midge',
    Healthy: 'healthy',
    'Powdery Mildew': 'powdery_mildew',
    'Sooty Mould': 'sooty_mould',
    // MLD-BD (Mango_V2)
    Bacterial_Canker: 'bacterial_canker',
    Die_Back: 'die_back',
    Gall_Mid: 'gall_midge',
    healthy: 'healthy',
  },
  potol: {
    // BD-PlantDX, from the authors' manifest (its radish and potato folders are outside only_dirs)
    Gourd_Downy_Mildew: 'downy_mildew',
    Gourd_Leaf_Healthy: 'healthy',
  },
}

// The notebook's class_from_path for one folder name: an id names itself, then the spec's synonyms.
function readAs(spec: Spec, folder: string) {
  const ids = [...spec.classes, ...(spec.other_train ?? []), ...(spec.unseen ?? [])]
  const synonyms = new Map<string, string>([
    ...ids.map((id): [string, string] => [norm(id), id]),
    ...Object.entries(spec.synonyms ?? {}).map(([k, v]): [string, string] => [norm(k), v]),
  ])
  return synonyms.get(norm(folder))
}

// The notebook's excluded(): a path is dropped when it holds any pattern, lower-cased.
const excluded = (spec: Spec, path: string) => (spec.exclude_path_patterns ?? []).some((p) => path.toLowerCase().includes(p.toLowerCase()))

// The notebook's in_only_dirs() and excluded() together: is this photo read at all?
function isRead(spec: Spec, d: Dataset, path: string) {
  const only = new Set((d.only_dirs ?? []).map(norm))
  const dirs = path.split('/').slice(0, -1)
  return (only.size === 0 || dirs.some((p) => only.has(norm(p)))) && !excluded(spec, path)
}

describe('notebooks/crops: the folders in the datasets as listed', () => {
  for (const [crop, folders] of Object.entries(LISTED)) {
    const spec = specs.find((s) => s.spec.crop === crop)!.spec
    it(`${crop}: every listed folder is read as the class (or "other", or unseen) meant`, () => {
      for (const [folder, id] of Object.entries(folders)) assert.equal(readAs(spec, folder), id, folder)
    })
  }

  it('brinjal: shoot and fruit borer has one source, and verticillium wilt is never trained', () => {
    const brinjal = specs.find((s) => s.spec.crop === 'brinjal')!.spec
    assert.deepEqual(brinjal.single_source_ok, ['shoot_fruit_borer'])
    assert.deepEqual(brinjal.unseen, ['verticillium_wilt'])
  })

  it("mango: MLD-BD's misspelt augmented folders, the Mac resource forks and the augmented .rar are dropped", () => {
    const mango = specs.find((s) => s.spec.crop === 'mango')!.spec
    assert.ok(excluded(mango, 'Mango_V2/Agumented Image File/Anthracnose/1.jpg'))
    assert.ok(excluded(mango, '__MACOSX/Mango_Dataset/Main image File/healthy/1.jpg'))
    assert.ok(excluded(mango, 'Mango Leaf Augmentation_256X256/Healthy/1.jpg'))
    assert.ok(!excluded(mango, 'Mango_V2/Main image File/Anthracnose/1.jpg'))
    assert.ok(!excluded(mango, 'Mango Leaf Origianl/Gall Midge/1.jpg'))
    const byFolder = Object.fromEntries(mango.datasets.map((d) => [d.folder, d]))
    assert.deepEqual(byFolder['MLD-BD'].only_archives, ['Mango_V2.zip'])
    assert.deepEqual(byFolder['MangoLeafBd2'].only_archives, ['Mango Leaf Origianl.rar'])
    assert.equal(byFolder['MangoLeafBD'].expected_groups, 1800)
  })

  it('maize: the multi-format set is read from RAW_Image only, and KaraAgro one archive per class', () => {
    const maize = specs.find((s) => s.spec.crop === 'maize')!.spec
    const byFolder = Object.fromEntries(maize.datasets.map((d) => [d.folder, d]))
    assert.deepEqual(byFolder['MaizeMultiFormat'].only_dirs, ['RAW_Image'])
    assert.deepEqual(byFolder['KaraAgro'].download, { dataverse_doi: 'doi:10.7910/DVN/CXUMDS', mb: 6524 })
    for (const a of byFolder['KaraAgro'].only_archives ?? []) assert.ok(readAs(maize, a.replace(/\.\w+$/, '')), a)
  })
})

describe('notebooks/crops/potol.json', () => {
  const potol = specs.find((s) => s.spec.crop === 'potol')!.spec
  const byFolder = Object.fromEntries(potol.datasets.map((d) => [d.folder, d]))

  it('has BD-PlantDX as its one labelled source, so both classes are single-source and nothing is unseen', () => {
    assert.deepEqual(potol.classes, ['healthy', 'downy_mildew'])
    assert.deepEqual(potol.single_source_ok, ['healthy', 'downy_mildew'])
    assert.deepEqual(potol.unseen, [])
    assert.deepEqual(
      potol.datasets.filter((d) => !d.other_only).map((d) => d.folder),
      ['BDPlantDX'],
    )
    assert.equal(byFolder['BDPlantDX'].licence, 'CC BY-NC 4.0')
  })

  it("reads BD-PlantDX's pointed gourd folders only, never its radish or potato ones", () => {
    const d = byFolder['BDPlantDX']
    assert.ok(isRead(potol, d, 'train/Gourd_Downy_Mildew/class-Potol_Downy_Mildew-1.jpg'))
    assert.ok(isRead(potol, d, 'BD-PlantDX/test/Gourd_Leaf_Healthy/class-Fresh_Potol_Leaf-7.jpg'))
    for (const folder of ['Potato_Late_Blight', 'Potato_Leaf_Healthy', 'Radish_Leaf_Healthy', 'Radish_Scab']) {
      assert.ok(!isRead(potol, d, `train/${folder}/1.jpg`), folder)
    }
  })

  it('samples 500 raw gourd leaves from each other-only set: no augmented copies, no okra, no second copy of the originals', () => {
    const gourd = byFolder['GourdLeafChapai']
    for (const d of [gourd, byFolder['SpongeGourd']]) {
      assert.equal(d.other_only, true, d.folder)
      assert.equal(d.max_photos, 500, d.folder)
    }
    assert.ok(isRead(potol, gourd, 'Dataset/Raw Data/Bitter gourd/Downey Mildew/1.jpg'))
    assert.ok(isRead(potol, gourd, 'Dataset/Raw Data/Ridge gourd/Healthy/1.jpg'))
    assert.ok(!isRead(potol, gourd, 'Dataset/Augmented Data/Pumpkin/Healthy/1.jpg'))
    assert.ok(!isRead(potol, gourd, 'Dataset/Raw Data/Okra/Healthy/1.jpg'))
    assert.deepEqual(byFolder['SpongeGourd'].only_archives, ['Original Data -20241212T141047Z-001.zip'])
  })
})

describe('notebooks/crop_training.ipynb', () => {
  const cells: { cell_type: string; source: string[]; outputs?: unknown[] }[] = JSON.parse(readFileSync(NOTEBOOK, 'utf8')).cells
  const code = cells.filter((c) => c.cell_type === 'code').map((c) => c.source.join('')).join('\n')

  it('compresses with exactly the fp16_weights of scripts/compress_model.py', () => {
    const script = readFileSync(join(process.cwd(), 'scripts', 'compress_model.py'), 'utf8')
    assert.equal(pythonFunction(code, 'fp16_weights'), pythonFunction(script, 'fp16_weights'))
  })

  it('downloads to the local disk, never to Drive, and never in the smoke run', () => {
    assert.match(code, /^ZIPS = WORK \/ 'zips'/m)
    assert.match(code, /^WORK = Path\(tempfile\.gettempdir\(\)\) \/ f'\{CROP\}-smoke' if SMOKE else Path\(WORK\)$/m)
    assert.match(code, /if SMOKE or not DOWNLOAD or kind is None:\n\s+return None/)
    assert.match(code, /assert not DOWNLOADED, 'the smoke run downloaded something'/)
  })

  it('says in the model card when there is no leave-one-dataset-out', () => {
    assert.match(code, /^elif RUN_LODO:\n/m)
    assert.match(code, /'### Leave one dataset out', '', f'\*\*None\*\*: \{why\}/)
  })

  it('is committed without outputs, and set to train a real model', () => {
    for (const c of cells) assert.deepEqual(c.outputs ?? [], [])
    assert.match(code, /^SMOKE = os\.environ\.get\('SMOKE', '0'\) == '1'$/m)
  })
})

// Uploads a crop's Drive zips to Kaggle for training there. The farmers' datasets are CC BY with credits on the model
// card, and Paddy Doctor's licence (Kaggle competition rules) isn't confirmed, so the Kaggle copy must stay private.
describe('notebooks/kaggle_upload.ipynb', () => {
  const cells: { cell_type: string; source: string[]; outputs?: unknown[] }[] = JSON.parse(
    readFileSync(join(process.cwd(), 'notebooks', 'kaggle_upload.ipynb'), 'utf8'),
  ).cells
  const code = cells.filter((c) => c.cell_type === 'code').map((c) => c.source.join('')).join('\n')

  it('is committed without outputs or credentials', () => {
    for (const c of cells) assert.deepEqual(c.outputs ?? [], [])
    assert.match(code, /^KAGGLE_USERNAME = ''/m)
    assert.doesNotMatch(code, /KGAT_|"key"\s*:/)
  })

  it('creates the dataset private, under the name crop_training.ipynb expects', () => {
    assert.doesNotMatch(code, /'--public'|'-u'/)
    assert.match(code, /crop-guardian-\{CROP\}-data/)
  })
})
