import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import Link from 'next/link'
import BacktestChart from '@/components/BacktestChart'
import TopBar from '@/components/TopBar'
import { KB } from '@/lib/assistant/kb'
import { MODELS } from '@/lib/assistant/models'
import { PROMPT_VERSION } from '@/lib/assistant/prompts'
import { DIVISIONS } from '@/lib/areas'
import type { CropId } from '@/lib/crops'
import { contentOf } from '@/lib/diagnosis/content'
import { PHOTO_CROPS, PHOTO_SPECS } from '@/lib/diagnosis/crops'
import {
  parseBacktest,
  parseDatasetCredits,
  parseEvalSummary,
  parseFieldPhotoAbout,
  parseFieldPhotoHeadline,
  parseFindings,
  parseLeaveOneOut,
  parseMetrics,
  parseUnseenClass,
  pct,
} from '@/lib/docsData'

export const metadata = { title: 'Sobujbidhi (সবুজবিধি) — how it works' }

// A page for judges, partners and agronomists: what the app does, what evidence there is and how
// AI is used. It is in English, unlike the farmer's screens, because those are its readers.
// Built at build time from the reports in docs/, so it always matches them.

const read = (file: string) => {
  const path = join(process.cwd(), 'docs', file)
  return existsSync(path) ? readFileSync(path, 'utf8') : ''
}

// English names for this page only; the app's names are in src/lib/crops.ts.
const CROP_EN: Record<CropId, string> = { potato: 'Potato', paddy: 'Paddy (rice)', brinjal: 'Brinjal (eggplant)', maize: 'Maize', mango: 'Mango' }
const cardOf = (crop: CropId) => (crop === 'potato' ? 'model-card.md' : `model-card-${crop}.md`)

// One crop's photo model, from its model card and metrics file. Potato's came from an external
// notebook that wrote no metrics file, so its numbers show as not measured.
function coverageOf(crop: CropId) {
  const card = read(cardOf(crop))
  const spec = PHOTO_SPECS[crop]
  const classes = Object.keys(spec.labelsBn)
    .filter((id) => id !== 'healthy')
    .map((id) => {
      const c = contentOf(crop, id)
      return c?.pest ? `${c.en} (pest)` : (c?.en ?? id)
    })
  return { crop, classes, confirms: spec.confirmDiseases, credits: parseDatasetCredits(card), metrics: parseMetrics(read(`${crop}-metrics.json`)), unseen: parseUnseenClass(card)?.replace(/_/g, ' ') ?? null }
}

const districts = DIVISIONS.flatMap((v) => v.districts)
const unions = districts.flatMap((d) => d.upazilas.flatMap((u) => u.unions))

const AI_STACK: { part: string; how: string; where: string }[] = [
  { part: 'Leaf diagnosis', how: 'One EfficientNet-B0 per crop, fine-tuned on public photo datasets (Bangladeshi for every crop but potato), exported to ONNX with FP16 weights; temperature scaling, a conformal prediction set (α = 0.1) and an out-of-distribution score', where: 'On the phone (onnxruntime-web in a Web Worker), offline. Photos leave the phone only if the farmer sends the case to an officer.' },
  { part: 'Weather risk', how: 'Hutton criteria for potato late blight, a draft rule for rice blast; no ML, so every alert can be explained', where: 'Server, Open-Meteo forecast per union' },
  { part: 'কৃষি সহায়ক (assistant)', how: `RAG over the app's own advice: ${MODELS.rewrite} reads the question, hybrid search (pgvector + Bengali full-text, fused by reciprocal rank), ${MODELS.rerank} reranks, ${MODELS.answer} answers in one call, with a structured output and the forecast in its prompt`, where: `Server, free-tier provider APIs (Groq, Google, OpenRouter); falls back to ${MODELS.fallbacks.join(', ')}` },
  { part: 'MCP server', how: 'find_union, get_risk, get_season_risk, search_guide, diagnosis_classes and the advice as a resource, over Streamable HTTP', where: '/api/mcp, for an officer’s or partner’s AI tools' },
]

const SAFETY = [
  'The model says «চিনতে পারিনি» (I don’t recognise this) instead of guessing, and the more cautious of two photos wins.',
  'No dose, anywhere: the advice says “follow the label”, a test enforces it, and the assistant’s answers pass a dose filter before the farmer sees them.',
  'The assistant answers only from vetted passages, cites them, and may cite only passages it was shown. Phone numbers are removed before a question reaches a model.',
  'Every result is labelled experimental, and uncertain cases are sent to the Sub-Assistant Agriculture Officer.',
  'Signed-out by default. The server gets the union and planting dates for SMS alerts, and the date, union, crop and disease of an area report. It gets the two photos, with the farmer’s number, only when a signed-in farmer sends a case to an officer. Officers’ pages are checked on the server.',
]

