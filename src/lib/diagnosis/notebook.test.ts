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
  download?: Download
  only_archives?: string[]
}
type Spec = {
  crop: string
  version: number
  classes: string[]
  labels_bn: Record<string, string>
  synonyms?: Record<string, string>
  other_train?: string[]
  unseen?: string[]
  single_source_ok?: string[]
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

describe('notebooks/crops/<crop>.json', () => {
  it('has a spec for paddy at least', () => {
    assert.ok(specs.some((s) => s.file === 'paddy.json'))
  })

  for (const { file, spec } of specs) {
    it(`${file}: names a crop the app knows, after its own file name`, () => {
      assert.equal(file, `${spec.crop}.json`)
      assert.ok(CROP_IDS.includes(spec.crop as CropId), `${spec.crop} is not in CROP_IDS`)
      assert.ok(Number.isInteger(spec.version) && spec.version >= 1)
      assert.ok(spec.drive_folder)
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
      const app = PHOTO_SPECS[spec.crop as CropId].labelsBn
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
      assert.ok(spec.datasets.filter((d) => !d.other_only).length >= 2, 'LODO needs 2 labelled datasets')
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
