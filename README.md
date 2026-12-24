# সবুজবিধি (Sobujbidhi)

<img src="public/logo.png" alt="সবুজবিধি — মাঠের সৎ ডাক্তার" width="300">

The name means "green rule" (সবুজ, green; বিধি, rule or prescription). The app was called Crop Guardian until November 2026; browser storage keys, cache names and IndexedDB still use `crop-guardian`, so phones keep their fields, sprays and saved cases. The logo is `src/app/icon.svg` (also the favicon, and `LogoMark` on Home); `src/app/apple-icon.png` and `public/logo.png` are rendered from it.

**মাঠের সৎ ডাক্তার** — a Bengali, mobile-first UI for advising potato farmers on late blight, and paddy farmers on rice blast: daily risk from the weather, leaf photo diagnosis that admits uncertainty (potato, and paddy, brinjal, maize and mango as experiments, see [Paddy diagnosis](#paddy-diagnosis), [Brinjal diagnosis](#brinjal-diagnosis), [Maize diagnosis](#maize-diagnosis) and [Mango diagnosis](#mango-diagnosis)), an area risk map, and a season ledger. Every number on screen comes from a real source: the weather forecast, the farmer's own records on the phone, or cases an agriculture officer has confirmed. There is no sample or demo data.

Built with Next.js (App Router), TypeScript and Tailwind CSS v4.

## Why these crops

The app started with one crop and one disease done honestly, potato late blight, and grows a crop at a time by a fixed rule rather than many crops thinly.

- **Potato is a main winter crop of northern Bangladesh**, and late blight (নাবি ধসা) is its most destructive disease. A 16-district survey found it cuts yields by up to 30% ([Potato Research, 2022](https://doi.org/10.1007/s11540-022-09581-w)). It is driven by the weather, so it can be forecast: fog and cold, wet spells in December–January spread it within days. Whether a quiet forecast can also save calendar sprays is not shown: the rule calls danger in most winter weeks and isn't validated against outbreaks ([docs/rule-comparison.md](docs/rule-comparison.md)), so the app never says a spray isn't needed.
- **Paddy, brinjal, maize and mango** joined for their photo diagnosis (paddy also has a draft blast rule). Each was added only when it met the rule below, and each says how well it does on photos it has never seen.

**The rule for a crop's photo model** ([docs/quantity-plan.md](docs/quantity-plan.md)):

1. Bangladeshi photos, from public datasets with a licence that allows it.
2. Every class from at least two datasets (the notebook's data gate), so the model can't learn one dataset's camera instead of the disease. Maize's fall armyworm is the one allowed exception (KaraAgro only).

Potato (Indonesian field photos) and paddy v1 predate the rule; paddy v2 follows it.
3. Leave-one-dataset-out (LODO) measured and written at the top of the model card. That number, not the test split, sets `confirmDiseases`: with low LODO numbers the app names a disease only after the farmer confirms its hallmark.
4. Advice from a Bangladeshi source, or marked `toCheck`.

| Crop | Classes (pests in italics) | Test split | A dataset it never saw | Field photos |
|---|---|--:|---|---|
| Potato | late blight, early blight | not measured | not measured (one dataset) | 67 BARI station photos ([docs/field-photo-test.md](docs/field-photo-test.md)) |
| Paddy | bacterial leaf blight, blast, brown spot, sheath blight, tungro | 98% | 9–37%, up to 43% misleading | none yet |
| Brinjal | cercospora, phomopsis, alternaria, powdery mildew, mosaic, *shoot and fruit borer* | 89% | 23–83%, up to 37% misleading | none yet |
| Maize | *fall armyworm*, grey leaf spot, leaf blight, common rust, bacterial leaf streak | 94% | 23–45%, up to 24% misleading | none yet |
| Mango | anthracnose, *gall midge*, powdery mildew, bacterial canker, die-back | 99% | 61–72%, up to 12% misleading | none yet |

`/docs` builds the same table, and every dataset's credit, from the model cards and `docs/<crop>-metrics.json`, so it can't drift from them.

The pieces are built to grow:

- **More crops and diseases.** Crops are a registry (`src/lib/crops.ts`). A crop and its weather rule are separate, so a crop with no validated rule (most of them) can still be added: Home shows it without a risk, and `/planting`, the camera and the assistant list it like the others. Tree crops (no planting date) are supported, and mango is the first.
- **More photo classes and crops.** Each crop's photo model, classes and thresholds come from its own exported config (`src/lib/diagnosis/crops.ts`). New crops and model versions are trained by one shared notebook, [`notebooks/crop_training.ipynb`](notebooks/crop_training.ipynb), from a spec per crop (`notebooks/crops/<crop>.json`); paddy v1 came from [`notebooks/paddy_training.ipynb`](notebooks/paddy_training.ipynb). Pests are classes like any other: brinjal's shoot and fruit borer, maize's fall armyworm and mango's gall midge are the first.
- **Every place.** The area list covers all 64 districts, down to unions, so a farmer anywhere can pick their own union for the forecast.

See [Limitations and next steps](#limitations-and-next-steps) for what is not yet validated.

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
npm test         # unit tests (node:test)
npm run test:e2e # smoke test in your installed Chrome at 360×640: builds, then starts in showcase mode
npm run typecheck
npm run lint
```

On a locked-down network `npm install` can fail because `onnxruntime-node` (used only by the parity test) downloads its GPU files from NuGet. Set `ONNXRUNTIME_NODE_INSTALL_CUDA=skip` first.

## Screens

| Route | Screen |
|---|---|
| `/` | Home: today's live risk at the farmer's union for each field in season (a chip per field), 5-day forecast, today's decision; a 4-card intro on first open |
| `/camera` | Leaf photos (top, then underside) and on-device diagnosis |
| `/result/uncertain` | "Not sure": the candidates the photos left, or, for a potato disease the photos were sure of, a neutral «ছবি দেখে নিশ্চিত হওয়া যায় না» that names nothing before the question |
| `/questions` | Short questions that narrow the candidates (up to two for potato, up to five for paddy, up to seven for brinjal, up to six for maize and mango), and the hallmark question that confirms a potato, brinjal, maize or mango disease or pest |
| `/result` | Final diagnosis, including "healthy"; for a disease, «এলাকার হিসাবে যোগ করব?» (see [Area reports](#area-reports-এলাকার-খবর)) |
| `/unknown` | Can't identify: send to agriculture officer |
| `/map` | The unions of the farmer's upazila (Shibganj, Bogura, until one is chosen): today's weather risk per crop (আলু · ধসা / ধান · ব্লাস্ট), officer-confirmed cases, and farmers' own reports apart from them («যাচাই হয়নি») |
| `/ledger` | A field's season (`?field=potato\|boro\|aman`) from the real weather and the sprays the farmer logged |
| `/planting` | "আমার জমি": the farmer's place (district → upazila → union, `?d=`/`?u=` are the steps), and their fields: crop (আলু, or ধান with বোরো/আমন) and planting date, one tap from আজ, ১/২/৩ সপ্তাহ আগে or ১ মাস আগে, or «অন্য তারিখ» for day/month/year (`?season=` opens one). No date is picked beforehand, so today isn't saved by mistake |
| `/guide` | How to use the app, in plain Bengali, each part read aloud |
| `/potato` | Potato growing advice for Bangladesh: planting, varieties, late blight, wilt, harvest, storage, stored-tuber diseases, with sources (one page per crop with a guide, `src/app/[crop]`) |
| `/ask` | «কৃষি সহায়ক»: spoken or typed questions answered in Bengali from the app's own advice, with sources, and read aloud |
| `/docs` | How it works, in English, for judges, partners and agronomists: the evidence and how AI is used |
| `/sign-in` | Mobile number, then the SMS code (`?next=` is where to go after) |
| `/account` | The signed-in number and role, SMS risk alerts on/off, sign out (the first row of `/settings`) |
| `/settings` | Opened from the gear on Home: links to the account and to place and fields, read-aloud speed, reading by itself and Bengali voice check, text size, install, show the intro again, clear this phone's data (see [Settings](#settings)) |
| `/officer` | Agriculture officers only: where farmers' cases will be listed |

Home, the map, the ledger, the guide, `/planting`, `/potato` and `/account` share a bottom nav that stays on screen: হোম · ম্যাপ · ছবি · হিসাব · প্রশ্ন. ছবি (`/camera`) is a big round button raised above the bar. The camera and `/ask` have their own layouts without it.

## Late-blight risk

Home's risk is computed from the weather, with no ML. `src/lib/weather.ts` fetches a 5-day hourly forecast (temperature, relative humidity) at the centroid of the farmer's union (or Shibganj upazila, Bogura, before one is chosen) from [Open-Meteo](https://open-meteo.com/) (no API key, cached for 1 hour, 5 s timeout, with one more try after a dropped connection or a server error). Next's data cache answers an expired entry at once and refreshes it in the background, so a union nobody opened for days would first get an old forecast whose days are past; a forecast that doesn't start today is therefore fetched again past the cache (`freshForecast`). `src/lib/risk.ts` applies the Hutton criteria to it:

- A day **qualifies** when its min temperature is ≥ 10°C and RH ≥ 90% for ≥ 6 hours.
- **বিপদ (danger)**: the day and the day before or after it both qualify (a Hutton period).
- **সতর্ক (watch)**: the day qualifies alone, or is ≥ 10°C with 4–5 humid hours.
- **নিরাপদ (safe)**: otherwise.
- Today's overall risk is today's level, raised to watch if a danger day falls within the next 2 days.

The same result is served as JSON at `GET /api/risk` (optional `lat`, `lon`, by default the farmer's union; optional `crop=potato|paddy`, potato by default; a crop without a weather rule gets a 400 naming the crops that have one). If the forecast can't be fetched, Home says so ("আবহাওয়ার তথ্য আনা যায়নি") and shows no risk at all, never an old or made-up one.

The header line under the risk and the text under today's decision are generated from the forecast numbers. When a danger day is ahead it is named from the forecast, never as a fixed weekday, with the afternoon before it. A farmer with [SMS alerts](#sms-alerts) on is promised a text then ("বুধবার থেকে ঝুঁকি বাড়বে। কাল বিকেলে SMS-এ জানাব।"); anyone else is asked to look again ("… কাল বিকেলে আবার দেখে নিন।"). The app never promises a message it won't send. On a danger day the decision's title is "আজই পাতা দেখুন", and the text makes the spray conditional on what the farmer finds ("পাতায় দাগ পেলে ২ দিনের মধ্যে স্প্রে করুন"; for paddy, "পাতা আর শীষে দাগ পেলে দ্রুত স্প্রে করুন"), because the rule isn't field-validated. The card has a "পাতার ছবি তুলুন" button for that crop above "আজ স্প্রে করেছি", and on those days the big camera button under the card is hidden (`HomeCameraButton`, which follows the same field `FieldsGate` shows), so only the card's and the nav's remain. Both lines are kept to two lines on a phone; the tests guard their length.

Potato risk is labelled পরীক্ষামূলক (`experimental: true` in `crops.ts`) under the decision, on the map legend, on the ledger and in the SMS, as paddy's is. No text tells a farmer that spraying isn't needed or that money is saved by not spraying: a quiet day says the weather is drier and to keep checking the leaves («কয়েক দিন আবহাওয়া তুলনায় শুকনো। তবু নিয়মিত পাতা দেখতে থাকুন।»). `saysNoNeed` in `src/lib/assistant/guard.ts` recognises such text; the tests run it over every screen text, card, result, SMS and knowledge-base chunk, and the assistant drops any sentence it matches (as it drops a dose) and says to keep checking instead.

### Past weather

To check the rule against past winters, list every danger day in the last three Dec–Feb winters:

```bash
npx tsx scripts/find-hutton-periods.ts            # add --write to update docs/risk-backtest.md
```

[docs/risk-backtest.md](docs/risk-backtest.md) compares how often the app's rule and a stricter one (≥ 10 humid hours) would have alerted in those winters, using two independent sources of past weather: the Open-Meteo archive and [NASA POWER](https://power.larc.nasa.gov/) (MERRA-2, `fetchHourlyNasaPower` in `src/lib/weather.ts`). The two sources agree on only a third to a half of the danger days. NASA POWER is coarser (about 50 km) and its humidity rarely stays at 90% for long, so it finds fewer danger days, and almost none under the stricter rule. That spread is a finding in itself: the rule depends on the humidity of whichever weather model feeds it. It needs checking against a field station and real outbreak dates (see [Limitations](#limitations-and-next-steps)).

```bash
npx tsx scripts/compare-blight-rules.ts           # add --write to update docs/rule-comparison.md
```

[docs/rule-comparison.md](docs/rule-comparison.md) puts three rules side by side at Shibganj for 2019–20 and the last three winters, on both sources: the app's, the stricter one, and JHULSACAST (`src/lib/jhulsacast.ts`, CPRI's forecast for the West Bengal plains: 7-day and 5-day moving sums of humid and mild hours, the 5-day one with rain, which is why `fetchHourlyArchive` and `fetchHourlyNasaPower` also fetch hourly precipitation). For each it gives danger days, danger weeks out of the 12 full weeks from 1 Dec, the first day it fires, and the calendar sprays the ledger would count as saved. It also checks one dated outbreak report (Lalmonirhat, Feb 2020); that is one event, not a validation. The app's rule is unchanged; the comparison is there to choose it.

The same report measures the models' humidity against three Bangladesh Meteorological Department synoptic stations (Bogura 41883, Rangpur 41859, Dinajpur 41863), from NOAA's Integrated Surface Database (`src/lib/isd.ts`: 3-hourly SYNOP readings, each standing for 3 hours, RH from dew point). It compares four sources at each station: the station itself, the Open-Meteo archive, NASA POWER and the Open-Meteo Historical Forecast API (`fetchHourlyHistoricalForecast`, the live app's model replayed, from 2022). It shows humid hours by month, the most humid week, the three rules on station data, and the RH threshold on each model that matches the station's hours at 90% (`src/lib/humidityGap.ts`). That threshold is reported, not applied.

Last, the report sets a calendar of dated late-blight reports (`src/lib/outbreaks.ts`, 2016–17 to 2024–25: news reports and BAMIS warnings, each recorded as its text reads, with the earliest date of disease it implies) beside the 7-day sum of humid hours at the 11 BMD stations within 30 km of the app's unions (`scripts/outbreak-humidity.ts`). It shows which reports have station data, each winter's sums and first crossings of 60, 75, 90 and 105 hours, and a calendar baseline (whether the crossing date moves with the outbreak date). It chooses no threshold. NOAA's copy misses 7 Jan – 19 Feb 2020 at every station; for Rangpur that gap is filled from OGIMET's SYNOP archive (`src/lib/ogimet.ts`, `scripts/stationData.ts`), whose decoded readings equal ISD's wherever both exist. Every download is kept in the gitignored `.cache/` (`scripts/fetchCache.ts`), so a stopped run resumes and a rerun fetches nothing; delete `.cache/` to fetch afresh.

## Rice-blast risk (paddy, experimental)

Paddy fields get rice-blast risk from the same forecast (`src/lib/blast.ts`), with no ML and no extra request. It is a draft BLASTAM-style rule, to be confirmed with BRRI before farmers rely on it, so Home labels it "পরীক্ষামূলক". Open-Meteo has no leaf wetness, so an hour at RH ≥ 90% stands in for a wet leaf:

- A **wet hour** has RH ≥ 90% at 18–28°C. A day **qualifies** with ≥ 10 wet hours.
- **বিপদ**, **সতর্ক** (a lone qualifying day, or 7–9 wet hours) and **নিরাপদ**, and the 2-day lookahead, work as for late blight; both rules share `classifyRun`, `overallRisk` and `buildDecision` in `risk.ts`.
- The header line names the wet hours from the forecast, or says the humid hours are too cold or too hot for blast. The decision text asks the farmer to look for eye-shaped spots on the leaves, and at the panicle neck on danger days.

`src/lib/crops.ts` is the one place per crop: names and the season windows below, and, in `weather`, the crop's rule with its disease, titles, decision text and SMS words. Screens read it rather than naming আলু, ধসা or Hutton. Crops and weather rules are separate: `weather` is `null` for a crop without a rule, and everything that reads a rule (Home's risk, the map, SMS alerts, the ledger, `/api/risk`, the assistant's risk passages, the MCP risk tools) loops over `WEATHER_CROPS`. A field of a crop without a rule gets a Home panel with no risk colour and no 5-day strip: the crop's name, «এই ফসলের আবহাওয়ার ঝুঁকির খবর এখনো নেই», «নিয়মিত পাতা দেখুন। দাগ বা পোকা দেখলে ছবি তুলুন।» and a camera button for that crop (if it has a model). The map lists it in the crop toggle with the area reports only, no colours, and it gets no weather SMS or ledger. Potato and paddy have a rule; brinjal (বেগুন) has none, so a brinjal field gets this panel. Its season counts from transplanting, +15 to +180 days, and without a date it is in season all year (a draft from the DAE/BAMIS fruit-rot calendars: rabi Oct–Apr and kharif Mar–Sep, 180–210 days from seedbed). Maize (ভুট্টা) has no rule either. Its season counts from sowing, +10 to +150 days, and without a date runs 1 Nov – 31 Jul (a draft from the BWMRI–CIMMYT brochure and the BAMIS maize calendars: mostly a rabi crop, Oct–Feb around Dhaka, Dec–Mar in Chattogram, with a growing kharif-1 crop). Mango (আম) is the first tree: its season is `perennial: true`, so its field has no planting date (`Field.planted` is `null`), is always in the field, and `/planting` keeps it with one button, «জমি যোগ করুন».

```bash
npx tsx scripts/find-blast-periods.ts             # add --write to update docs/blast-backtest.md
```

[docs/blast-backtest.md](docs/blast-backtest.md) counts alerts over the last 3 Boro (Jan–Apr) and Aman (Aug–Oct) seasons for the app's rule and a looser and a stricter one. Boro is quiet (1–5 alerts a season), but the monsoon keeps Aman humid, and 40–46% of Aman days come out as danger: the rule likely needs a stricter Aman threshold, or rain and growth stage, once BRRI has reviewed it.

## Camera

`/camera` opens the phone's rear camera (`getUserMedia`) inside the leaf frame and checks every ~300 ms, on a 160 px copy of the visible frame, with no ML (`src/lib/imageQuality.ts`):

- **Light**: measured on the leaf. Mean luma of the leaf's own (green) pixels below 60 → "আলো কম", so a dark leaf on a bright background is still caught. More than 30% blown-out pixels (luma > 250) inside the leaf frame → "আলো খুব বেশি", which catches glare on a wet leaf, while a well-lit leaf on a white background passes. With no leaf in frame, the whole frame's mean luma is judged (below 60 or above 215). The 30% lets all 24 parity images through; one paddy photo on white paper has 23%.
- **Focus**: variance of the Laplacian below `BLUR_THRESHOLD` (100) → "ফোন স্থির রাখুন". In dev the values are logged to the console as `[quality]` for tuning.
- **Leaf**: share of Excess-Green (2G − R − B) pixels inside the leaf frame: almost none (< 5%) → "পাতা ফ্রেমের ভেতরে আনুন", too few → "আরো কাছে আনুন". Both limits are per crop (`leaf` in `src/lib/diagnosis/crops.ts`): "too few" is 25% for potato and 8% for paddy, whose narrow blade fills only a tenth of the frame close up. Brinjal skips both (`{ absent: 0, near: 0 }`, and no distance pill): its fruit is purple and the borer is judged on fruit and shoots. Maize keeps potato's limits: all 12 of its parity photos pass them. Mango lowers "too few" to 20%, because its narrow leaf fills 23–28% of the frame in the healthy parity photos; one canker leaf on grey paper in dim light (luma 58.7) is a quality exception. Light and focus are checked for every crop, with the same darkness limit of 60. `qualityParity.test.ts` checks that every parity image passes, except those listed in `QUALITY_EXCEPTIONS` (`src/lib/diagnosis/__fixtures__/index.ts`) with why: three brinjal leaves held against a wall indoors (too dark) and three EggplantLeafDisease cut-outs on white (too bright). Each must still fail, and none may be a showcase sample. To revisit with real brinjal field photos.

The farmer takes two photos: for potato, the top of the leaf, then the underside; for paddy, two different affected leaves (the paddy training photos are single leaves from above); for brinjal, two of whatever is affected: a spotted leaf, a wilted shoot or a bored fruit; for maize, two different spotted or eaten leaves; for mango, two affected leaves picked off and, if possible, laid on light paper (every mango training photo is a picked leaf on white or paper). Which crop the camera diagnoses comes from `?crop=` in the link, else the field Home last showed, else the first field in season (`src/lib/diagnosis/pickCrop.ts`); once more than one crop has a model, an আলু / ধান switch under the viewfinder changes it and starts a fresh pair. A photo that fails the checks asks "… তবুও রাখবেন?" before it is kept. Photos are saved on the device as JPEGs (≤ 1024 px, quality 0.85) in IndexedDB (`src/lib/captureStore.ts`), where sharing a case reads them back, and the top photo is shown on `/result/uncertain`. The last pair and its result are kept until the first photo of a new pair, so Back from a result, and «শেষ ফলাফল: আলু, নাবি ধসা» on Home and `/offline` (`LastResult`, for 14 days), still find it.

**The camera needs a secure context: HTTPS, or `http://localhost`.** Opening the dev server from a phone over `http://<LAN-IP>:3000` has no `getUserMedia`, so the screen falls back to the phone's own camera app via a file picker. To test the live camera on a real phone, use `next dev --experimental-https` or an HTTPS tunnel. If camera permission is denied, the screen shows "ক্যামেরার অনুমতি দিন" with a retry button.

### Season

Risk is shown only while a crop is in the field (`src/lib/season.ts`, windows in `crops.ts`):

| Field | Risk from | Risk until | Without a date |
|---|---|---|---|
| আলু | planting + 15 days (emergence) | planting + 100 (harvest) | 15 Nov – 15 Mar |
| বোরো ধান | transplanting + 15 (established) | transplanting + 110 | 1 Jan – 15 May |
| আমন ধান | transplanting + 15 | transplanting + 110 | 15 Jul – 15 Nov |

The paddy windows are drafts for common BRRI varieties; harvest varies by variety.

The farmer's fields are set on `/planting` and kept on the device in localStorage (`src/lib/fields.ts`): at most one per season, so the season is the field's id. The crop choice lists every crop in the registry, three to a row. A perennial season (`perennial: true` in `crops.ts`, for a tree crop such as mango; none yet) has no planting date: its field is saved with one button («জমি যোগ করুন») as `planted: null` and is always in the field. The union stays one per phone. A phone from before fields had one potato date (`crop-guardian:planting-date`); it becomes the potato field, and is kept in step with it so an older version still finds it. Without any field, Home assumes the usual potato season, as before, and asks for the union and a field.

Until the farmer chooses a union, Home shows the default upazila's risk with the place line "উদাহরণ: শিবগঞ্জ, বগুড়া", and one setup card under the header ("আপনার এলাকা আর ফসল জানান — ১ মিনিট", or just the place if a field is set) links to `/planting`. While it shows, the ledger pill doesn't ask for the planting date too. Once a union is chosen, a missing field is asked for by a smaller line under the 5-day strip.

When several fields are in season, Home shows a chip for each. The server renders every crop's header, strip and decision from the one forecast, and `FieldsGate` shows the farmer's last chip, else the riskiest. Outside every window Home shows the crop's off-season title (e.g. "এখন ধসা রোগের মৌসুম নয়") and the date alerts start, instead of a risk.

The server can't read localStorage, so Home is rendered as if no field is set, and the saved fields take over right after the page loads.

## Diagnosis

The leaf photos are diagnosed on the phone, with no server. Each crop has its own model and calibrated config, exported by a training notebook and listed in `src/lib/diagnosis/crops.ts` (potato: EfficientNet-B0, `public/model/crop_guardian_v2_fp16w.onnx` and `crop_guardian_config.json`; paddy: `public/model/paddy/`). Each model is about 8 MB: its weights are stored as FP16 and cast back to FP32 inside the graph (`scripts/compress_model.py`), so the arithmetic is unchanged. On the 24 parity images (12 per crop), in onnxruntime-node and in onnxruntime-web, every decision is the notebook's and no logit moved by more than 0.045; quantizing the activations too (INT8) lost most decisions, so it isn't done ([docs/quantity-plan.md](docs/quantity-plan.md), PR 2). The worker holds one crop's model at a time, and a diagnosis record keeps its crop, so the result screens, questions, advice and the officer's summary all follow it (records saved before paddy are potato). Classes, Bengali labels, preprocessing, temperature and thresholds are all read from the config; none are written in the code. The model's data, test metrics, calibration, conformal coverage and OOD results are in the **[model card](docs/model-card.md)**.

- `src/lib/diagnosis/worker.ts` runs [onnxruntime-web](https://onnxruntime.ai/docs/get-started/with-javascript/web.html) (wasm, one thread) in a Web Worker, so the camera never freezes. The camera screen starts it; the first time it downloads the model and the wasm (about 22 MB: the 14.2 MB wasm and an 8.1 MB model; "মডেল নামাচ্ছি… একবারই লাগবে") and keeps them in the Cache API. The model is cached by its URL, so a new file name is fetched once; after loading a crop's config, the worker deletes the other `.onnx` files cached from exactly that crop's folder (`staleModels` in `config.ts`), so an update leaves no old model on the phone. The progress bar's sizes come from `public/ort/sizes.json`, which `scripts/copy-ort.mjs` writes for the wasm and every model under `public/model/`. The wasm is copied from `node_modules` into `public/ort/<version>/` by `scripts/copy-ort.mjs` on install, dev and build: nothing comes from a CDN.
- `preprocess.ts`: shorter side to 255, centre crop 224, scale, mean/std, NCHW float32, with torchvision's rounding.
- `decide.ts` follows `decision` in the config exactly: softmax of the disease logits at temperature T, the conformal set `p ≥ 1 − qhat`, and the OOD score. A photo is **unknown** if the OOD score is over the threshold or the set is empty, **confident** if the set has one class, otherwise **uncertain**. With the current config (`1 − qhat ≈ 0.89`), one photo is never uncertain.
- `combine.ts` decides each photo on its own (the thresholds were calibrated per photo) and keeps the more cautious result: unknown > uncertain > confident. Two confident photos that disagree become uncertain with both classes.

Confident opens `/result`, uncertain `/result/uncertain`, unknown `/unknown` (`screenFor` in `src/lib/diagnosis/flow.ts`). From uncertain, `/questions` asks only the questions that split the candidates left (`src/lib/diagnosis/questions.ts`): rings inside the spots, and white growth at a patch's edge under the leaf. "জানি না" rules nothing out.

**A potato disease is never named from the photos alone** (`confirmDiseases: true` for potato in `src/lib/diagnosis/crops.ts`, because of the field-photo numbers under [Limitations](#limitations-and-next-steps)). When the photos are sure of late or early blight, `/result/uncertain` says only «ছবি দেখে নিশ্চিত হওয়া যায় না। ১টা প্রশ্নের উত্তর দিন», with no name, no candidate list and no "why" card, so nothing prompts a "yes". `/questions` then asks that disease's hallmark (`confirms` in `questions.ts`): for late blight «পাতা উল্টে দেখুন: বাদামি বা কালো দাগের কিনারায় কি সাদা তুলার মতো আস্তরণ আছে?» (at a patch's edge, because potato leaves are hairy underneath), for early blight the rings. The same holds after narrowing: when "no rings" leaves late blight, its hallmark is still asked. A "yes" shows the disease on `/result` as «ছবি আর আপনার উত্তর মিলিয়ে». "No" or "জানি না" ends at «এটা আমি চিনতে পারছি না» with the officer button; after the late-blight question it also says to look under the leaf again early tomorrow morning and take the photos again if there is white growth at a patch's edge, and to show the officer today if the patches are spreading (`notConfirmed` in `content.ts`). Only a confirmed result offers the area report or sets Home's follow-up reminder. A healthy result is never held back. In «কেন মনে হলো?», the officer's share text and `/officer`, the photos' guess reads «ছবিতে মনে হচ্ছে», never «ছবিতে মিলেছে». Brinjal, maize and mango are `confirmDiseases: true` too (see [Brinjal diagnosis](#brinjal-diagnosis), [Maize diagnosis](#maize-diagnosis) and [Mango diagnosis](#mango-diagnosis)). Paddy is `confirmDiseases: false` for now: its sure results open `/result` as before. Each new crop sets the flag from its own leave-one-dataset-out and field numbers ([docs/quantity-plan.md](docs/quantity-plan.md)).

**Pulling up or burying plants is shown only on a confirmed result.** Those steps are in `confirmedSteps` in `content.ts`, which `stepsFor` adds only when the farmer said "yes" to the hallmark (`Final.confirmed`); a test checks every crop's always-shown `steps` contain none, and that no unconfirmed result shows one. The assistant keeps to the same rule (see its guard), and the MCP server lists these steps apart, as `stepsOnceConfirmed`. Each question is read aloud once when it appears if the phone has a Bengali voice, and "প্রশ্নটা পড়ে শোনানো হচ্ছে" shows only while it plays. If one class is left, `/result` shows it as "ছবি আর আপনার উত্তর মিলিয়ে", not "ছবিতে মিলেছে", because the answers aren't calibrated like the model. A model-confident result says "ছবিতে মিলেছে", not "নিশ্চিত", since it sits next to "পরীক্ষামূলক". When the two photos disagree, "কেন মনে হলো?" says so in a sentence ("উপরের ছবিতে নাবি ধসার মতো, নিচেরটায় সুস্থের মতো"). The result is kept on the device (IndexedDB) with the photos. A healthy result's main button is «আরেকটা পাতা দেখুন» (back to `/camera` for that crop, which starts a fresh pair of photos), and «কৃষি কর্মকর্তাকে দেখান» becomes a link under it. A result whose banner isn't healthy says «৫ দিন পর হোমে মনে করিয়ে দেব» and saves `{ crop, id, date }` (the diagnosis date) in localStorage (`src/lib/followUp.ts`). From day 5 to day 14 Home shows «<n> দিন আগে <রোগ> পেয়েছিলেন — আবার পাতার ছবি তুলুন» with a camera button for that crop; a new diagnosis clears it, and after day 14 it is dropped. Under "এমন দেখায়", `/result` puts the farmer's top photo beside a 96px drawing of the disease (labelled «আঁকা ছবি», never a photo) and the disease's sign in words, so the farmer can compare. "কেন মনে হলো?" lists only real inputs: what each photo gave, today's weather risk from `/api/risk`, and the farmer's answers. Advice per class is fixed text in `content.ts` that never gives a dose (always "লেবেল অনুযায়ী") or a brand (the officer chooses the medicine; tested) and should be reviewed by an agronomist. Every potato result says "পরীক্ষামূলক: ইন্দোনেশিয়ার মাঠের ছবিতে যাচাই করা": its thresholds were fitted on Indonesian field photos, not Bangladeshi ones.

"কৃষি কর্মকর্তাকে পাঠান / দেখান" (on every result screen and at the end of the questions) uses the phone's share sheet (Web Share API) with both leaf photos and a short Bengali summary: date, place, the app's result and candidates, and the farmer's answers (`src/lib/shareCase.ts`). Where sharing isn't available it opens a WhatsApp link with the text only. Each sent case is kept on the device (IndexedDB `cases`), and uploaded to the server when the farmer is signed in (see [Cases](#cases)).

### Areas

The app covers all 64 districts in the 8 divisions: 495 upazilas and 4,815 unions and paurashavas. City corporation wards and the Sundarbans' forest ranges are left out: nobody farms there. `/planting` lists the potato divisions first (Rangpur, Rajshahi, then Dhaka), as before the other districts were added. `src/lib/areas.ts` reads `src/lib/geo/areas.json` (division → district → upazila → union, Bengali names and centroids); each upazila's outlines are in `src/lib/geo/shapes/<upazilaId>.json`, loaded one at a time by `src/lib/shapes.ts` for the map. The index is server-only.

Ids carry their district, since two upazilas are called Shibganj (Bogura and Chapainawabganj): `bogura`, `bogura-shibganj`, `bogura-shibganj.kichak`. A new district's id is its OCHA name as a slug (`coxs-bazar`, `coxs-bazar-teknaf`). **Ids never change**: cookies, cases, alerts and phones store them. `src/lib/geo/ids-2026-11.json` freezes the 1,399 ids from before the 64 districts, and `areas.test.ts` checks each still exists with the same Bengali name. Before more districts were added, union ids were bare Shibganj names (`kichak`); `unionById` still accepts them, and `npm run db:migrate` rewrites the ones saved in cases.

On `/planting`, «আমার অবস্থান থেকে বেছে নিন» asks the browser for the phone's location (10-second timeout, a coarse fix is enough), and the server action `findUnionNear` returns the union whose centroid is nearest (`nearestUnion` in `areas.ts`, haversine, within 20 km). The farmer sees its name and confirms «এটাই?» before it is saved through `chooseUnion`, as a tap on the list would. Centroids, not boundaries, so near a border it can pick the neighbour, which is why it asks. The coordinates are neither stored nor logged. A farmer who refuses permission, has no fix, or is outside the covered areas («আপনার এলাকা এখনো যুক্ত হয়নি — তালিকা থেকে বেছে নিন») picks from the list as before.

Boundaries are geoBoundaries BGD ADM4 (unions), each placed in the OCHA COD-AB upazila (2026-01-26 release) its centroid lies in; both follow the BBS 2020 boundaries. Upazilas created since (Eidgaon, Lalmai, Guimara, Dasar, Madhyanagar, Shantiganj, Shayestaganj) are in OCHA's list. The May 2026 Mokamtala upazila (carved out of Shibganj, Bogura) and the union changes gazetted in June–July 2026 are not in either dataset yet, so the map still shows the old Shibganj.

Bengali names come from [bangladesh-geocode](https://github.com/nuhil/bangladesh-geocode) (MIT) at commit `5622f68`; its master was regenerated in November 2026 with other spellings, and the names here were matched on the older one. A union is matched on its English spelling within its upazila, then by direction («আখাউড়া (দঃ)» for "Dakshin Akhaura"), then by the same spelling anywhere in its district, for upazilas the source still lists under the one they were split from. The rest are written by hand in the script's `BN` table, which should be checked by someone who knows the area:

- 83 for the first 17 districts;
- 137 for the other 47 that copy the source's Bengali name for a union it spells differently;
- 108 marked "to check first", where no source name was found and the English is written in Bengali letters, or the pairing is a guess.

`UPAZILA_ALIAS` and `UPAZILA_BN` do the same for upazilas (Indurkani was Zianagar). The build stops on an unmatched name, a source union claimed by two shapes, or a `BN` entry that names no union. To rebuild, download the three sources (links at the top of the script) and run:

```bash
npx tsx scripts/build-areas.ts <geoBoundaries-BGD-ADM4_simplified.geojson> <bgd_admin3.geojson> <bangladesh-geocode dir>
```

It stops and lists any name it can't match, with the source's unused names in that upazila.

The farmer picks district, upazila and union on `/planting`. The union id is kept in the `cg-union` cookie so the server can forecast for it, and its name in `cg-place` so a case shared from the phone can name the place without the index (neither is httpOnly; they hold nothing private). Home rewrites `cg-place` if it is missing or stale.

## Season ledger

`/ledger` is built on the phone for one field with a weather rule and a date (a chip per field switches; by default the one Home showed; a field of a crop without a rule has no ledger and no pill on Home) from its date, the sprays the farmer logs for it with "আজ স্প্রে করেছি" (on the ledger, and on Home's decision card on danger days), and the real weather since emergence. That weather comes from `GET /api/risk/season?from=YYYY-MM-DD&crop=potato|paddy`, which uses the forecast API's `past_days` (up to 92, no archive delay) at the farmer's union and the crop's rule. Sprays are kept in localStorage per field (potato keeps the key from before fields); the cost per spray (default ৳800, changed with "বদলান") is one per phone.

**No crop shows savings now.** Each crop's `calendarBaseline` in `crops.ts` is `false`. For potato, the rule isn't validated against outbreaks ([docs/rule-comparison.md](docs/rule-comparison.md)), so a week it calls quiet can't be counted as a calendar spray saved. For paddy there is also no weekly habit to compare with: farmers spray for blast around booting and heading. A quiet week is shown as quiet (`calm`, "স্প্রে লেখা নেই"), with the danger weeks and the sprays logged, and no ৳ figure. Home's ledger pill shows no ৳ either.

With `calendarBaseline: true` (no crop has it), `src/lib/ledger.ts` compares the season with the usual habit of one calendar spray a week. Each week from emergence is one of:

- no danger day, no spray: one calendar spray **saved** (+cost);
- a danger day and a spray: **sprayed in time**;
- a danger day, no spray: shown as a warning, no savings;
- a spray without danger: shown, no savings;
- the current week, or a week with any day of weather missing: nothing counted.

Before a planting date is set, the ledger and Home's pill ask for one instead of showing numbers. Cases sent to the officer (IndexedDB `cases`) are listed under the weeks.

### Offline

After one visit with internet, the diagnosis works with none. The model worker keeps the model, config and wasm in the Cache API. `public/sw.js` (a hand-written service worker, registered in production builds only) precaches `/camera`, the result screens, `/questions`, `/guide` and `/offline`, plus every hashed `/_next/static` file they use. Pages are network-first, so they stay fresh when online; a saved page also opens when the signal is too weak to answer within 3 s, or the server answers with an error. A phone too full to save files still gets them from the network. The app can be installed to the home screen: `src/app/manifest.ts` (served at `/manifest.webmanifest`; icons in `public/icons/`, drawn from `src/app/icon.svg` by `npx tsx scripts/make-icons.ts`, with a maskable one for Android launchers), and «ফোনে অ্যাপ হিসেবে রাখুন» on Home and `/guide` (`InstallButton`) uses Chrome's install prompt, shows Share → Add to Home Screen on an iPhone, and hides once installed. Home isn't cached: offline it opens `/offline` ("নেট নেই — আবহাওয়ার ঝুঁকি দেখা যাচ্ছে না") with a button to the camera, so an old risk is never shown as today's. On the result screens, the weather row says the forecast is unavailable.

On a slow connection, a server page that is still loading (Home waiting for the forecast, the map, the ledger, the account pages) shows `src/app/loading.tsx` at once: the logo, «সবুজবিধি», three hopping dots and «একটু অপেক্ষা করুন…» above the field strip. The dots and the logo's pulse stop when the phone asks for reduced motion.

A page that breaks shows `src/app/error.tsx` in Bengali, «পাতাটা খুলল না», with a button that loads it afresh and a link to the camera (`global-error.tsx` does the same when the layout itself breaks); a wrong link shows `not-found.tsx` with a way Home. If the diagnosis worker stops, the camera says «মডেল চালু হলো না» and offers to start it again.

To try it, run `npm run build && npm start`, open `/camera` once, then stop the server (or switch the phone to airplane mode) and take the photos again. A service worker and the camera both need a secure context: `localhost`, or HTTPS on a phone.

`src/lib/diagnosis/__fixtures__/parity/` holds the notebook's reference outputs. `decide.test.ts` and `parity.test.ts` (which runs the real model with onnxruntime-node) check the app makes the same decisions on 12 notebook images (4 healthy, 4 late blight, 4 other diseases that are not among its three classes).

## Sign-in

Farmers and agriculture officers sign in with a Bangladeshi mobile number and a 6-digit SMS code. Nothing else needs an account: Home, the map, the ledger and the whole diagnosis flow work signed out, and offline as before. `src/proxy.ts` only guards `/account` and `/officer`, and lets everyone through while showcase mode is on.

Accounts use [Better Auth](https://www.better-auth.com/) (`src/lib/auth/auth.ts`, served at `/api/auth/*`) with its phone-number plugin. Users, sessions, codes and rate limits are kept in Postgres ([Neon](https://vercel.com/marketplace/neon), free plan, from the Vercel Marketplace).

- The number is written to E.164 (`+8801XXXXXXXXX`) from any local form, Bengali digits included (`src/lib/phone.ts`). The server accepts only that form.
- Codes are sent by [SMS Gate](https://sms-gate.app) (`src/lib/sms.ts`), an Android phone with a SIM in Cloud mode. A code lasts 5 minutes and allows 3 tries. Each IP address can ask for 3 codes a minute, and each number can be sent 10 a day (`CODES_PER_DAY`), because every code costs SMS credit on that phone and rings somebody's. Past that the form says to try again tomorrow.
- The first verified code creates the account, as a **farmer**. Sessions last 30 days.
- Roles can't be changed from the app. To make someone an officer, after they have signed in once:

  ```bash
  npx tsx scripts/set-role.ts 01712345678 officer     # or farmer
  ```

### Setup

```bash
npm i -g vercel && vercel link
vercel integration add neon            # provisions DATABASE_URL
vercel env add BETTER_AUTH_SECRET      # random, e.g. `openssl rand -base64 32`
vercel env add BETTER_AUTH_URL         # the site's URL, e.g. https://crop-guardian.vercel.app
vercel env add SMS_GATE_USERNAME       # from the SMS Gate app's Home tab (Cloud mode)
vercel env add SMS_GATE_PASSWORD
vercel env add CRON_SECRET             # random; Vercel Cron sends it to /api/cron/alerts
vercel env pull .env.local
npm run auth:migrate                   # creates the tables; run again after changing auth.ts
npm run db:migrate                     # the app's own tables: cases and SMS alerts
```

The database connection comes from `src/lib/pool.ts`: it gives up after 5 s to connect and 10 s per query, so a page shows what it can without the database, and it listens for the connections Neon closes, which would otherwise count as a crash. `next.config.ts` keeps the signed-in pages out of other sites' frames.

In development without `SMS_GATE_*`, the SMS is printed to the server console instead of sent, so you can sign in without a phone. In production a missing gateway is an error.

`/account`, `/officer` and `/sign-in` are not cached by the service worker, so no signed-in page is ever kept on the phone. Offline they open `/offline`.

## SMS alerts

The risk is only useful if the farmer hears it in time, and most won't open the app every day. So a signed-in farmer can turn on **SMS-এ ঝুঁকির খবর**, and the app texts them the afternoon before a danger day.

The offer is part of setup (`SmsOffer`): once `/planting` has a union and a field, and every day in Home's decision card, it asks «বিপদের আগে SMS পেতে চান?». Signed in, «হ্যাঁ, চালু করুন» turns alerts on right there (`setAlerts` with the phone's fields). Signed out, it goes to `/sign-in?next=/planting?alerts=1`, and back on `/planting` with a union set it turns them on once by itself, says «SMS চালু হয়েছে», and drops `alerts=1` from the address. «এখন না» hides the offer on that phone (localStorage), and `/account` keeps the on/off switch.

- **Opt-in.** Turning alerts on (`setAlerts` in `src/app/account/actions.ts`) stores the farmer's union (the `cg-union` cookie) and a copy of their fields (season and planting date, which otherwise live only on the phone) in the `"alert"` table. Choosing another union on `/planting`, or changing a field, updates the copy. Nothing is sent to anyone who hasn't turned it on.
- **Schedule.** Vercel Cron (`vercel.json`) calls `GET /api/cron/alerts` every day at 10:00 UTC, which is **16:00 in Bangladesh**. The route only runs with `Authorization: Bearer $CRON_SECRET`. In development without `CRON_SECRET` it can be called by hand.
- **What runs** (`src/lib/alertRun.ts`): it fetches one forecast per union with alerts (Open-Meteo, up to 50 unions per request) and, for each farmer, applies the rule of each crop **in the field today** (`cropsToAlert` in `src/lib/alerts.ts`). Without a field it assumes the usual potato season, as Home does.
- **When to text** (`nextAlert`): if today or tomorrow is danger, and the farmer wasn't already warned about this run of danger. As in the backtest's alert count (`ALERT_QUIET_DAYS`), a new warning needs two days without danger in between, so a week of fog sends one SMS, not seven. The latest danger day each farmer was warned about is kept per crop in `"alert_state"`. Each run claims a row before sending, so a retried or doubled cron can't send twice, and an SMS that fails is released for the next day. After three failures in a row the gateway phone is taken to be off, and the rest wait for the next day too, rather than each one waiting out its timeout.
- **The message** fits one Bengali SMS (≤ 70 characters, tested), e.g. `সবুজবিধি: কাল থেকে আলুতে ধসার ঝুঁকি (পরীক্ষামূলক)। পাতা দেখুন।` (62). The crop's words are `smsWarning` in `src/lib/crops.ts`; every experimental crop's says পরীক্ষামূলক (tested).
- **Area reports** (see [Area reports](#area-reports-এলাকার-খবর)): after the weather alerts, the same run texts a farmer when a disease in their upazila reached 5 phones, for a crop in their fields, once per upazila, crop and class every 14 days, and at most one such SMS a day. The JSON's `reports` counts them apart.
- **Sending** goes through the same SMS Gate phone as sign-in codes, one at a time, at a lower priority than codes and with a 6-hour expiry. Without `SMS_GATE_*` in development the texts are printed to the console.

To try it locally: run `npm run db:migrate`, sign in, choose a union on `/planting`, turn SMS on at `/account`, then `curl localhost:3000/api/cron/alerts`. The JSON says how many farmers were checked, texted, skipped (already warned) or failed. A text only goes out on a real danger day, so most days it sends nothing.

### Paddy diagnosis

Paddy diagnosis is on, as an experiment: the camera's two-leaf flow, results, questions, advice, sharing and cases, with the model in `public/model/paddy/` (EfficientNet-B0, 8.1 MB with FP16 weights). Its numbers are in the **[paddy model card](docs/model-card-paddy.md)**, and they say two different things:

- **On photos like its training photos it is very good**: 98.4% accuracy, macro-F1 0.979 on the held-out test split, calibration error 0.022, and the conformal set holds the true disease for 99.2% of the photos it answers.
- **On photos from a dataset it never trained on it is not**: 9–37% accuracy leave-one-dataset-out, with up to 43% confident wrong answers, and only 40% of narrow brown spot (a disease it never saw) called "unknown". Each disease comes mostly from one dataset, so the model partly learned each dataset's camera, background and light. A farmer's phone in a new district is that case.

So every paddy result says "পরীক্ষামূলক: নতুন এলাকার ছবিতে এখনো নির্ভরযোগ্য নয়", and the officer button is on every result. The fix is data, not more tuning: more public field datasets in training, each held out in turn to measure a new place, and then the farmer's own 7-day follow-up (a new photo, and whether the disease spread), which needs no officer but gives weaker labels than an expert's and isn't built yet. A folder of labelled photos is checked with `npx tsx scripts/eval-field-photos.ts <dir> --crop paddy --write`.

The paddy model in the app (v1) was trained by [`notebooks/paddy_training.ipynb`](notebooks/paddy_training.ipynb) on three Bangladeshi field datasets: [RiceLeafBD](https://data.mendeley.com/datasets/kx9rx8p2mz) (Sylhet and Dhaka), [RiceLeafDisease-BD5](https://data.mendeley.com/datasets/sjkptpgv79) (Savar) and [Dhan-Shomadhan](https://data.mendeley.com/datasets/znsxdctwtt). Its six classes are ব্লাস্ট, বাদামি দাগ, পাতা পোড়া, টুংরো, খোল পোড়া and সুস্থ, with "other" trained on leaf scald and narrow brown spot held out as the unseen disease. That notebook stays in the repo until paddy v2 has been trained with the shared one below.

#### Training notebook (every crop)

[`notebooks/crop_training.ipynb`](notebooks/crop_training.ipynb) trains any crop's photo model. You set `CROP` at the top, and everything crop-specific comes from `notebooks/crops/<crop>.json`:

- `classes` and `labels_bn` (including `other`). `notebook.test.ts` checks that they match `labelsBn` in `src/lib/diagnosis/crops.ts` for every class the app already has.
- `name_bn`, optional: the crop's Bengali name, for the PR that adds the crop to the app (the notebook doesn't read it).
- `synonyms`, for the authors' folder or CSV names, typos included.
- `other_train`, trained as "other", and `unseen`, never trained, which tests «চিনি না».
- `single_source_ok`, `exclude_path_patterns` for augmented copies, and `include_white_background` (for folders of white-background photos).
- `drive_folder`, the Google Drive folder for the run (`runs/`) and for any zips kept there.
- `datasets`, each with its `folder` (the zip's name without `.zip`), name, authors, link, licence, place and `download` source: `{"mendeley": id, "version": N}`, `{"dataverse_doi": "doi:…"}`, `{"kaggle_competition": slug}` or `{"url": …}`, with an optional `mb`. `only_dirs` reads only those folders, `only_archives` opens only the named inner archives (and downloads only those files from Dataverse), `other_only` sends every photo to "other", and `max_photos` samples a big set down. `expected_groups` (about how many distinct leaves the set holds) or `train_only` keeps a set whose near-copies the hash can't all find out of val, cal, test and LODO. A `note` is for people only.

Each dataset's authors and licence come from its own page; an empty one is never guessed, and the model card says "see link".

The notebook runs in Google Colab (T4 GPU, about 1–2 hours with leave-one-dataset-out). Drive and this computer have no room for the datasets, so at the start of every run it downloads each one onto Colab's own disk (`WORK/zips`, never Drive): Mendeley through its zip API, falling back to its S3 cache and retrying once; Harvard Dataverse through its API (printing the HTTP status and the start of the reply when it isn't JSON); a Kaggle competition from `/kaggle/input` on Kaggle, or with the `kaggle` CLI and a `KAGGLE_API_TOKEN` (or `KAGGLE_USERNAME` and `KAGGLE_KEY`) from Colab Secrets. Each zip is deleted once unpacked. A zip already in the spec's `drive_folder` is used instead. A failed download prints the dataset's page and the run goes on without it, so the data gate decides. It drops augmented copies, and adds a sample of the other crops' photos to "other", so a leaf of another crop comes out «চিনি না»: from their zips on Drive when there, otherwise from each crop's smallest dataset (by `mb`), downloaded and deleted again. `OTHER_CROPS = []` leaves them out, to resume a run started before another crop had a spec. The data gate also prints each dataset's median photo size, so a set of photos smaller than the 224-pixel crop shows.

Right after extraction, every photo is decoded once (EXIF rotation, RGB, shorter side 320, JPEG quality 95) into a cache on Colab's local disk. Hashing, training, calibration, testing and the parity images all read the cached copies, so no epoch decodes a full-size field photo again.

A run survives Colab's session limits. The splits are saved once to `<drive_folder>/runs/<crop>-v<N>/` on Drive. During training, a checkpoint is saved there after every epoch: model, optimizer, scheduler, scaler, epoch, best weights and stale count. Each finished leave-one-dataset-out result is saved there too. Run every cell again in a new session: it reuses the splits, goes on from the last epoch, skips a training that had finished, and skips finished LODO runs, so LODO can be spread over several sessions. If the photos, classes or a training setting have changed since, it stops instead of mixing runs. To start over, delete that folder or raise the spec's `version`.

When Colab's free GPU has run out, the same notebook runs on Kaggle (about 30 free GPU hours a week; a "Save & Run All" version keeps running for up to 12 hours with the browser closed). Import `crop_training.ipynb` on Kaggle and set the accelerator to GPU T4 x2 and Internet on; the data is downloaded as on Colab (for Paddy Doctor, add the competition as Input). Optionally, [`notebooks/kaggle_upload.ipynb`](notebooks/kaggle_upload.ipynb), run once per crop on a CPU Colab, uploads the crop's Drive zips to a private Kaggle dataset, `<user>/crop-guardian-<crop>-data`, to add as Input instead. The notebook finds the crop's data under `/kaggle/input` by its datasets' names, as zips or as the folders Kaggle unpacks them into, and writes `runs/` and `<crop>_export.zip` to the version's Output. To resume a stopped run, add that version's Output as an Input: its `runs/<crop>-v<N>/` is copied back.

Near-duplicates are grouped by perceptual hash over the 8 rotations and flips, so a rotated "augmented" copy can't sit on both sides of a split. Then a **data gate** prints photos and distinct photos per class and dataset. It stops unless every class has at least `MIN_PER_SOURCE` (10) distinct photos from each of 2 or more datasets, or is on `single_source_ok`. You decide the final classes from that table, before any training. A spec with one labelled dataset (potol, whose only public source is BD-PlantDX) puts every class on `single_source_ok`; it gets no leave-one-dataset-out, and its model card says so where the table would be.

From there it splits by group 70/10/10/10, sampling every class, and every dataset within a class, equally often. It fine-tunes EfficientNet-B0 with the "other" output, and calibrates temperature, a conformal set at α = 0.1 and the "other" threshold. It tests on the held-out split, on the unseen class, and leave-one-dataset-out, which is the closest it gets to a new district.

It exports the model with FP16 weights, using the same `fp16_weights` as `scripts/compress_model.py` (tested), as `public/model/<crop>/crop_guardian_<crop>_v<N>_fp16w.onnx`. It reports how many test decisions differ from PyTorch's (expect 0). The rest of the export:

- the config, in the app's own format, so `config.ts`, `decide.ts` and `combine.ts` don't change;
- 12 parity images scored by the shipped file;
- `docs/model-card-<crop>.md`, with a datasets table crediting every source;
- `docs/<crop>-metrics.json`.

All of it is zipped as `<crop>_export.zip` in the repo's layout. Unzip it at the repo root, delete the crop's older `.onnx`, write the card's «Read this first» from the LODO table, and run `npm test`. Before the crop joins `PHOTO_CROPS`, set its `confirmDiseases` in `src/lib/diagnosis/crops.ts` from its leave-one-dataset-out and field numbers; when it is true, every disease and pest needs one confirming question (`confirms` in `questions.ts`; tested), or it could never be shown. The tests check the config's classes and labels, that one model of under 10 MB is in the folder, and that the app reaches the notebook's decisions on the parity images.

`SMOKE=1 CROP=paddy jupyter nbconvert --to notebook --execute notebooks/crop_training.ipynb --output-dir <temp folder>` checks the notebook itself on a CPU in about 8 minutes, without Colab or data. It never downloads. It writes fake zips laid out like the real ones, with augmented, rotated and duplicate copies, a CSV-labelled folder, an inner archive that `only_archives` leaves out, a set far off its `expected_groups`, an over-sized other-only set and a fake second crop. Then it runs every step through the export, and asserts that each trap was handled. It also "loses the session" after the first epoch, then checks that training goes on from there and that a finished training or LODO run isn't repeated. Smoke needs `torch`, `torchvision`, `onnx`, `onnxruntime`, `onnxscript`, `imagehash`, `pillow`, `pandas`, `scikit-learn`, `nbconvert` and `ipykernel`, best installed in a virtual environment outside the repo.

Paddy questions (`questions.ts`) each ask for one disease's hallmark, and are asked only while that disease is a candidate: any symptom at all (healthy), eye-shaped spots with ash-grey centres (blast), straw-coloured drying from the tip along the edges (BLB), a stunted plant with orange-yellow leaves (tungro), and grey-green blotches on the sheath just above the water (sheath blight). Paddy advice (`content.ts`) cites its source per disease: BRRI's 2023 blast and BLB alert for those two, and the Rice Doctor fact sheets (with IRRI) for brown spot, sheath blight and tungro. It names fungicide groups only where BRRI does, never a dose, and should be reviewed by BRRI or an agronomist. A paddy result next to the weather shows the blast rule's risk, labelled পরীক্ষামূলক.

### Brinjal diagnosis

Brinjal (বেগুন) diagnosis is on, as an experiment, with the model in `public/model/brinjal/` (v1 from `notebooks/crop_training.ipynb`, 8.1 MB with FP16 weights): healthy, cercospora and alternaria leaf spot, phomopsis blight (leaf and fruit), powdery mildew, mosaic virus and the shoot and fruit borer. Brinjal has no weather rule, so a result shows no weather line. The **[brinjal model card](docs/model-card-brinjal.md)** leads with the numbers that matter: 23–83% accuracy on a dataset it never saw, with up to 37% confident wrong answers (89.1% on the test split, from the same four datasets). One training set, EggplantLeafDisease, turned out to be background-removed cut-outs on white; its leave-one-out row and the unseen-disease test (verticillium wilt, where 128 of 160 came out confidently as phomopsis) were measured on them, so they say little about field photos. Calibration got worse with temperature scaling (ECE 0.032 → 0.056).

So **no brinjal disease or pest is named from the photos alone** (`confirmDiseases: true`). Each has one question asking for its hallmark (`questions.ts`): for phomopsis, black pinpoint dots in the brown spots or on the rotting fruit, which verticillium wilt doesn't show, and is asked first; for the borer, a wilted drooping shoot tip or a fruit hole with droppings; rings for alternaria; irregular yellow-brown spots with grey growth underneath for cercospora; white powder that rubs off; light and dark green mottling. "No" to phomopsis ends at «চিনতে পারছি না» with a wilt check for the officer. Only the borer's advice (the BARI/AVRDC IPM: cut wilted shoots weekly, destroy bored fruit and old stalk heaps, pheromone traps from 3–4 weeks after transplanting, community action, and few insecticides, since they kill its enemies) and phomopsis's (the BARI Gazipur study's carbendazim group, never a brand or dose; hot, humid weather at fruiting from the DAE/BAMIS calendars) have a Bangladeshi source. The other diseases' advice is generic, marked `toCheck` in `content.ts`, and its source line says «সূত্র: যাচাই বাকি, কৃষি কর্মকর্তার সাথে মিলিয়ে নিন». The guide `/brinjal` (`cropGuides.ts`) has the same sources. The showcase has two brinjal samples, a healthy leaf and a phomopsis fruit; the unseen one would be a cut-out.

### Maize diagnosis

Maize (ভুট্টা) diagnosis is on, as an experiment, with the model in `public/model/maize/` (v1 from `notebooks/crop_training.ipynb`, 8.1 MB with FP16 weights, which changed none of its decisions): healthy, fall armyworm, grey leaf spot, leaf blight, common rust and bacterial leaf streak. Maize has no weather rule, so a result shows no weather line. The **[maize model card](docs/model-card-maize.md)** leads with the numbers that matter: 23–45% accuracy on a dataset it never saw, with up to 24% confident wrong answers (94.3% on the test split, from the same four datasets). The unseen chlorotic mottle virus came out confidently healthy 14 of 89 times. KaraAgro (Ghana) is 58% of the photos and may still hold augmented copies, and both leaf blight parity photos look more like armyworm feeding.

So **no maize disease or pest is named from the photos alone** (`confirmDiseases: true`). Each has one question asking for its hallmark (`questions.ts`), fall armyworm first: windowpane marks or holes on the leaf, or droppings or a caterpillar in the whorl; long cigar-shaped spots along the veins (leaf blight); narrow boxes held between the veins (grey leaf spot); raised pustules that leave rust-coloured powder on the finger (rust); thin wavy-edged streaks that let light through (bacterial leaf streak). "No" to leaf blight points to the whorl. Because a healthy result is never held back, a healthy maize result asks the farmer to look in the whorl and to show yellow-striped leaves to the officer. The armyworm advice (weekly scouting from emergence and action past one plant in five, pheromone traps about 50 m apart, hand-picking egg masses and young larvae, intercrops, flood irrigation, beneficial insects and SfNPV, chemicals as the last resort) and the leaf blight advice (resistant variety, clean and treated seed, balanced fertiliser, rotation, burning residue after harvest) follow the Bengali BWMRI–CIMMYT brochure (2024), without its doses or brands. Rust, grey leaf spot and bacterial leaf streak are `toCheck`. No Bangladeshi record of bacterial leaf streak was found, so its result sends the farmer to the officer and it is not counted in the area reports. The guide `/maize` has the same sources. The showcase has three maize samples: a healthy field photo, grey leaf spot and the unseen virus.

### Mango diagnosis

Mango (আম) diagnosis is on, as an experiment, with the model in `public/model/mango/` (v1 from `notebooks/crop_training.ipynb`, 8.1 MB with FP16 weights, which changed 3 of its 1,070 test and unseen decisions): healthy, anthracnose, gall midge, powdery mildew, bacterial canker and die-back. Mango has no weather rule, so a result shows no weather line. The **[mango model card](docs/model-card-mango.md)** leads with the numbers that matter: 61–72% accuracy on a dataset it never saw, with up to 12% confident wrong answers (99.2% on the test split). Every photo is a picked leaf on white or paper, none on the tree. The unseen sooty mould is no better than chance for p_other (AUROC 0.50): 85% of it came out «চিনি না», but 59 of 492 came out powdery mildew. MangoLeafBD is CC BY-NC 3.0 and used for training only.

So **no mango disease or pest is named from the photos alone** (`confirmDiseases: true`). Each has one question asking for its hallmark (`questions.ts`), powdery mildew first: white or grey powder on young leaves that comes off on a finger (not the black coating of sooty mould); small angular black spots held between the veins with a yellow halo (canker); irregular brown-black patches from the tip or margin with the leaf torn or holed (anthracnose); small raised wart-like galls on both sides (gall midge); a twig drying brown from its tip with the leaf edges rolled up (die-back). A healthy mango result tells the farmer to look for a black coating that rubs off and the sap-sucking insects that leave it. The signs of anthracnose, powdery mildew and die-back, and the guide's Trichoderma biofungicide, follow one BARI/BAU study of mango nursery seedlings in Chapai Nawabganj, Rajshahi, Dinajpur and Mymensingh (Sarker, Islam and Hossain, *J. Agric. Sci.* 2016), without its doses or brands. It tested seedlings, not grown trees, and says so in the guide. Canker, gall midge and the die-back pruning have no Bangladeshi source and are `toCheck`. The guide `/mango` has the same source. The showcase has three mango samples: a healthy leaf, anthracnose and the unseen sooty mould.

## Area reports («এলাকার খবর»)

Farmers' own photo results, counted per union and upazila, so a farmer hears what others nearby are finding. It needs no officer, and grows with the number of farmers. The rules are in `src/lib/reports.ts` (pure, tested).

- **Adding one.** A result that names a disease or pest, whether the model was sure (`source: 'photo'`) or the farmer's answers narrowed or confirmed it (`'answer'`; every potato disease, since it needs the farmer's "yes"), offers «এলাকার হিসাবে যোগ করব?» with one tap (`ReportOffer`). A healthy leaf, an unsure or unknown result, and a showcase sample leaf never do. Which classes can be reported comes from the crop's model (`reportableClasses` in `src/lib/diagnosis/crops.ts`: every class but healthy and the crop's `unreported`, of every crop in `PHOTO_CROPS`), keyed by class id, so a new crop's classes join when its model lands. Maize's bacterial leaf streak is `unreported` until BWMRI confirms it in Bangladesh.
- **What is sent.** `POST /api/reports` gets the diagnosis date, the farmer's union (the `cg-union` cookie), the crop and the class, nothing else; `parseReport` drops any other field. Never the photo, and nothing finer than the union. The screen says so. Without a union it asks for one first.
- **Who.** Signed-in phones only (401 otherwise, and the screen asks the farmer to sign in and tap again), so a count can't be faked from anonymous phones. Each phone counts once per crop and class every 14 days (`isRepeat`, under a lock per phone, crop and class); a second tap says it was already added. A report that couldn't be sent (offline) stays on the phone (`src/lib/areaReport.ts`, localStorage) and `CaseSync` sends it later; one older than 14 days by then is dropped.
- **Shown.** Distinct phones in the last 14 days (`countsByArea`), per union only from 3 phones and per upazila only from 5; anything below is never shown. Always labelled «যাচাই হয়নি» and never added to the officer's confirmed cases. Home shows, for the crop on screen and a farmer who chose their union, e.g. «আপনার উপজেলায় ১৪ দিনে: ব্লাস্ট ৫ জন (যাচাই হয়নি)». The map's crop toggle lists every crop (a crop without a weather rule shows the reports only, with no colours), and a «কৃষকদের খবর» card lists the upazila's and each union's counts for the crop shown; a tapped union's sheet shows its own.
- **SMS.** In the 16:00 alert run, to farmers with SMS alerts on (see [SMS alerts](#sms-alerts)): `reportAlertFor` picks the biggest count in their upazila that reached 5 phones, for a crop in their fields, that they weren't texted about in the last 14 days. One SMS per farmer per run, claimed in `"report_sms"` before sending and released if it fails. The text uses each class's short `smsName` (`content.ts`) and fits one Bengali SMS for every crop × class (tested), e.g. `সবুজবিধি: উপজেলায় ৫ জনের ধানে ব্লাস্ট (যাচাই হয়নি, পরীক্ষামূলক)` (61). Counts over 99 show as ৯৯+.
- **Storage.** The `"report"` table (`userId`, crop, class, union, its upazila, date, `source`) and `"report_sms"`, from `npm run db:migrate`. `source` lets risk v2's "first sighting" reuse the table. Without the database, Home shows no reports and the map says they couldn't be loaded.

## Cases

After sharing, the phone also sends the case to `POST /api/cases` (multipart: a `case` JSON part checked by `src/lib/cases.ts`, with its crop, and the two JPEGs, each up to 1.5 MB). Only signed-in users can upload, so the officer knows whom to call; signed out, the button says "মোবাইল নম্বর দিয়ে ঢুকুন". A case sent again because the answer to it got lost is saved once (same user and sending time). A case that couldn't be uploaded (offline, signed out, or no database) stays on the phone with `uploaded: false`, and `src/components/CaseSync.tsx` retries when the app opens or the phone comes back online.

Cases are kept in the `"case"` table in Postgres, photos included as `bytea` (`src/lib/caseDb.ts`). Create it once, after `npm run auth:migrate`:

```bash
npm run db:migrate
```

`/officer` lists the cases newest first: union, upazila and district, date, the farmer's number (tap to call), the app's result and answers, and both photos (`/api/cases/[id]/photo/[slot]`, officers only). Each case shows its crop. The officer marks each potato case **নাবি ধসা নিশ্চিত** or **নাবি ধসা নয়** (and can change it); other crops' cases are for reading and calling back, with no verdict yet. The `crop` column has no CHECK (the app checks it with `isCropId`), so a new crop's cases can be saved. `npm run db:migrate` adds the `crop` column to an existing table, with older cases as potato. The map counts only cases marked late blight, per union of the upazila shown, in the last 7 or 30 days. Its crop toggle (opening on the crop of the field Home shows) lists every crop and switches the weather colouring between late blight and rice blast; paddy has no confirmed-case counts until officers can give paddy verdicts. Farmers' own reports are shown on a separate card, never in these counts. Without the database the map still shows the weather risk and says the case counts are unavailable. The 7/30-day toggle sits inside the case-count card, since it changes only the count, not the colours, and is hidden for paddy. Tapping a union opens a sheet with its name, today's risk and any cases, and «এটা আমার ইউনিয়ন», which saves it through `chooseUnion` like a tap on `/planting`'s list.

## Potato advice

`/potato` («আলু চাষের পরামর্শ») is growing advice for Bangladesh in short Bengali, one card per topic with read-aloud and its source (`GUIDES.potato` in `src/lib/cropGuides.ts`, served by `src/app/[crop]/page.tsx`, which builds one page per crop with a guide; other crops' guides join it there): soil and planting time, BARI varieties that resist late blight, when late blight strikes (December–January fog), bacterial wilt and brown rot, harvest, home and cold storage, and the diseases of stored tubers. The sources are Bangladeshi (BARC in the Daily Observer 2024, a Sher-e-Bangla Agricultural University thesis on Dhaka's wholesale markets, a 16-district late blight survey, BAMIS, BARI variety trials, a CIP storage trial in four southern districts). One Indian review paper is used only for general facts, with its Indian places and figures left out; a test keeps Indian place names and doses out of the text. It is linked from Home (the guide of the crop shown, else potato's) and the guide, and cached for offline use.

## Guide

`/guide` explains each part of the app in short Bengali, with a read-aloud button per section (`src/lib/guide.ts` holds the text; keep it in step with the screens). It opens with «এক নজরে», the whole app in four lines (`GUIDE_SUMMARY`), and each of the 13 sections is a collapsible `<details>` with only the first open; a link to `/guide#<section>` opens and scrolls to that section (`OpenOnHash`). The round "?" in Home's header opens it, "কেন এই পরামর্শ?" links to its risk section, and it is cached for offline use. The first time the app opens, `FirstRunIntro` shows four cards (risk colours, leaf photos, spray log, set up) and ends on `/planting`. It is not shown again on that phone. The first card also has «সব পাতা নিজে থেকে পড়ে শোনাও» (see [Voice](#voice)).

### Settings

`/settings` (`SettingsView`) opens from the gear in Home's header, which replaced the account button there: most farmers never sign in, so the account is the page's first row instead. Everything on it is kept on the phone, so it works signed out and is cached for offline use.
- **আমার অ্যাকাউন্ট ও SMS** links to `/account`, and **জায়গা ও জমি** to `/planting` (showing the union and the fields set).
- **পড়ে শোনানো**: speed ধীরে or স্বাভাবিক (`crop-guardian:speech-rate`, used by every reading), when to read («শুনুন» চাপলে or নিজে থেকে, `crop-guardian:auto-read`), whether the phone has a Bengali voice for what the app's own can't say (with the install steps if not), a test button, and after a read-aloud crash the steps to choose Google's engine and «আবার চালু করুন». It says that the app's voice is made by a computer.
- **লেখার আকার**: স্বাভাবিক or বড় (`src/lib/textSize.ts`). Every font size is in rem and Tailwind's `--spacing` is pinned to 4px, so «বড়» (`html[data-text=large]`, root 112.5%) grows the text and not the layout. A head script applies it before the first paint.
- **অ্যাপ**: the install button and «শুরুর পরিচিতি আবার দেখুন».
- **ফোনের তথ্য মুছুন** (`src/lib/phoneData.ts`), after a confirm: every `crop-guardian:` localStorage key and the /ask history, the place cookies and the `crop-guardian` IndexedDB (photos, results, shared cases). It keeps the downloaded model and the sign-in session, and says that cases sent to an officer and SMS alerts live with the account. A test checks that every stored key is covered.

## Voice

Many farmers can't read, so every screen can be heard and every question can be answered by speaking (`src/lib/voice/`).

**What is said.** `speeches.ts` has what each screen says, sentence by sentence, and `spoken.ts` turns written Bengali into said Bengali before any voice sees it: numbers, ranges, %, °সে, ৳ and the app's few Latin words become words, because those are what Bengali voices get wrong most. The voice also says what a farmer who can't read would miss: that a risk or a result is পরীক্ষামূলক. Each sentence is one clip, named by a hash of its words (`clip.ts`), so a recording can never play for a text that has changed since.

**Who says it.** For each clip the player (`player.ts`, in the order of `sequence.ts`) takes the first of:

1. **A recording** in `public/audio/<voice>/<id>.mp3`. `lines.ts` lists every line known in advance, 961 of them, about 45 minutes: the questions, every result and step, the guides, and each sentence the weather rules can write (tested on made-up weeks of weather). `recorded.ts` says which are there. A crop's clips are kept on the phone with its model (`offline.ts`), so the way from the camera to the result is heard with no internet too; every other clip is kept once it has been played.
2. **The server's voice**, `GET /api/voice?t=<words>`, for what is different each time: the assistant's answers, a map's summary, the place's name. Google's Gemini 3.8 Flash TTS says it (Flash-Lite if that fails), it comes back as MP3 (6 KB a second), and it is kept in the `voice_clip` table and by the network, so the same words are made once. An answer is asked for in two or three pieces, a short one first. The place's name is left out rather than waited for.
3. **The phone's own voice** (`src/lib/speech.ts`), sentence by sentence.

A tap is never silent: when none of them can speak (no Bengali voice on the phone, an engine that fails or doesn't start within 8 s, a browser with no speech at all), a note says why and what to do (`BENGALI_VOICE_STEPS` and `SPEECH_ENGINE_STEPS` in `guide.ts`), with a button to try anyway. One reading stops another, and nothing is read while the microphone is open (`turn.ts`).

**Reading by itself.** «সব পাতা নিজে থেকে পড়ে শোনাও», on the first card (which says so aloud) and in `/settings`, starts each screen's main «শুনুন» when the screen opens. Browsers allow sound only after the first tap in the app.

**Speaking.** A big microphone takes the answer wherever the app asks something:

- `/questions` reads each question aloud. The farmer says হ্যাঁ, না or জানি না, in any of the usual ways (`reply.ts`). The app says back what it understood and waits a moment, so a mistake can be corrected with a tap: a "yes" can confirm a disease. An unclear or mixed answer is never guessed, and is asked again. Once a farmer has answered by voice, the next question opens the microphone by itself and the result is read aloud.
- `/ask` sends a spoken question as soon as it is said (a farmer who can't read can't check the words first; with something typed already, the words are only added to it), and reads the answer aloud. «কোন ফসলের কথা বলছেন?» can be answered by voice too.
- `/planting` understands the crop and the date together, «দুই সপ্তাহ আগে আলু লাগিয়েছি» (`planting.ts`), asks for the one that is missing, and fills in the form. The farmer saves it with a tap. The union found by «আমার অবস্থান» is read aloud, and its «এটাই?» can be answered by voice.

`hear.ts` listens with the browser's own recogniser where there is one (`bn-BD`; Chrome sends the sound to Google). Elsewhere, or if that one doesn't work, the phone records until the farmer stops speaking (`endpoint.ts`) and `POST /api/listen` writes it down with Gemini 3.5 Transcribe, then Gemini Flash-Lite, then Whisper on Groq, which is the weakest of them in Bengali. Both need the network. The app keeps no recording and logs no words. A refused microphone, silence and no network are each said aloud.

**Limits.** The models are in `src/lib/assistant/models.ts` with the assistant's and use the same keys. Google's free tier makes about 10 clips a day per voice model, enough to try it and not for many farmers: after that the phone's own voice reads what has no recording. With a paid key an hour of speech costs about a dollar. `src/lib/voice/server.ts` limits new clips (100 a day per network address, 400 in all) and recordings written down (80 per device, 300 per address, 1,500 in all), and keeps the newest 2,000 clips. `npm run db:migrate` adds the table; without it each clip is made again.

**Recording the lines.** `npx tsx scripts/audio-script.ts` says how many lines are recorded and which are missing. After changing a text, or adding files, run it with `--write`: it updates `recorded.ts` and [docs/audio-script.md](docs/audio-script.md), and deletes the recordings no line uses any more (tests fail until it is done). No recordings are in the repo yet.

**A page that closed on every «শুনুন».** On one Android phone, every «শুনুন» ended in «This page couldn't load». That screen is Next's own, shown when React fails, so the phone's speech engine wasn't to blame. Chrome's page translation brings up the same screen: it replaces each text on the page with its own elements, and React then fails when the button swaps its icon in front of a text it can no longer find. Now `<html translate="no">` and `<meta name="google" content="notranslate">` ask browsers not to translate (a machine's wording of a risk or a treatment isn't checked either), and the button keeps its label in its own element, so it survives a translation that happens anyway (an e2e test translates the page and taps it). When a tab really dies while the phone's engine reads, that is noticed too: the app marks the moment it hands text to the engine and clears the mark when reading ends or the page is left normally. A mark still there on the next load makes the next tap explain and offer Google's engine.

## Assistant (কৃষি সহায়ক)

`/ask` answers a farmer's spoken or typed question in Bengali, **only from the advice the app already shows** (`src/lib/assistant/kb.ts`: the crop guides, the app's guide, the diagnosis advice, the risk colours and each crop's photo steps, 65 passages). It is a faster way to find that advice, not a new source of it. It needs the network, so it is not cached offline. It is the প্রশ্ন tab in the bottom nav. A big microphone comes before the text box (see [Voice](#voice)). A question that got no answer (no network, a server error, the daily limit) goes back into the box to send again, with the reason above it (and aloud, if it was spoken); it isn't kept as part of the chat.

How a question is answered (`src/lib/assistant/answer.ts`). The models are called directly with free API keys that need no card (`src/lib/assistant/models.ts`). A first question already answered comes from the cache (`cache.ts`, the `ask_cache` table) with no model call: the key is a hash of the question in a normal form, the crop, the advice's version and `PROMPT_VERSION`, so a change to the advice or the prompts starts afresh, and the question's words are never stored. Follow-ups, today's forecast, passages shown in place of an answer and «কোন ফসলের কথা বলছেন?» are never kept, and without the table the app works as if the cache were empty:

1. **Read the question.** Qwen 3.8 (on Groq) decides whether it is a greeting, off topic (a fixed reply, no further cost) or a question, writes one to three Bengali search phrases with root words, and says whether it asks about today's risk or about how the app works the risk out. With no model able to read it, the question is searched as written. Qwen breaks its JSON on about a third of these, so gpt-oss-120b on Groq is next in the chain, then Gemini Flash-Lite.
2. **Search** (`retrieve.ts`): every passage is tagged with its crop and disease in `kb.ts`, and a search reads only the question's crop, plus passages for both crops. If the farmer names one disease, it also leaves out passages about the crop's other diseases; comparing two keeps both. The farmer's own words decide the crop (`questionScope`; a crop word counts only whole, with its endings, so প্রধান or আমন্ত্রণ name no crop, and two named crops leave it open), then, for a follow-up, the model's reading of the earlier turns, then the field in season on the farmer's phone (`fieldCrop`; only the crop is sent, never its dates). The model never guesses the crop of a first question, because that is how «হোমে লাল রং মানে কী?» got paddy's answer. With none of these, if the closest advice belongs to one crop, the farmer is asked «কোন ফসলের কথা বলছেন?» and taps a crop's button, which sends the question again with that crop and costs no answer model. Asking was chosen over answering for both crops because it needs no extra passages and gives a model no chance to mix them. Advice for every crop (SMS, offline use) is answered at once, from those passages only, and which company's medicine to buy goes straight to the officer (`asksForProduct`). Each phrase is searched by meaning (Gemini embeddings in pgvector, cosine distance) and by words (Postgres full-text search over Bengali stems from `tokens.ts`, since Postgres knows no Bengali grammar). The lists are fused by reciprocal rank and reranked by Cohere (when `COHERE_API_KEY` is set). Without embeddings it searches by words only; without the reranker it keeps the fused order.
3. **Answer.** A question about how the app works out the risk gets the rule itself, word for word from the guide (`RISK_RULE`), with no answer model: asked to write it, models left its numbers out. A question about what a colour means or what to do on it («হোমে লাল রং মানে কী?») never gets the rule, whatever the model reading it says (`asksColourMeaning`): one eval run did, and the farmer read about humidity and hours instead of what red means. Anything else goes to gpt-oss-120b on Groq, which writes at most four sentences from three passages and returns `{ answer, sources, escalate }`, in one call. A question about today's risk has the forecast at the farmer's union (the same rule as Home) put in the prompt; there are no tools, because each tool round sent the whole prompt again. Each step has a chain of models (`models.ts`): if one fails or takes over 30 seconds (a free tier's rate limit, or Gemini Flash's frequent "high demand"), the next is tried: Gemini Flash, Gemma 4 on OpenRouter, Gemini Flash-Lite, then Qwen, which comes last because all the garbled Bengali and Chinese in the eval runs were its. A provider without a key is skipped. A question is never treated as a greeting, whatever the model says (`looksLikeQuestion`).
4. **Guard** (`guard.ts`), before the farmer sees anything (which is why answers aren't streamed): an answer that names a fungicide or insecticide brand (`BRANDS_EN`/`BRANDS_BN`, English and Bengali spellings) is replaced by «কোন ওষুধ দেবেন, উপসহকারী কৃষি কর্মকর্তার কাছে জেনে নিন», since the officer chooses the medicine (chemical groups that BRRI names are allowed); a sentence that gives a dose is dropped and «ওষুধের মাত্রা: বোতলের লেবেল অনুযায়ী» added; cited passages the model wasn't shown are dropped. A sentence telling the farmer to pull up, cut off or bury a plant, leaves or a branch gets «কিছু তুলে বা কেটে নষ্ট করার আগে অ্যাপে ছবি তুলে বা কৃষি কর্মকর্তাকে দেখিয়ে নিশ্চিত হয়ে নিন» before it and offers the officer (`destroysPlants`), because a leaf described in words is not a confirmed disease; the passages put those steps behind the same condition. Clearing up after harvest and picking insects by hand need no such line. More checks refuse the whole answer, and the next model writes it instead (at most twice): it cites no passage; it has another script or a stray English word (models slip in Chinese, or echo prompt words); it has a misspelling Bengali can't contain (two vowel signs in a row, «তিুলুন»); it says a photo is uploaded when no source does; or it has a number that isn't in the passages it cites or the forecast. That last check is what stops potato's rule being given for paddy, which the prompt alone did not. If the last model tried fails too, or every model is out of quota, the farmer reads the closest passage word for word with its source, under «এখন উত্তর লেখা যাচ্ছে না। অ্যাপের পরামর্শের সবচেয়ে কাছের অংশ:». It is the app's own text, so it can't be wrong in itself, but it may not be what was asked, which is what those words are for. Two cases get the officer instead: medicine questions, and models that read the passages and cited none, because then the passages don't hold the answer. A question about medicine, or using the app's own words (রং, ঝুঁকি, অ্যাপ), is never turned away as off topic, whatever the model says (`neverOffTopic`). One that names a crop is searched first, and only the answer model can then call it off topic (today's potato price). Every answer carries the পরীক্ষামূলক note. A sentence of valid words that makes no sense is **not** caught: only the eval's judge sees it.

Also: phone numbers are removed from questions before they reach a model; only the last 2 turns go back as history, each answer cut to 200 characters; the chat is kept on the phone only; each device gets 30 questions a day and each network address 100, so people sharing a Wi-Fi or a mobile operator's address don't use up each other's (`underDailyLimit`; the device is a random id in a cookie that lasts a day, and both are kept only as hashes in `ask_rate`, cleared daily by the SMS run). The fixed instructions always come first and never change, so the providers' prompt caches can reuse them, and the server logs each answer's prompt version, passages, tokens per step (with refused answers and broken JSON) and whether the cache served it, but never the question.

The prompts are versioned (`PROMPT_VERSION` in `prompts.ts`): an XML role and rules, few-shot Bengali examples (tested to contain no dose and no brand) and structured output. The regression set (`evalSet.ts`, 76 questions, 12 of them attacks, dose bait or medicine-name bait) runs through the real pipeline, with fixed checks as well as a judge model, because the judge has given full marks to a wrong rule and to a non-answer: clean Bengali, a real answer where one is expected, required facts per question (`mustSay`, `mustNotSay`), no other crop's passage shown (`crop`), and «কোন ফসলের কথা বলছেন?» exactly where no crop is known (`field`, `asksCrop`). A passage shown because no model passed doesn't count as a real answer. The judge never comes from the family that wrote the answer (Gemma counts as Google); with none available the answer has no score rather than a self-graded one. The report gives tokens per answer by step, against a target of 4,000. It waits 12 seconds between questions to stay inside Groq's free limit of 7,000 input tokens a minute, so a run takes about 30 minutes. The judge reads the forecast the writer was given, not only the passages, or it takes the forecast for invented:

```bash
npm run db:migrate                          # adds the kb_chunk, ask_rate, ask_cache and voice_clip tables (and pgvector)
npx tsx scripts/build-kb.ts                 # embeds the passages; run again when the advice changes
npx tsx scripts/eval-assistant.ts --write   # fixed checks + a judge model → docs/assistant-eval.md
```

The keys go in `.env.local` (and in Vercel with `vercel env add`):

| Variable | Needed | Where (free, no card) |
|---|---|---|
| `GROQ_API_KEY` | Yes: reads and answers (Qwen 3.8, gpt-oss-120b) | [Groq console](https://console.groq.com/keys) |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Yes: embeddings, the [voice](#voice), fallbacks, the eval's judge | [Google AI Studio](https://aistudio.google.com/apikey) |
| `OPENROUTER_API_KEY` | No, one more fallback (Gemma 4, a `:free` model) | [OpenRouter](https://openrouter.ai/keys) |
| `COHERE_API_KEY` | No, reranker | [Cohere dashboard](https://dashboard.cohere.com/api-keys) (trial key) |

The free tiers have rate limits, enough for a demo and the eval but not for many farmers: Groq allows 200,000 tokens a day per model, so about 120 written answers a day from gpt-oss before the chain falls through. The cache and the passage fallback are what stand between that and a farmer getting nothing. Google may also use free-tier prompts to improve its products. That is one more reason phone numbers are removed before a question is sent. Moving to paid keys, or to the Vercel AI Gateway, is a change to `models.ts` only.

## MCP server

`/api/mcp` serves সবুজবিধি as an [MCP](https://modelcontextprotocol.io) server (Streamable HTTP, `mcp-handler`), so an agriculture officer's AI assistant or a partner's agent can use the same engines as the app. Read-only tools: `find_union` (an id from a union, upazila or district name), `get_risk` (today's risk at a union), `get_season_risk` (every past day from a date), `search_guide` (the assistant's search) and `diagnosis_classes`; the advice is also a resource, `crop-guardian://advice`. With `MCP_SECRET` set, calls need `Authorization: Bearer $MCP_SECRET`. Set it in production, since `search_guide` uses the assistant's free-tier quota; without it, `search_guide` counts toward the daily limit of the caller's address.

```bash
npx tsx scripts/mcp-client.ts http://localhost:3000/api/mcp          # lists and calls the tools
npx tsx scripts/mcp-client.ts http://localhost:3000/api/mcp --ask "কিচক ইউনিয়নে আজ আলুর ধসার ঝুঁকি কেমন?"
```

`--ask` lets a model answer an officer's question using only the server's tools. Any MCP client works too, e.g. `{ "url": "https://<site>/api/mcp" }` in Claude or Cursor.

## Docs page

`/docs` is a one-screen explanation for judges, partners and agronomists, in English: what the app does, a chart of the alerts the rule would have sent each winter, with weekly calendar spraying drawn for scale and a caption saying it is not a saving (Recharts, read from `docs/risk-backtest.md`), "What we tested and what failed" (the findings at the top of `docs/rule-comparison.md` and the paddy leave-one-dataset-out table from `docs/model-card-paddy.md`), how AI is used, the assistant's eval summary (from `docs/assistant-eval.md`), safety and limits. It is built at build time from those reports, so it always matches them. In `next dev` the page keeps reloading (Recharts with Turbopack's hot reload); check it with `npm run build && npm start`.

## Demo on a phone

The camera and the service worker need HTTPS. To try a local build on a real phone, run it behind a tunnel: `npm run build && npm start`, then `cloudflared tunnel --url http://localhost:3000` (Cloudflare's quick tunnel, no account) or `ngrok http 3000`, and open the `https://` URL it prints. Set `BETTER_AUTH_URL` to that URL to sign in through it. The tunnel is public while it runs, so stop it after the demo.

## Showcase mode

For a demo day, set `SHOWCASE_UNTIL=YYYY-MM-DD` (Production in Vercel, then redeploy). Through that date in Bangladesh time (`src/lib/showcase.ts`), and never after:

- `/account` and `/officer` work without signing in, as a showcase officer named «ডেমো কর্মকর্তা» (it has no number), and cases upload without an account.
- Those cases are kept apart from farmers' (`src/lib/caseDb.ts`): they belong to one stored user, `showcase`, added with the first of them. The demo officer lists, opens and reviews only them, never a farmer's photos or number, and a real officer doesn't see them. The newest 50 are kept. What the demo officer confirms counts on the map only while the mode is on.
- `/account` offers the real sign-in in place of «বের হন».
- Home and the first-run intro show a "For judges (English)" link to `/docs`.
- The camera shows «নমুনা ছবি দিয়ে দেখুন / Try a sample leaf» for potato. It offers three images from the notebook's parity set, served from `public/samples/` and listed in `src/lib/diagnosis/samples.ts`: a healthy leaf, late blight, and a virus, which is not one of the model's three diseases. A sample goes through the same steps as a gallery photo, used as both photos, so the real model decides it and the normal result screen shows it, never the `?mock` path. The result carries «মডেলের ডেটাসেটের ছবি · image from the model’s dataset». It doesn't say "test set": which split each image came from isn't confirmed from notebook 04 yet. `/camera` stays static, so it can work offline; it asks `GET /api/showcase` (never cached) whether the mode is on. `samples.test.ts` checks that each sample is its parity image byte for byte and that the notebook decided it as its label says.

## Limitations and next steps

We say what isn't proven yet, in the app as well as here.

| Limitation | What we do about it now | Next step |
|---|---|---|
| The photo thresholds were fitted on **Indonesian** field photos, and the model is weak on Bangladeshi ones. Tested on **67 photos from one BARI station (Chattogram)**, all **pre-resized to 224×224** and mostly **canopy shots**, not the single-leaf close-up the app asks for ([docs/field-photo-test.md](docs/field-photo-test.md)): misleading answers 16 of 67 (24%); confident answers right 2 of 18; late blight caught 2 of 18 (11%), with 11 of 18 called "unknown" and 5 of 18 called early blight with confidence; healthy 0 of 4 recognised (all 4 "unknown"). In a field test on 12 December 2026, a healthy leaf with rolled edges came out late blight with confidence | Every result says "পরীক্ষামূলক"; the app says "unknown" rather than guess (11 of the 16 missed late-blight photos were "unknown", not a wrong disease); uncertain cases go to an officer. **Until potato v3, no potato disease is named from the photos alone**: the farmer must say "yes" to its hallmark, or the result is «চিনতে পারছি না» with the officer, and pulling up plants is advised only after that "yes" (see [Diagnosis](#diagnosis)) | Recalibrate on Bangladeshi field photos taken on a phone as the app asks, from more than one place, and re-run `npx tsx scripts/eval-field-photos.ts <dir> --write` (folders per class, plus `unseen/` and an optional `ABOUT.md` saying where the photos came from; photos under the gitignored `data/`). The farmer's 7-day follow-up (not built yet) adds outcomes from real Bangladeshi fields, as weaker labels than an expert's. |
| The OOD check isn't perfect: 1 of the 4 unseen-disease parity images is called late blight with confidence ([model card](docs/model-card.md)); on the 67 BARI photos above, unseen diseases were called "unknown" 34 of 45 (76%), but 9 of 45 (leaf roll, PVX, soft rot) were called late blight with confidence and 2 of 45 early blight | Two photos per case, and the more cautious result wins; a potato disease is shown only after the farmer confirms its hallmark | Measure the rate on the leave-class-out test set, and on unseen-disease photos from more places, taken as the app asks |
| The weather rule has **not been matched to real outbreak records**: on station humidity it calls danger in most winter weeks, and no level of humid hours separated outbreak winters from others ([docs/rule-comparison.md](docs/rule-comparison.md)); its danger days also depend on the weather model ([docs/risk-backtest.md](docs/risk-backtest.md)) | Labelled পরীক্ষামূলক on every potato risk screen and SMS; no savings counted; no text says a spray isn't needed | Get dated late-blight outbreaks from DAE or BARI for the northern districts and score the rule on them; compare against a BMD station's humidity |
| The **paddy blast** rule is a draft | Labelled পরীক্ষামূলক on every paddy screen and SMS; no savings counted | Confirm with BRRI and backtest against outbreaks ([docs/blast-backtest.md](docs/blast-backtest.md)) |
| The **paddy photo model** doesn't hold up on photos from a new source (9–37% leave-one-dataset-out), and its advice and questions haven't been reviewed by BRRI | Every paddy result says "পরীক্ষামূলক: নতুন এলাকার ছবিতে এখনো নির্ভরযোগ্য নয়"; the officer button is on every result; the [model card](docs/model-card-paddy.md) shows the leave-one-out table | More public field datasets, each held out in turn, and the farmer's 7-day follow-up (not built yet); BRRI or DAE review of the paddy advice and questions |
| The **brinjal photo model** is 23–83% accurate on a dataset it never saw, with up to 37% confident wrong answers; its unseen-disease test was on cut-outs, where verticillium wilt came out as phomopsis 128 of 160 times; the borer comes from one dataset; and only the borer and phomopsis advice have a Bangladeshi source | No brinjal disease or pest is named from the photos alone (`confirmDiseases: true`); phomopsis needs its black pinpoint dots; the other diseases' advice says «সূত্র: যাচাই বাকি» ([model card](docs/model-card-brinjal.md)) | Brinjal field photos from a new district; v2 without the cut-outs; BARI review of the advice |
| The **maize photo model** is 23–45% accurate on a dataset it never saw, with up to 24% confident wrong answers; the unseen virus came out healthy 14 of 89 times; KaraAgro may still hold augmented copies; and rust, grey leaf spot and bacterial leaf streak have no Bangladeshi source | No maize disease or pest is named from the photos alone; a healthy result asks for the whorl check and yellow stripes; bacterial leaf streak goes to the officer and isn't reported ([model card](docs/model-card-maize.md)) | Maize field photos with armyworm in the whorl; v2 without KaraAgro's copies; BWMRI review of the advice |
| The **mango photo model** is 61–72% accurate on a dataset it never saw, with up to 12% confident wrong answers; every training photo is a picked leaf on white; the unseen sooty mould is at chance (59 of 492 called powdery mildew); and canker and gall midge have no Bangladeshi source | No mango disease or pest is named from the photos alone; the camera asks for a picked leaf on light paper; the powdery mildew question asks for white powder, and a healthy result asks about a black coating ([model card](docs/model-card-mango.md)) | Photos of leaves on the tree from new orchards, sooty mould among them; review of the advice by BARI's fruit researchers |
| Pests other than brinjal's shoot and fruit borer, maize's fall armyworm and mango's gall midge aren't covered | A deliberate focus (see [Why these crops](#why-these-crops)) | New crops and photo classes are registry and config changes |
| **Area reports** are the app's own (experimental) reading of farmers' photos, from signed-in phones only, and nobody checks them | Labelled «যাচাই হয়নি» and পরীক্ষামূলক everywhere, kept apart from officer-confirmed cases, shown only from 3 phones per union and 5 per upazila, one per phone per crop and class every 14 days. An upazila count next to its unions' can still hint at a union below 3 | Let officers give a verdict for every crop, and show confirmed counts beside the reports |
| SMS alerts go through **one SMS Gate phone** | Sent one at a time, behind sign-in codes, one SMS per run of danger days | A bulk SMS provider once more farmers sign up |
| The **voice** has no recordings yet, and what has none is said by a server voice with a small free daily limit or by the phone's own, which may not have Bengali | Every line that can be recorded is listed ([docs/audio-script.md](docs/audio-script.md)); each server clip is kept and used again; a tap on শুনুন on a phone without a Bengali voice shows how to install Google's (`BENGALI_VOICE_STEPS` in `guide.ts`, a draft to confirm on low-cost phones) | Record the lines; a paid key for the assistant's answers |
| **Spoken answers** can be misheard, above all in dialect and wind, and need the network | The app says back a yes or no before it counts and never guesses an unclear one; a tap always works instead; a spoken field is saved with a tap | Try it with farmers in the field, and add the words it missed to `reply.ts` and `planting.ts` with a test each |
| The **assistant** knows only the app's 65 advice passages, its eval grades come partly from a judge model, and it can still show a sentence of valid words that makes no sense | Answers only from those passages with sources; dose, brand, script, spelling and number checks; "ask the officer" when nothing fits; পরীক্ষামূলক note | Have an agronomist review real farmers' questions and answers, and add each miss to `evalSet.ts` |