// The first limit quotes the Bangladeshi field-photo test once docs/field-photo-test.md exists.
const photoLimit = (misleading: string | undefined) =>
  misleading
    ? `The potato model’s thresholds were fitted on Indonesian field photos. On a small set of Bangladeshi field photos from another dataset, misleading answers were ${misleading} (see “What we tested and what failed” for which photos); recalibrating on Bangladeshi photos is next, then 7-day follow-ups from farmers, which are weaker labels than an expert gives.`
    : 'The potato model’s thresholds were fitted on Indonesian field photos, not Bangladeshi ones; held-out public field datasets are the next step, then 7-day follow-ups from farmers, which are weaker labels than an expert gives.'

const LIMITS = [
  'Neither weather rule is validated against dated outbreaks in Bangladesh (see “What we tested and what failed”), so potato and paddy risk are both labelled experimental in the app, and the ledger counts no money saved.',
  'No photo model has been tested on Bangladeshi farmers’ own phone photos yet; potato’s 67 BARI station photos are the only field test.',
  'The assistant knows only what the app’s advice says; it is a way to find that advice, not an agronomist.',
]

// The page is long: the parts and their short names for the links at the top.
const PARTS = [
  { id: 'alerts', short: 'Alerts', title: 'Alerts the rule would have sent' },
  { id: 'failed', short: 'What failed', title: 'What we tested and what failed' },
  { id: 'models', short: 'Photo models', title: 'Crops and photo models' },
  { id: 'ai', short: 'AI', title: 'How AI is used' },
  { id: 'evidence', short: 'Evidence', title: 'Evidence' },
  { id: 'credits', short: 'Data credits', title: 'Data credits' },
  { id: 'safety', short: 'Safety', title: 'Safety and privacy' },
  { id: 'limits', short: 'Limits', title: 'What it can’t do yet' },
] as const

function Section({ id, children }: { id: (typeof PARTS)[number]['id'] | null; children: React.ReactNode }) {
  const title = PARTS.find((p) => p.id === id)?.title ?? 'সবুজবিধি (Sobujbidhi)'
  return (
    <section id={id ?? undefined} className="stitch-lg flex scroll-mt-4 flex-col gap-2.5 rounded-[20px] p-4">
      <h2 className="m-0 font-display text-[1.1875rem] leading-[1.2] font-extrabold">{title}</h2>
      {children}
    </section>
  )
}

