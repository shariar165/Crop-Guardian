# Quantity plan: more crops, pests and places

Status: plan only, no code yet. Written for Claude Code: read it with `CLAUDE.md` and `README.md`, and do **one PR at a time** (see [How to run this with Claude Code](#how-to-run-this-with-claude-code)). Potato risk v2 (`docs/risk-v2-plan.md`) is a separate plan; nothing here changes the potato weather rule.

## Goal

By the final submission, সবুজবিধি covers:

- **5 crops instead of 2**: আলু, ধান, বেগুন, ভুট্টা, আম.
- **Pests as well as diseases**, for example মাজরা পোকা (stem borer), পামরি পোকা (hispa), বেগুনের ডগা ও ফল ছিদ্রকারী পোকা (shoot and fruit borer), ফল আর্মিওয়ার্ম (fall armyworm) and mango gall midge. Today the app has no pests, and the challenge asks for pest *and* disease detection.
- **All 64 districts instead of 17.** Paddy, maize and brinjal grow everywhere, and two of the paddy training datasets come from Sylhet, Dhaka and Savar, where a farmer can't pick their union today.
- **Area reports**: farmers' own photo results, counted per union and upazila, shown on the map and on Home, and texted to farmers nearby. This needs no officer and grows with the number of farmers.

Every new crop and class has to pass the same honesty checks paddy passes today ([Crop checklist](#crop-checklist-definition-of-done)). Twenty crops with 98% test accuracy is what every other team will show. What sets this app apart is that each crop shows its own weak spots: the leave-one-dataset-out (LODO) test, the unseen-disease test, and «চিনি না».

## Rules for every PR

These come from `CLAUDE.md` and still hold. The new ones are marked **new**.

- Read `CLAUDE.md` and the README section of the feature first, and update both when behaviour changes. Before Next-specific code, read the guide in `node_modules/next/dist/docs/` (Next 16). Leave `AGENTS.md` alone.
- Farmer-facing text is Bengali, at least 14px to read and 16px to tap, with font sizes in rem. The tested length limits (two lines on Home, 70 characters per SMS) apply to new text too.
- Advice never gives a dose and never names a brand (`hasBrand`), and no text says spraying isn't needed (`saysNoNeed`). Both tests already run over every screen text, SMS and KB chunk, so new content is covered once it is in `content.ts`, the guides or the KB.
- **new** Pest advice starts with the non-chemical steps the Bangladeshi source gives (for example পার্চিং, আলোক ফাঁদ, removing affected plants). Chemicals appear only through a fixed line like `SPRAY` in `content.ts`: approved product, ask the উপসহকারী কৃষি কর্মকর্তা, dose from the label. `SPRAY` says ছত্রাকনাশক, so pests get a `SPRAY_PEST` line that says কীটনাশক.
- **new** `hasBrand` in `guard.ts` knows fungicide brands only. Before the first pest ships (PR 5), add the insecticide brands sold in Bangladesh to `BRANDS_EN` / `BRANDS_BN`, for example Virtako, Furadan, Basudin, Sumithion, Ripcord, Coragen, Pegasus, Actara and Confidor, with their Bengali spellings. Names that are everyday English words (Karate, Marshal, Admire, Belt, Tracer, Regent, Proclaim) are matched in Bengali only, as `guard.ts` already does for Score and Tilt. Add a name-bait question for a pest to `evalSet.ts`.
- Every crop, class and SMS stays labelled পরীক্ষামূলক. Every number on screen comes from a real source. The only exception is the showcase sample leaves, which are labelled as dataset images.
- **new** Ids never change. That covers area ids, class ids, question ids, season ids and `crop-guardian:` storage keys, because cookies, cases, alerts and phones store them.
- When farmer-facing text changes: re-run `npx tsx scripts/audio-script.ts --write`. When KB passages change: re-run `npx tsx scripts/build-kb.ts`. When a prompt changes: bump `PROMPT_VERSION`. When the assistant's passages or prompts change: re-run `npx tsx scripts/eval-assistant.ts --write`. When the offline page list changes: add the page to `PAGES` in `public/sw.js` and bump `SHELL`.
- Tests use `node:test`. Code style: no semicolons, single quotes, short comments that explain why.
- Never commit datasets (`data/` is gitignored), dataset zips or keys.
- **new** **Confirm before naming.** Since 12 December 2026, potato never names a disease from the photos alone (`confirmDiseases: true` in `src/lib/diagnosis/crops.ts`): its confident answers were right 2 of 18 on the BARI photos. Paddy v1 is still `false`, though its LODO is 9–37% with up to 43% confident wrong answers. So paddy v2 (PR 5), brinjal (PR 6), maize (PR 7) and mango (PR 8) each come with **one confirming question per disease and pest** (`confirms` in `questions.ts`: the class's hallmark, whose "yes" keeps it and "no" rules it out), and are set `confirmDiseases: true`, unless their own LODO or field numbers justify `false`; the model card says which and why. Steps that destroy plants go in `confirmedSteps`, never `steps`. Where a "no" leaves something useful to check, the class gets `notConfirmed` lines that don't name it.
- **new** A crop joins `PHOTO_CROPS` only in the PR where its exported model lands. `main` deploys to Vercel and has to stay demo-able.
- Before opening a PR: `npm test`, `npm run typecheck`, `npm run lint`, `npm run test:e2e` and `npm run build` all pass.

## Crop checklist (definition of done)

A crop or a model version is done when:

1. **Model.** It comes from `notebooks/crop_training.ipynb` ([PR 4](#pr-4--one-training-notebook-for-every-crop)), with the config, the FP16-weight ONNX file, parity images, `docs/model-card-<crop>.md` and `docs/<crop>-metrics.json`.
2. **Data rule.** Every named class has photos from at least 2 datasets, so LODO can test it. The only exceptions are classes on the crop spec's `single_source_ok` list, which the model card names. The photos are real-field smartphone photos. Lab, white-background and web-scraped sets are not used, and augmented copies are removed.
3. **Weak spots measured.** The model card has the held-out test, the LODO table and an unseen class (a real disease or pest never trained) with the share of it called «চিনি না».
4. **App checks.** `parity.test.ts` and `qualityParity.test.ts` pass for the crop. The showcase has 3 sample photos for the crop (healthy, a disease or pest, an unseen one), and the e2e sample test runs one of them through the real model in Chrome.
5. **Content.** Every class has its Bengali sign, banner, steps and Bangladeshi source in `content.ts`. Bengali names are taken from the source, not translated. There is a hallmark question per class in `questions.ts`, so any two candidates can be narrowed down, and one confirming question (`confirms`) per disease and pest. `confirmDiseases` is set, `true` unless the LODO or field numbers justify `false`. There is a drawing per class (`CandidateThumb`), and where none is drawn yet the result shows the sign text only, never a generic picture. The result's validation line reflects the LODO numbers.
6. **Around the app.** The crop has a guide page (`/<crop>`) with Bangladeshi sources, KB passages, at least 5 eval questions (one medicine-name bait and one question about another crop), audio keys, its `CROP_WORD` entry, and a row in the `/docs` coverage table ([PR 10](#pr-10--coverage-on-docs-readme-and-claudemd)).
7. **Your review.** You (or someone who knows the crop) have read every Bengali advice line before merging.

## Order

| # | Branch | What | Needs | Priority | Week |
|---|---|---|---|---|---|
| 1 | `quantity/1-crop-registry` | Crops without a weather rule, perennial crops, crop lists instead of pairs, `/<crop>` guide pages | — | Must | 1 |
| 2 | `quantity/2-smaller-models` | FP16 weights: 16 → 8 MB per model, old models removed from the phone's cache | — | Must | 1 |
| 3 | `quantity/3-all-districts` | 64 districts | 3 downloads | Must | 1 |
| 4 | `quantity/4-crop-notebook` | One training notebook for every crop | — | Must | 1 |
| 5 | `quantity/5-paddy-pests` | Paddy v2: hispa, stem borer, narrow brown spot; `/paddy` guide. **Postponed until after the final submission** | 1, 4, Colab | Must | — |
| 6 | `quantity/6-brinjal` | বেগুন | 1, 4, Colab | Must | 2 |
| 7 | `quantity/7-maize` | ভুট্টা, fall armyworm | 1, 4, Colab | Must | 3 |
| 8 | `quantity/8-mango` | আম (perennial) | 1, 4, Colab | Must | 3 |
| 9 | `quantity/9-area-reports` | «এলাকার খবর»: area reports and their SMS | 1 | Must | 4 |
| 10 | `quantity/10-coverage` | `/docs` coverage table, data credits, README and CLAUDE.md | 5–8 | Must | 4 |
| 11 | `quantity/11-follow-up` | 7-day follow-up outcome, photo donation with consent | — | Should | 4 |
| — | later | Insect photo mode, potato v3, officer verdict for every crop, bulk SMS | — | Could | — |

PRs 2 and 3 don't depend on PR 1. In PRs 5–8, the content (advice, questions, drawings, guide, KB, eval) can be written while Colab trains. If time runs short, cut from the bottom of the table.

---

## PR 1 — Crops without a weather rule

**Why.** In `src/lib/crops.ts` a crop comes with a weather rule (`assess` and `classify` are required), and some screens assume exactly potato and paddy. Most new crops have no validated weather rule, and mango has no planting date.

**Changes**

- `src/lib/crops.ts`
  - Move what only a weather rule needs into `CropSpec.weather: WeatherSpec | null`: `diseaseBn`, `diseaseOfBn`, `riskTitle`, `offSeasonTitle`, `calendarBaseline`, `smsWarning`, `decision`, `assess`, `classify`. These stay on the crop: `nameBn`, `ofBn`, `plantedQuestion`, `startPhrase`, `afterHarvest`, `experimental`, `photoNote`.
  - `export const WEATHER_CROPS = CROP_IDS.filter((c) => CROPS[c].weather)`. Every loop that reads a rule uses it:
    - Home: `assessAll` and the panels in `src/app/page.tsx`
    - the map: `src/app/map/page.tsx` and `MapView`'s toggle
    - alerts: `cropsToAlert` in `alerts.ts` and `alertRun.ts`
    - the assistant: the `risk` chunks in `kb.ts`, and `RULE_CHUNK`, which becomes `Partial<Record<CropId, string>>`
    - `riskAt.ts` and the MCP `get_risk` / `get_season_risk` tools
    - `scripts/audio-script.ts` decisions
    - `/api/risk` and `/api/risk/season`, which return 400 naming the crops that have a rule
  - Perennials: `SeasonSpec.perennial?: true` means there is no planting date and the crop is always in the field. `Field.planted` becomes `string | null`, and `validFields` allows null only for a perennial season. Give `seasonFor` (`src/lib/season.ts`) a pure core that takes a `SeasonSpec`, so perennials can be tested before mango exists.
- Home (`src/app/page.tsx`, `FieldsGate.tsx`)
  - A field whose crop has no rule gets a panel without risk colours or a 5-day strip. It shows the crop's name, «এই ফসলের আবহাওয়ার ঝুঁকির খবর এখনো নেই», «নিয়মিত পাতা দেখুন। দাগ বা পোকা দেখলে ছবি তুলুন।» and the camera button for that crop. Area reports fill this panel in PR 9.
  - `CropPanels.risk` becomes `Risk | null`. The riskiest-first choice and `HomeCameraButton` treat null as no risk, and the `{ potato: 'safe', paddy: 'safe' }` literal goes.
- Ledger (`LedgerView`, `LedgerPill`, `useLedger`): only fields whose crop has a rule. Other fields get no pill.
- `/planting` (`PlantingPicker.tsx`)
  - The crop choice comes from `CROP_IDS`, as a grid that wraps after 3. Paddy's বোরো / আমন choice stays.
  - A perennial crop skips the date form and saves with one button («জমি যোগ করুন»).
  - In `FieldList`, a perennial field shows no «রোপণ» date.
- Assistant
  - `ASK_CROP` becomes «কোন ফসলের কথা বলছেন?», answered with the crop buttons `AskChat` already draws from `CROP_IDS`.
  - In `questionScope`, `named.length === 2` becomes `named.length > 1`.
  - `CROP_WORD` matches whole words only. Mango will be a trap: আম must not match আমার, আমি, আমরা, আমন or আমন্ত্রণ. Make the `namedCrops` test table-driven now, so each crop adds rows.
  - Update `evalSet.ts` where it expects «আলু না ধান?».
- Guides
  - `/potato` becomes `src/app/[crop]/page.tsx`, with `generateStaticParams` over the crops that have a guide and `dynamicParams = false`. `/potato` keeps its URL, and `/paddy`, `/brinjal` and so on join it later. Static routes still win over the dynamic segment, but check this in the Next 16 docs first.
  - `potatoGuide.ts` becomes `cropGuides.ts`. `PotatoSection` becomes `CropGuideSection`, and `POTATO_GUIDE` and `POTATO_SOURCES` become `GUIDES` and `GUIDE_SOURCES`, each a `Partial<Record<CropId, …>>`. The "no Indian places or doses" test runs over every guide. KB hrefs (`/potato#…`) don't change.
  - Home's «আলু চাষের পরামর্শ →» link points to the guide of the field shown.
- Camera (`CameraScreen.tsx`): the crop row wraps to two rows when there are more than 4 crops. The e2e test "the camera's shutter, gallery and crop switch fit on a 360×640 screen" must still pass.
- Messages that say "potato or paddy" (`/api/risk*`, `scripts/eval-field-photos.ts`) list the crops instead.

**Tests**

- A perennial `SeasonSpec`: `seasonFor` is always `during`, `validFields` keeps a perennial field with `planted: null` and drops a non-perennial one.
- `namedCrops`: «আমার ধানে দাগ» is paddy only, and «আমন ধান» is paddy.
- `questionScope` with two named crops has no crop.
- Everything else passes unchanged, apart from the `ASK_CROP` text.

**Done when** all checks pass, and Home, `/map`, `/ledger`, `/planting` and `/ask` look the same for a potato or paddy farmer. README and CLAUDE.md say that crops and weather rules are now separate.

---

## PR 2 — Smaller models (FP16 weights)

**Why.** Each model is 16 MB, which would be 80 MB for 5 crops. These measurements were made on 30 Nov 2026 on the 24 parity images (12 potato, 12 paddy). The two weight-only variants were run in **onnxruntime-web 1.30 (wasm)**, the app's own runtime, and in ONNX Runtime CPU. Full INT8 was run in ONNX Runtime CPU only.

| Variant | Size per model | Same decision as the notebook | Largest logit change |
|---|--:|--:|--:|
| Now (FP32) | 16.0–16.1 MB | 24 of 24 | — |
| **FP16 weights, computed in FP32** | **8.1 MB** | **24 of 24** | 0.05 |
| INT8 weights only, computed in FP32 | 4.3 MB | 24 of 24 | 1.72 (potato) |
| Full INT8 (activations too, dynamic or static) | 4.3–4.9 MB | only 2–9 of 12 per model | up to 12.6 |

So use FP16 weights now. **Don't quantize activations**: EfficientNet-B0 loses its decisions. INT8 weights only would be possible later, but only in the notebook, with the thresholds calibrated on the compressed model, because potato's logits move by up to 1.7.

**Changes**

- `scripts/compress_model.py <in.onnx> <out.onnx>` (`pip install onnx numpy`). This is the tested version:

  ```python
  import sys
  import numpy as np
  import onnx
  from onnx import TensorProto, helper, numpy_helper

  def fp16_weights(model):
      """Every float32 weight stored as float16, cast back to float32 inside the graph: half the file,
      the same float32 arithmetic."""
      g = model.graph
      keep, casts = [], []
      for init in g.initializer:
          arr = numpy_helper.to_array(init)
          if arr.dtype == np.float32 and arr.size > 16:
              assert np.abs(arr).max() < 65504, init.name   # float16's range
              half = numpy_helper.from_array(arr.astype(np.float16), init.name + '__fp16')
              keep.append(half)
              casts.append(helper.make_node('Cast', [half.name], [init.name], to=TensorProto.FLOAT, name=init.name + '__cast'))
          else:
              keep.append(init)
      del g.initializer[:]
      g.initializer.extend(keep)
      nodes = list(g.node)
      del g.node[:]
      g.node.extend(casts + nodes)
      return model

  if __name__ == '__main__':
      src, dst = sys.argv[1:3]
      m = fp16_weights(onnx.load(src))
      onnx.checker.check_model(m)
      onnx.save(m, dst)
  ```

- Potato: write `public/model/crop_guardian_v2_fp16w.onnx`, point the config's `model_file` at it, and delete the 16 MB file. Do the same for paddy. The model is cached by URL in `crop-guardian-model`, so the new name makes phones fetch it once.
- When the worker loads a crop's config, it deletes the cached `.onnx` files in that crop's model folder other than the one the config names, so an update doesn't leave 16 MB behind on a farmer's phone. Potato's folder (`/model/`) is the parent of paddy's (`/model/paddy/`), so match the folder exactly, not by prefix.
- Each model card gets one line on the compression, the size and the parity result. The README's "about 30 MB" first download is measured again and updated.
- New e2e test: in showcase mode, open `/camera`, tap a sample leaf and wait for the result screen with the sample's label. It is the only test that runs the model in the browser, and every new crop adds a sample to it.

**Done when** `parity.test.ts` passes for both crops (it asserts decisions and reports logit drift) and the e2e sample test passes.

---

## PR 3 — All 64 districts

**Changes**

- `scripts/build-areas.ts`: take every district from OCHA's admin-2 pcodes instead of the 17 in `DISTRICTS`. Keep the existing slugs exactly (`bogura`, `chapainawabganj`, …). New slugs are the English name, lower-case and hyphenated. City corporations stay out (`SKIP_UPAZILA`).
- **Ids don't move.** Freeze today's ids in `src/lib/geo/ids-2026-11.json`. A test in `areas.test.ts` checks that every one of them still exists after the rebuild, with the same name.
- Bengali names the script can't match go into its `BN` table, marked as hand-written so someone can check them later. The PR says how many there are.
- Update every text that says 17 districts or "the potato belt" (grep the README, CLAUDE.md, `src/lib` and `/docs`).

**Tests**: the frozen ids; `nearestUnion` finds a union for points in Sylhet, Barishal and Khulna, and for Shibganj in both Bogura and Chapainawabganj.

**Done when** `/planting` lists 8 divisions, the map opens an upazila in a new district, and the build passes.

**You**: if Claude Code can't download the three sources (links at the top of the script), download them yourself.

---

## PR 4 — One training notebook for every crop

**Changes**

Status: built (`quantity/4-crop-notebook`). Where it differs from the text below: `CROP` defaults to `'paddy'`, and `CROP` and `SMOKE` can also come from the environment. `notebooks/crops/paddy.json` is the full paddy v2 draft. Its `labels_bn` names every class and `other`, and each dataset also has `authors`, read from Mendeley's API and arXiv; Paddy Doctor's licence is left empty until someone reads the competition's rules. A source counts at the data gate only with at least `MIN_PER_SOURCE` (10) distinct photos. `metrics.json` keeps paddy's keys and adds `export` (sizes and the PyTorch-vs-shipped comparison). The model card starts with a hand-written «Read this first» placeholder. `notebook.test.ts` checks every spec against the app's labels, and that `fp16_weights` is the script's.

Later (`quantity/4-download-data`): Drive and this computer have no room for the datasets, so the notebook downloads every dataset not in the Drive folder onto Colab's (or Kaggle's) own disk at the start of each run, from the spec's `download` (Mendeley, Dataverse, a Kaggle competition or a URL), and deletes each zip once unpacked. New per-dataset options: `only_archives` (open only these inner archives), `expected_groups` / `train_only` (a set whose near-copies the hash can't all find stays out of the tests), `mb` (another crop's smallest dataset is the one downloaded for "other") and `note`. The data gate prints each dataset's median photo size.

- `notebooks/crop_training.ipynb`, copied from `paddy_training.ipynb`. `CROP = 'brinjal'` at the top, and everything crop-specific comes from `notebooks/crops/<crop>.json`. Delete `paddy_training.ipynb` once paddy v2 has been trained with the new notebook (git keeps it).
- The spec's shape (paddy v2 as the example, abbreviated; PR 5 fills it in):

  ```json
  {
    "crop": "paddy",
    "version": 2,
    "classes": ["bacterial_leaf_blight", "blast", "brown_spot", "healthy", "sheath_blight", "tungro", "hispa", "stem_borer", "narrow_brown_spot"],
    "labels_bn": { "hispa": "পামরি পোকা", "stem_borer": "মাজরা পোকা" },
    "synonyms": { "ricehispa": "hispa", "deadheart": "stem_borer", "whitehead": "stem_borer" },
    "other_train": ["leaf_scald", "downy_mildew", "bacterial_panicle_blight"],
    "unseen": ["bacterial_leaf_streak"],
    "single_source_ok": [],
    "exclude_path_patterns": ["augment", "aug_"],
    "include_white_background": false,
    "drive_folder": "crop-guardian/paddy-data",
    "other_extra_dirs": [],
    "datasets": [
      { "folder": "RiceLeafBD", "name": "RiceLeafBD", "url": "https://data.mendeley.com/datasets/kx9rx8p2mz/1", "licence": "CC BY 4.0", "place": "Sylhet, Dhaka" },
      { "folder": "PaddyDoctor", "name": "Paddy Doctor", "url": "https://www.kaggle.com/competitions/paddy-disease-classification", "place": "Tirunelveli, Tamil Nadu, India", "only_dirs": ["train_images"] },
      { "folder": "Weeds", "name": "Rice field weeds", "url": "https://data.mendeley.com/datasets/mt72bmxz73/4", "place": "Narsingdi, Munshiganj", "other_only": true, "max_photos": 1000 }
    ]
  }
  ```

- **Data gate.** After the data cell, print the count of photos for each class and dataset. Stop if a named class has photos from fewer than 2 datasets and isn't in `single_source_ok`. You decide the final classes from this table, before any training.
- **Augmented copies.** Drop paths that match `exclude_path_patterns`. Group near-duplicates by the smallest pHash distance over the 8 rotations and flips, not plain pHash. A rotated copy has a different plain pHash, so it could otherwise sit in both train and test. Print the number of groups per dataset.
- **Per-dataset limits.** `only_dirs` reads only those folders of a dataset (Paddy Doctor's `test_images/` has no labels). A dataset with `other_only: true` feeds only "other", and `max_photos` samples it down with a fixed seed, so a 7.8 GB set doesn't swamp the classes or the Colab disk.
- **Other crops count as "other".** Add a sample of the other crops' photos to "other", so a brinjal leaf on the paddy model comes out «চিনি না». LODO still holds out whole datasets.
- **Export**
  - Write `public/model/<crop>/crop_guardian_<crop>_v<N>_fp16w.onnx` with `fp16_weights()` from PR 2, copied verbatim, and its config.
  - Compute the parity images' `expected.json` from the compressed model's ONNX Runtime session, so the app is compared with the file it ships.
  - Write `docs/model-card-<crop>.md` and `docs/<crop>-metrics.json`, with the same keys as `paddy-metrics.json`.
  - Zip the output as `<crop>_export.zip` in the repo's layout. Potato's older paths stay as they are.
- Report how many test-split decisions change between PyTorch and the compressed ONNX (expect 0).
- The model card lists every dataset with its authors, link, licence and place.
- `SMOKE = True` still runs every step on a CPU in a few minutes.

**Done when** `jupyter nbconvert --to notebook --execute` with `SMOKE = True` and `CROP = 'paddy'` finishes locally.

---

## PR 5 — Paddy v2 with pests

**Postponed (21 Dec 2026) until after the final submission.** Paddy stays on v1 (`confirmDiseases: false`) until then; maize (PR 7), mango (PR 8) and the coverage page (PR 10) go first.

**Data** (download into `MyDrive/crop-guardian/paddy-data/`; only the originals). The notebook names each dataset after its zip, so the spec's `folder` is the zip's name without `.zip`. In Drive now: `RiceLeafBD.zip`, `RiceLeafDisease-BD5.zip`, `Dhan-Shomadhan.zip`, `BacterialFungal.zip` (Bacterial and Fungal, v2), `StemBorer.zip`, `Weeds.zip`; `PaddyDoctor.zip` is still to come.

| Dataset | Place | Adds | Note |
|---|---|---|---|
| RiceLeafBD, RiceLeafDisease-BD5, Dhan-Shomadhan | Sylhet, Dhaka, Savar | the 6 classes today | as now |
| [Rice Leaf Bacterial and Fungal Disease Dataset](https://data.mendeley.com/datasets/hx6f852hw4/2) (v2) | Sirajganj, Pabna, Jul–Oct 2023 | hispa, narrow brown spot, leaf scald, and 5 classes paddy already has | 1,701 originals plus 5,188 augmented: keep the originals. RiceyLeafDisease (`t46kkgh2yw`) has the same authors, places and 1,701 originals. Use one of the two, never both, or LODO leaks. |
| [Rice stem borer symptoms](https://data.mendeley.com/datasets/hnfjs42d5g/1) | Bangladesh | healthy, dead heart, white head | the 2,096 originals only |
| [Paddy Doctor](https://www.kaggle.com/competitions/paddy-disease-classification) (Kaggle competition `paddy-disease-classification`) | Tirunelveli, Tamil Nadu, India | hispa, dead heart (stem borer), bacterial leaf streak, plus blast, brown spot, BLB and tungro | the second source for the pests. Another country makes a hard LODO fold. Use `train_images/` only (`test_images/` has no labels). Map `dead_heart` → `stem_borer` and `hispa` → `hispa`; `bacterial_leaf_streak` is the unseen test; `downy_mildew` and `bacterial_panicle_blight` are trained as "other" (`other_train`). Licence and credit as the competition's data page states. |
| [Rice field weeds](https://data.mendeley.com/datasets/mt72bmxz73/4) | Narsingdi, Munshiganj | — | feeds "other" only, so a photo of a weed comes out «চিনি না». `Weeds.zip` is 7.8 GB: sample at most about 1,000 photos (`max_photos`). |

**Classes** (decide from the notebook's table):

- the 6 classes paddy has now
- `hispa` (পামরি পোকা)
- `stem_borer` (মাজরা পোকা): dead heart and white head together, because the advice is for one pest
- `narrow_brown_spot`, which is no longer the unseen test
- `leaf_folder` (পাতা মোড়ানো পোকা), only if a second source has it

The unseen test becomes a disease none of the sources trains: Paddy Doctor's `bacterial_leaf_streak`. Leaf scald stays in "other".

**App**

- `PHOTO_SPECS.paddy`: the new labels; photo steps that cover a leaf, tiller or panicle («দাগ বা পোকার ক্ষতি যেখানে, সেটাই কাছ থেকে তুলুন»); and a validation line from the new LODO numbers.
- `content.ts`: the new classes, following the pest rule above. The source is the Bengali brochure by BRRI, CIMMYT and Virginia Tech (2024), *Destructive insect pests and diseases of rice and their integrated management*, <https://hdl.handle.net/10883/34977>.
- `questions.ts`: one hallmark question per new class, for example hispa's white parallel streaks, and stem borer's dried central shoot that pulls out or white empty panicle. The test "can narrow any two paddy classes down to one" must still pass. Each disease and pest, old and new, gets `confirms` (brown spot has no hallmark question yet), and `PHOTO_SPECS.paddy.confirmDiseases` becomes `true` unless v2's LODO numbers justify `false` ([rules](#rules-for-every-pr)).
- Drawings: a `RiceArt` kind for each new class, used in `CandidateThumb` and `AnswerArt`.
- `/paddy` guide in `cropGuides.ts`, KB, eval, audio script, and 3 showcase samples.

**You**

1. Download the datasets. Paddy Doctor needs a free Kaggle account that has accepted the competition's rules; save it as `PaddyDoctor.zip`.
2. Run the notebook in Colab (T4, about 1–2 hours with LODO).
3. Unzip `paddy_export.zip` at the repo root.
4. Read the new advice.

---

## PR 6 — বেগুন (brinjal)

**Data**

| Dataset | Place | Classes | Note |
|---|---|---|---|
| [BrinjalFruitX](https://data.mendeley.com/datasets/ngc58fsxgd/1) | Bogura, Dhaka | fruit: shoot and fruit borer (725), healthy, wet rot, cracking, Phomopsis | fruit photos |
| [Brinjal leaf disease](https://data.mendeley.com/datasets/6k94t3fydy/1) | Meherpur, Joypurhat, Savar, Dhaka | Alternaria, Cercospora, downy mildew, powdery mildew, Phomopsis, healthy | 500 per class |
| [Eggplant leaf disease](https://data.mendeley.com/datasets/pvsv534ccg/2) | Ashulia, Narsingdi and nearby | Cercospora, curl, flea beetle, hadda beetle, jassid, Mg deficiency, Phomopsis, TMV, tobacco caterpillar, Verticillium wilt, healthy | pests on leaves |
| [Brinjal leaf and fruit](https://data.mendeley.com/datasets/nft66vt53x/2) | Bangladesh | aphids, Cercospora, defect fruit, early blight, healthy fruit, healthy leaf, Mg deficiency, mosaic, Phomopsis, Phytophthora, powdery mildew | `RawDataset` only |
| Leave out | | `mn8vfr9bw2` (originals and augmented copies mixed in each folder), `pwvpb658rm` (one "fungal" class is too broad) | |

**Likely classes**

- Two or more sources: `healthy`, `cercospora_leaf_spot`, `phomopsis_blight` (leaf and fruit), `alternaria_leaf_spot` (one set says Alternaria leaf spot, another early blight; both are Alternaria, so check the photos before merging them), `powdery_mildew`, `mosaic_virus` (TMV and mosaic).
- One source, but on `single_source_ok` because it is the main brinjal pest: `shoot_fruit_borer`.
- The other pests (jassid, aphid, beetles, caterpillar) get a class only if they pass the data gate; otherwise they go into "other". Mg deficiency goes into "other".

**App**

- Crop `brinjal` (বেগুন), with no weather rule. Its season `brinjal` counts from transplanting, with a draft window of +15 to +180 days and all year without a date. Check both against BARI and note the source in a comment.
- Photo steps: «দাগওয়ালা পাতা বা ফুটো হওয়া ফল/ডগা কাছ থেকে তুলুন», twice.
- The camera's green-share check would refuse a purple fruit. Give `PhotoCropSpec` a `leafCheck: false` option, or a lower `leafNearFraction`, measured on the fruit parity images the way `qualityParity.test.ts` measures paddy's.
- `CROP_WORD`: বেগুন. Content with BARI sources, questions, drawings, `/brinjal`, KB, eval, audio and samples.
- **Officer cases.** `"case"."crop"` has `CHECK ("crop" IN ('potato', 'paddy'))` (`scripts/migrate-cases.ts`), so a brinjal case sent to the officer fails in the database. Add a migration that drops that constraint and adds one listing the new crop too (or none, with `parseCaseUpload`'s `isCropId` as the check, as `"report"` does), and run `npm run db:migrate` before the crop joins `PHOTO_CROPS`. PRs 7 and 8 need the same for maize and mango.

**You**: download; run Colab; unzip; find BARI's brinjal pages for the advice; read the advice.

**Landed (13 Dec 2026, v1 from `crop_training.ipynb` on 12 Dec).** Seven classes: healthy, cercospora, phomopsis, alternaria, powdery mildew, mosaic, shoot and fruit borer. What the data turned out to be:

- **EggplantLeafDisease (`pvsv534ccg`) is background-removed cut-outs on white**, though the plan read it as field photos with pests on leaves. The notebook's white-background filter goes by folder name, and its folders aren't named so. v1 ships with it, stated in the model card: its LODO row and the whole unseen test (verticillium wilt, all 160 from it) were measured on cut-outs. A pixel-based white-background check belongs in the next spec version only, since the v1 runs must resume on their saved splits.
- Verticillium wilt came out confidently as phomopsis 128 of 160 times, so phomopsis's confirming question asks for its own black pinpoint dots, and is asked first.
- The other pests (jassid, aphid, flea and hadda beetles, tobacco caterpillar) are in "other" (`other_train` in `brinjal.json`), as are Mg deficiency, downy mildew, leaf curl, phytophthora, wet rot and cracked or defective fruit.
- The camera's green-share checks are off for brinjal (`leaf: { absent: 0, near: 0 }`); three dataset leaves held against a wall are too dark for the unchanged limit of 60, and three cut-outs too bright, listed in `QUALITY_EXCEPTIONS`. So the showcase has two samples, not three.
- No Bengali BARI page was found. The borer's advice follows the BARI/AVRDC IPM papers (TB28 and the farmers' guide), phomopsis's the BARI Gazipur study (Islam et al. 2020: carbendazim group, no brands or doses), the season the DAE/BAMIS fruit-rot calendars. The other diseases' advice is `toCheck`.
- Which 2 decisions the FP16 export changed is not known yet: the notebook now lists them (`export.changed`, PR #37), and brinjal is to be re-run on its Colab account to see them.

---

## PR 7 — ভুট্টা (maize)

**Data**

| Dataset | Place | Classes | Note |
|---|---|---|---|
| [MLD](https://data.mendeley.com/datasets/3myfctrgk3/1) | Jhenaidah, Feb 2026 | blight, fall armyworm (525), gray spot, healthy | resized to 640×480 |
| [Seasonal Corn Leaf Disease](https://data.mendeley.com/datasets/vy629dngm8/1) | Gurudaspur, Natore | healthy, bacterial leaf streak, common rust, gray leaf spot, maize chlorotic mottle virus | |
| [Maize leaf, multi-format](https://data.mendeley.com/datasets/sb4wwjs8bz/1) | Bangladesh, June 2026 | northern and southern leaf blight, common rust, gray leaf spot, leaf blight, eyespot, Curvularia, maize streak, bacterial leaf streak, healthy | the page gives no counts; check for originals |
| [KaraAgro AI Maize](https://doi.org/10.7910/DVN/CXUMDS) (CC0) | Ghana | fall armyworm damage, maize streak, healthy | the second fall-armyworm source. It is a detection set, so use image-level labels. |
| Leave out | | `hmkd6nbngr` ("collected from various sources", so it may hold web or lab photos) | |

**Likely classes**: `healthy`, `fall_armyworm` (ফল আর্মিওয়ার্ম), `gray_leaf_spot`, `leaf_blight` (northern corn leaf blight with the sets' "blight"), and `common_rust`. Add `bacterial_leaf_streak` and `maize_streak` if they pass the gate.

**App**

- Crop `maize` (ভুট্টা), with no weather rule. Season `maize`: a draft of sowing +10 to +150 days, and 15 Nov – 31 May without a date (rabi). Check both against BWMRI.
- Maize leaves are narrow like rice, so measure `leafNearFraction` on its parity images.
- Sources: the nationally endorsed fall armyworm IPM fact sheet (from CIMMYT's *Fighting Back Against Fall Armyworm* project, with DAE and BWMRI), and the Bengali brochure *Destructive insect pests and diseases of maize and their integrated management*, from the same CIMMYT series as the rice one.

**Landed (21 Dec 2026, v1 from `crop_training.ipynb` on 12 Dec).** Six classes: healthy, fall armyworm, grey leaf spot, leaf blight, common rust, bacterial leaf streak; eyespot and maize streak trained as "other", chlorotic mottle virus unseen. What the data turned out to be:

- LODO accuracy 23–45%, with 10–24% confident wrong answers, so `confirmDiseases: true` and one confirming question per class; fall armyworm's (windowpanes, holes, droppings in the whorl) is asked first. The FP16 export changed no decisions.
- The unseen virus came out confidently healthy 14 of 89 times, and a healthy result is never held back, so a healthy maize result asks the farmer to look in the whorl and to show yellow-striped leaves to the officer.
- KaraAgro (Ghana) is 8,196 of 14,103 photos, and its parity photo is a rotated copy with black corners: its augmented copies may not have been dropped. Both leaf blight parity photos look more like armyworm feeding. Both are in the model card; neither changes v1.
- Maize leaves were not too narrow: all 12 parity photos pass potato's camera limits, so maize keeps them and has no quality exceptions. Three showcase samples: a field photo of a healthy leaf, grey leaf spot (whose spots don't look like the question's boxes, so the e2e test answers "no") and the unseen virus.
- The fall armyworm fact sheet was not found. Armyworm and leaf blight follow the Bengali BWMRI–CIMMYT brochure (2024, hdl.handle.net/10568/155539) without its doses and brands (its brands are now in the guard); rust is only named there, grey leaf spot and bacterial leaf streak not at all, so their advice is `toCheck`. The season (sowing +10 to +150 days, 1 Nov – 31 Jul without a date) is a draft from the brochure and the BAMIS maize calendars.
- No Bangladeshi record of bacterial leaf streak was found: its result sends the farmer to the officer, and it stays out of the area reports and their SMS (`unreported` in `PHOTO_SPECS`) until BWMRI confirms it.
- Grey leaf spot's SMS name is «ভুট্টায় ছাইদাগ»: «ভুট্টায় ধূসর দাগ» is 2 characters over one SMS.
- The brochure's chemical groups for leaf blight are left out: the result and the guide say to ask the officer which fungicide.

---

## PR 8 — আম (mango)

**Data**

| Dataset | Place | Classes | Note |
|---|---|---|---|
| [MangoLeafBD](https://data.mendeley.com/datasets/hxsnvwty3r/1) | 4 orchards (SAU, JU, Udaypur, Itakhola) | anthracnose, bacterial canker, cutting weevil, die back, gall midge, powdery mildew, sooty mould, healthy | 4,000 images of about 1,800 leaves, with zoomed and rotated copies mixed in. After dedup the group count should be near 1,800; if not, keep it out of the test folds. Images are 240×320. |
| [MLD-BD](https://data.mendeley.com/datasets/rjr2jvhdfy/2) | Rajshahi, Chapainawabganj, Mymensingh | anthracnose, bacterial canker, die back, gall midge, healthy | the primary set only (600 per class) |
| [Mango_Leaf_Bd](https://data.mendeley.com/datasets/9v2jh3mnx9/2) | Khwaja Yunus Ali University (place not stated) | healthy, anthracnose, gall midge, powdery mildew | originals only (500 per class) |

**Likely classes**: `healthy`, `anthracnose`, `gall_midge`, `powdery_mildew`, `bacterial_canker` and `die_back`, each in 2–3 sets. Cutting weevil and sooty mould have one source: sooty mould becomes the unseen test, and cutting weevil goes into "other".

**App**

- Crop `mango` (আম), perennial (from PR 1): no date, a field called «আমবাগান», and the Home panel without weather.
- `CROP_WORD` has exact words only: আম, আমের, আমে, আমগাছ, আমবাগান, mango. Tests: «আমার আলুতে দাগ» is potato, «আমি ধান লাগিয়েছি» is paddy, «আমের পাতায় দাগ» is mango.
- Advice sources from BARI's fruit research in Rajshahi and Chapainawabganj.

**Landed (22 Dec 2026, v1 from `crop_training.ipynb` on 12 Dec).** Six classes: healthy, anthracnose, gall midge, powdery mildew, bacterial canker, die-back; cutting weevil trained as "other", sooty mould unseen. What the data turned out to be:

- LODO accuracy 61–72% (MLD-BD 61.4%, MangoLeafBd2 71.7%), with 4.5–12.4% confident wrong answers, so `confirmDiseases: true` and one confirming question per class. MangoLeafBD (CC BY-NC 3.0) is train only and has no LODO row. The FP16 export changed 3 of 1,070 decisions; the model card gives the count only, not the list.
- Sooty mould is at chance for p_other (AUROC 0.50): 85% «চিনি না», but 59 of 492 confidently powdery mildew. So powdery mildew is asked first and asks for white or grey powder that comes off on a finger, its "no" points to a black coating and sap-sucking insects, and a healthy mango result asks about the black coating. Both powdery mildew parity photos look to us more like sooty mould.
- Every photo is a picked leaf on white or paper, so the camera asks for a picked leaf, on light paper if possible. "Come closer" is at a green share of 0.2 (the healthy parity photos fill 0.23–0.28); one canker leaf on grey paper (luma 58.7) is a quality exception. Five camera chips now fit one row at 360 px.
- The perennial season from PR 1 is used for the first time: «আমবাগান», no date, one button. «আম» in the assistant takes only the listed endings, so আমার, আমি, আমরা and আমন aren't mango (tested).
- BARI's fruit-research pages and the DAE PDFs could not be reached. Advice follows one BARI (RARS Burirhat) and BAU study of mango nursery seedlings in four districts (Sarker, Islam and Hossain, *J. Agric. Sci.* 2016, doi:10.5539/jas.v8n1p205), without its brands, doses or chemical groups: it tested seedlings, and the guide says so. The results say to ask the officer which fungicide; only the guide mentions the Trichoderma biofungicide. Canker, gall midge and the die-back pruning have no Bangladeshi source: `toCheck`.
- SMS names fit one SMS: «আমে এনথ্রাকনোজ» (the label's «অ্যানথ্রাকনোজ» is 2 characters too long), «আমে পাউডারি», «আমে ক্যাংকার», «আমে আগা মরা», «আমে গল মাছি».

---

## PR 9 — «এলাকার খবর» (area reports)

**What**

- A confident non-healthy result, or one narrowed down by the answers, offers «এলাকার হিসাবে যোগ করব?» with one tap.
- The phone sends the date, union, crop and class. It never sends the photo, and nothing finer than the union.
- Only signed-in phones can report, as `risk-v2-plan.md` recommends. Each phone counts once per crop and class every 14 days.

**Shown**

- Counts for the last 14 days, per union only when at least 3 phones have reported, and per upazila only when at least 5 have.
- Labelled «যাচাই হয়নি», and never added to officer-confirmed cases.
- On the map, the crop toggle now lists every crop; crops without a rule show counts only.
- On Home, for the farmer's crops, for example «আপনার উপজেলায় ১৪ দিনে: মাজরা পোকা ৫ জন (যাচাই হয়নি)».

**SMS**

- A text goes out when a crop and class in the farmer's upazila first reaches the threshold in a 14-day window, for crops in their fields.
- One text per upazila, crop and class per window, sent in the same 16:00 cron as the weather alerts.
- At most 70 characters, using a short `smsName` per class. A test checks every crop × class combination.

**Storage**

- A `"report"` table, created by `npm run db:migrate`.
- `POST /api/reports`, for signed-in phones only.
- The pure rules go in `src/lib/reports.ts`: `parseReport`, `countsByArea` with the thresholds, `reportSms`, plus the state of texts already sent.
- A `source` column (`'photo' | 'answer'`), so risk v2's "first sighting" can reuse the table later.

**Should, if time**: let officers give a verdict for every crop: pick the class, or «এটা নয়». Confirmed counts are shown beside the unverified ones and never mixed with them. The verdict is potato-only today (`cases.ts`, `officer/page.tsx`, `confirmedCounts`).

**Tests**

- Counts below the thresholds are hidden.
- Nothing finer than a union is stored or shown.
- One report per phone per window, and one SMS per window.
- No SMS for crops that aren't in the farmer's fields.
- The SMS length test above.

---

## PR 10 — Coverage on `/docs`, README and CLAUDE.md

- `/docs` gets a coverage table, built at build time from `docs/<crop>-metrics.json` (`docsData.ts`). Its columns: crop, named classes (pests marked), datasets and places, held-out test accuracy, LODO range, share of the unseen class called «চিনি না», and field test. Potato shows "not measured" wherever its external notebook gave nothing.
- Data credits: every dataset with its authors, link and licence, on `/docs` and in each model card. CC BY 4.0 requires this.
- README: the section "Why potato late blight" becomes "Why these crops". It covers the rule (Bangladeshi real-field photos, 2+ datasets per class, LODO measured), the screens table and a limitations row per crop.
- CLAUDE.md: crops versus weather rules, the notebook, and the crop checklist.
- The guide's «এক নজরে» and `FirstRunIntro` name the crops.

**Landed (22 Dec 2026).** `/docs` has «Crops and photo models» (per crop: names, pests marked, datasets and places, test split, the range on a dataset it never saw with the worst misleading share, the unseen class called unknown, field photos) and «Data credits», both read from each model card's "### Datasets" table and `docs/<crop>-metrics.json`. Potato's and paddy v1's cards had no credits table: added by hand (potato's dataset is Shabrina et al., Java, CC BY 4.0, checked on Mendeley's API; paddy's from `paddy.json`). A test fails if a `PHOTO_CROPS` crop has no credit with a link and a licence. The guide's «এক নজরে» and the intro name the crops from `PHOTO_CROPS`. README's "Why these crops" holds the rule and a coverage table; CLAUDE.md has the checklist for adding a photo crop.

---

## PR 11 — Follow-up outcome and photo donation (Should)

- Home's 5–14-day `FollowUpCard` asks «আগের চেয়ে কেমন?» with বেড়েছে / একই / কমেছে / সেরে গেছে, plus a new photo. The answer is kept on the phone with the first diagnosis.
- A signed-in farmer who says yes to «ছবি দুটো দিয়ে মডেল ভালো করতে দেবেন?» (asked every time) uploads both photos, the outcome and the app's result to a `"donation"` table.
- `scripts/export-donations.ts <dir>` writes folders per crop and app result, for `eval-field-photos.ts`. They go to the notebook only after someone has labelled them; they are never used for training unlabelled.

---

## Later (Could)

- **Insect photo mode («পোকা চিনুন»)**: a photo of the insect itself. Sources: the [Paddy Field Pest dataset](https://data.mendeley.com/datasets/y5hwbhrn5m/3) (brown planthopper, green leafhopper, leaf folder, rice bug, stem borer, whorl maggot; augmented copies mixed in) and, as the second source, the full Paddy Doctor release on IEEE DataPort, which has stem borer and leaf roller classes the Kaggle copy lacks. Insect photos skip the green check.
- **Potato v3** with the new notebook: the Indonesian set, [BARI Chattogram](https://data.mendeley.com/datasets/d5b3fzpw3g/1) (soft rot, late blight, leaf roll, PVX, PVY), [Peru](https://data.mendeley.com/datasets/kh8xjh2zyh/1) and [Ethiopia](https://data.mendeley.com/datasets/v4w72bsts5/2) for late blight. Find out first how notebook 03/04 made `early_blight`.
- **A bulk SMS provider** in place of the single SMS Gate phone.

**Not in this plan**: wheat (one Bangladeshi photo dataset, and Bangladesh already runs a wheat blast warning system with BWMRI, BMD and DAE), new weather rules, and potato risk v2.

## Decisions

Claude Code uses these defaults unless you change them.

1. **Area reports come from signed-in phones only.** Default: yes, as `risk-v2-plan.md` recommends, because a number counts once and nothing can be faked from an anonymous phone. The alternative gets more reports, but spam is easier.
2. **"Not needed" for insecticides.** `saysNoNeed` doesn't cover কীটনাশক today. Default: add it, so no text says an insecticide isn't needed, as for fungicides. The alternative is to allow BRRI's own line about not spraying when natural enemies (spiders, lady beetles) are present, quoted with its source.
3. **Officer verdict for every crop** (PR 9's "Should"). Default: later, because this plan doesn't depend on officers.

---

## How to run this with Claude Code

1. Commit this file on `main` as `docs/quantity-plan.md`.
2. Use one session per PR. A first prompt, for PR 1:

   ```text
   Read CLAUDE.md, README.md and docs/quantity-plan.md. Do PR 1 (crops without a weather rule) only.
   Start in plan mode: list the files you will change and the tests you will add, then wait for my OK.
   Follow "Rules for every PR". Finish with npm test, npm run typecheck, npm run lint,
   npm run test:e2e and npm run build. Update README.md and CLAUDE.md, commit on branch
   quantity/1-crop-registry and open a PR.
   ```

3. For a crop, start while Colab trains:

   ```text
   Do PR 6 up to the model: the crop's registry entry, content, questions, drawings, guide, KB and eval.
   Leave brinjal out of PHOTO_CROPS. Don't merge.
   ```

   Then, after unzipping the export at the repo root:

   ```text
   brinjal_export.zip is unzipped at the repo root. Finish PR 6 against the crop checklist.
   ```

4. Open each PR's Vercel preview on a real phone before merging.
5. When something in this plan is wrong (a class with too few photos, a name that doesn't match), ask Claude Code to fix the plan in the same PR.

## Your steps

**Week 1**

- [ ] Download the Mendeley zips into Google Drive:
  - [x] paddy: `hx6f852hw4` (`BacterialFungal.zip`), `hnfjs42d5g` (`StemBorer.zip`), `mt72bmxz73` (`Weeds.zip`)
  - brinjal: `ngc58fsxgd`, `6k94t3fydy`, `pvsv534ccg`, `nft66vt53x`
  - maize: `3myfctrgk3`, `vy629dngm8`, `sb4wwjs8bz`
  - mango: `hxsnvwty3r`, `rjr2jvhdfy`, `9v2jh3mnx9`
- [ ] Download Paddy Doctor (Kaggle competition `paddy-disease-classification`, as `PaddyDoctor.zip`) and KaraAgro AI Maize (Harvard Dataverse).
- [ ] Collect the advice sources:
  - the BRRI–CIMMYT rice brochure (2024, Bengali) and the maize one from the same series
  - the DAE fall armyworm IPM fact sheet
  - BARI pages for brinjal and mango

**Weeks 2–3**

- [ ] Run Colab for each crop and unzip the exports.
- [ ] Read each crop's Bengali advice before merging.

**Week 4**

- [ ] Record the video. Show «চিনি না» on an unseen disease, an area report on the map, and the coverage table.