export default function DocsPage() {
  const backtest = parseBacktest(read('risk-backtest.md')).filter((r) => r.appRule)
  const seasons = [...new Set(backtest.map((r) => r.season))]
  const chart = seasons.map((season) => ({
    season,
    openMeteo: backtest.find((r) => r.season === season && r.source.includes('Open-Meteo'))?.alerts ?? 0,
    nasa: backtest.find((r) => r.season === season && r.source.includes('NASA'))?.alerts ?? 0,
  }))
  const winterDays = backtest[0]?.days ?? 90
  const evalSummary = parseEvalSummary(read('assistant-eval.md'))
  const findings = parseFindings(read('rule-comparison.md'))
  const heldOut = parseLeaveOneOut(read('model-card-paddy.md'))
  const fieldPhotos = parseFieldPhotoHeadline(read('field-photo-test.md'))
  const fieldPhotoAbout = parseFieldPhotoAbout(read('field-photo-test.md'))
  const coverage = PHOTO_CROPS.map(coverageOf)
  const fieldMisleading = fieldPhotos.find((r) => r.measure.startsWith('Misleading'))?.result
  const newCrops = coverage.filter((c) => c.metrics?.heldOut)
  const lowest = Math.min(...newCrops.map((c) => c.metrics!.heldOut!.min))
  const highest = Math.max(...newCrops.map((c) => c.metrics!.heldOut!.max))
  const short = (c: { crop: CropId }) => CROP_EN[c.crop].split(' ')[0].toLowerCase()
  const unconfirmed = newCrops.filter((c) => !c.confirms)
  const limits = [
    photoLimit(fieldMisleading),
    `The ${newCrops.map(short).join(', ')} models are ${pct(lowest)}–${pct(highest)} accurate on a dataset they never saw (see “Crops and photo models”). Every result says so, and every crop${unconfirmed.length > 0 ? ` but ${unconfirmed.map(short).join(', ')}` : ''} names a disease only after the farmer confirms its hallmark.`,
    ...LIMITS,
  ]

  return (
    // The rest of the app is Bengali (layout.tsx).
    <div lang="en" className="flex flex-1 flex-col">
      <TopBar back="/" title="How it works" right={<span className="size-11" />} />

      <div className="flex flex-col gap-3 px-4 pb-6 text-[0.9375rem] leading-[1.5]">
        <Section id={null}>
          <p className="m-0">
            A Bengali, phone-first app that tells potato farmers in Bangladesh when late blight weather is coming (and paddy farmers when blast weather is, as a draft), recognises
            diseases and pests from photos of {PHOTO_CROPS.length} crops on the phone ({coverage.map(short).join(', ')}), and admits when it is unsure. Late blight can cut the country’s potato yield by up to 30%, and many farmers spray every week by the calendar whatever the
            weather.
          </p>
          <ul className="m-0 grid grid-cols-3 gap-2 p-0 text-center">
            {[
              [String(districts.length), 'districts'],
              [unions.length.toLocaleString('en'), 'unions'],
              [String(KB.length), 'advice passages'],
            ].map(([n, label]) => (
              <li key={label} className="flex list-none flex-col rounded-[14px] bg-sand px-2 py-2.5">
                <span className="font-display text-[1.375rem] font-extrabold">{n}</span>
                <span className="text-[0.75rem] text-muted">{label}</span>
              </li>
            ))}
          </ul>
        </Section>

        <nav aria-label="On this page" className="flex flex-wrap gap-1.5">
          {PARTS.map((p) => (
            <a key={p.id} href={`#${p.id}`} className="rounded-full bg-sand px-3 py-1 text-[0.875rem] font-semibold text-muted-2 no-underline">
              {p.short}
            </a>
          ))}
        </nav>

        <Section id="alerts">
          <p className="m-0">
            Alerts the app’s potato rule would have sent each winter, from two independent weather sources, with one spray a week ({Math.floor(winterDays / 7)} a winter) drawn for scale.
          </p>
          {chart.length > 0 ? <BacktestChart data={chart} calendarSprays={Math.floor(winterDays / 7)} /> : <p className="m-0 text-muted">Run scripts/find-hutton-periods.ts --write.</p>}
        </Section>

        <Section id="failed">
          <h3 className="m-0 text-[1rem] font-bold">Potato late-blight rule</h3>
          {findings.length > 0 ? (
            <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5">
              {findings.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          ) : (
            <p className="m-0 text-muted">Run scripts/compare-blight-rules.ts --write.</p>
          )}
          <p className="m-0 text-[0.875rem] text-muted">From docs/rule-comparison.md. So the app labels potato risk experimental and its ledger no longer counts weeks without danger as money saved.</p>
          <h3 className="m-0 mt-1 text-[1rem] font-bold">Potato photo model, Bangladeshi field photos</h3>
          {fieldPhotoAbout && <p className="m-0 text-[0.875rem]">{fieldPhotoAbout}</p>}
          {fieldPhotos.length > 0 ? (
            <table className="w-full border-collapse text-[0.8125rem]">
              <tbody>
                {fieldPhotos.map((r) => (
                  <tr key={r.measure} className="border-b border-line">
                    <td className="py-1 pr-2">{r.measure}</td>
                    <td className="py-1 text-right font-semibold">{r.result}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="m-0 text-muted">Not run yet: scripts/eval-field-photos.ts --write.</p>
          )}
          <p className="m-0 text-[0.875rem] text-muted">
            From docs/field-photo-test.md, with the real model and thresholds on the phone. Misleading is a confident wrong answer, a shortlist without the true disease, or an unseen disease not called unknown.
          </p>
          <h3 className="m-0 mt-1 text-[1rem] font-bold">Paddy photo model, one dataset held out</h3>
          {heldOut.length > 0 ? (
            <table className="w-full border-collapse text-[0.8125rem]">
              <thead>
                <tr className="border-b border-line text-left">
                  <th className="py-1 pr-2 font-semibold">Held-out dataset</th>
                  <th className="py-1 pr-2 text-right font-semibold">Photos</th>
                  <th className="py-1 pr-2 text-right font-semibold">Accuracy</th>
                  <th className="py-1 text-right font-semibold">Misleading</th>
                </tr>
              </thead>
              <tbody>
                {heldOut.map((r) => (
                  <tr key={r.dataset} className="border-b border-line">
                    <td className="py-1 pr-2">{r.dataset}</td>
                    <td className="py-1 pr-2 text-right">{r.photos}</td>
                    <td className="py-1 pr-2 text-right font-semibold">{r.accuracy}</td>
                    <td className="py-1 text-right">{r.misleading}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="m-0 text-muted">See docs/model-card-paddy.md.</p>
          )}
          <p className="m-0 text-[0.875rem] text-muted">
            From docs/model-card-paddy.md. Misleading is a confident wrong answer, or a shortlist without the true disease. Trained on the other two datasets each time, the model mostly learned each dataset’s camera and background, not the disease. A farmer’s
            phone in a new district is this case, so every paddy result is labelled experimental and offers the officer.
          </p>
        </Section>

        <Section id="models">
          <p className="m-0">
            Each crop’s model is judged by how it does on a whole dataset it never saw, because a farmer’s phone in a new district is that case. The test split comes from the same
            datasets as training, so it is always higher.
          </p>
          {coverage.map((c) => (
            <div key={c.crop} className="flex flex-col gap-1 border-l-4 border-sun pl-3">
              <h3 className="m-0 text-[1rem] font-bold">{CROP_EN[c.crop]}</h3>
              <table className="w-full border-collapse text-[0.8125rem]">
                <tbody>
                  {[
                    ['Names', `${c.classes.join(', ')}${c.confirms ? '; named only after the farmer confirms its hallmark' : ''}`],
                    ['Data', c.credits.length > 0 ? c.credits.map((d) => `${d.name} – ${d.place}`).join('; ') : 'see its model card'],
                    ['Test split', c.metrics ? pct(c.metrics.testAccuracy) : 'not measured'],
                    [
                      'A dataset it never saw',
                      c.metrics?.heldOut
                        ? `${pct(c.metrics.heldOut.min)}–${pct(c.metrics.heldOut.max)}, up to ${pct(c.metrics.heldOut.misleadingMax)} misleading`
                        : c.metrics
                          ? 'not measured (one dataset)'
                          : 'not measured',
                    ],
                    ['Unseen disease called unknown', c.metrics && c.unseen ? `${pct(c.metrics.unseenUnknown)} of ${c.metrics.unseenPhotos} (${c.unseen})` : 'not measured'],
                    ['Field photos', c.crop === 'potato' && fieldMisleading ? `BARI station photos: ${fieldMisleading} misleading` : 'none yet'],
                  ].map(([k, v]) => (
                    <tr key={k} className="border-b border-line align-top">
                      <td className="w-28 py-1 pr-2 text-muted">{k}</td>
                      <td className="py-1">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
          <p className="m-0 text-[0.875rem] text-muted">
            From docs/model-card*.md and docs/*-metrics.json. Misleading is a confident wrong answer, or a shortlist without the true class. Unknown is «চিনতে পারিনি».
          </p>
        </Section>

        <Section id="ai">
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {AI_STACK.map((a) => (
              <li key={a.part} className="flex flex-col gap-0.5 border-l-4 border-sun pl-3">
                <span className="font-bold">{a.part}</span>
                <span className="text-[0.875rem]">{a.how}</span>
                <span className="text-[0.8125rem] text-muted">{a.where}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="evidence">
          <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5">
            <li>App = notebook: for each crop, the app’s preprocessing and decision give the training notebook’s result on its 12 reference images (parity.test.ts).</li>
            <li>Risk rule replayed over three winters with two weather reanalyses (docs/risk-backtest.md); rice blast over three Boro and Aman seasons.</li>
            <li>Over 500 automated tests, including no-dose, SMS length and two-line text limits.</li>
          </ul>
          <h3 className="m-0 mt-1 text-[1rem] font-bold">Assistant evaluation (prompt {PROMPT_VERSION})</h3>
          {evalSummary.length > 0 ? (
            <table className="w-full border-collapse text-[0.8125rem]">
              <tbody>
                {evalSummary.map((r) => (
                  <tr key={r.check} className="border-b border-line">
                    <td className="w-1/2 py-1 pr-2">{r.check}</td>
                    {/* Some results are long lists (tokens by model): they wrap rather than widen the page. */}
                    <td className="py-1 text-right font-semibold [overflow-wrap:anywhere]">{r.result}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="m-0 text-muted">Not run yet: npx tsx scripts/eval-assistant.ts --write.</p>
          )}
        </Section>

        <Section id="credits">
          <p className="m-0">The photo models were trained on these public datasets. Thank you to their authors.</p>
          {coverage.map((c) => (
            <div key={c.crop} className="flex flex-col gap-1">
              <h3 className="m-0 text-[1rem] font-bold">{CROP_EN[c.crop]}</h3>
              <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-[0.875rem]">
                {c.credits.map((d) => (
                  <li key={d.url}>
                    <a href={d.url} className="font-semibold text-teal">
                      {d.name}
                    </a>
                    {`. ${d.authors.replace(/\.$/, '')}. ${d.place}. ${d.licence}${d.note ? `; ${d.note}` : ''}.`}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Section>

        <Section id="safety">
          <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5">
            {SAFETY.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </Section>

        <Section id="limits">
          <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5">
            {limits.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </Section>

        <p className="m-0 text-center text-[0.875rem]">
          <Link href="/" className="font-bold text-teal">
            Open the app →
          </Link>
        </p>
      </div>
    </div>
  )
}
