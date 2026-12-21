// Numbers for /docs, read from the generated reports in docs/ so the page can never disagree with
// them (each report is rewritten by its script's --write).

// The rows of every Markdown table in `md`, header and divider rows left out, cells trimmed.
export function tableRows(md: string): string[][] {
  const rows: string[][] = []
  let inTable = false
  for (const line of md.split('\n')) {
    const t = line.trim()
    if (!t.startsWith('|')) {
      inTable = false
      continue
    }
    const cells = t.slice(1, t.endsWith('|') ? -1 : undefined).split('|').map((c) => c.trim())
    // The first row of a table is its header, the second its divider.
    if (!inTable) inTable = true
    else if (!cells.every((c) => /^:?-+:?$/.test(c))) rows.push(cells)
  }
  return rows
}

export type BacktestRow = { season: string; source: string; appRule: boolean; dangerDays: number; days: number; alerts: number }

// docs/risk-backtest.md's first table: | Winter | Source | Rule | Danger days ("47 of 91") | Alerts | …
export function parseBacktest(md: string): BacktestRow[] {
  return tableRows(md).flatMap(([season, source, rule, danger, alerts]) => {
    const m = danger?.match(/^(\d+) of (\d+)$/)
    if (!m || !/^\d+$/.test(alerts ?? '')) return []
    return [{ season, source, appRule: rule.includes('(app)'), dangerDays: Number(m[1]), days: Number(m[2]), alerts: Number(alerts) }]
  })
}

// docs/assistant-eval.md's summary table: | Check | Result |
export function parseEvalSummary(md: string): { check: string; result: string }[] {
  const summary = md.split('## Summary')[1]?.split('## ')[0] ?? ''
  return tableRows(summary).map(([check, result]) => ({ check, result }))
}

// docs/rule-comparison.md's "## What this shows": the bold lead sentence of each bullet.
export function parseFindings(md: string): string[] {
  const section = md.split('## What this shows')[1]?.split('\n## ')[0] ?? ''
  return section.split('\n').flatMap((line) => {
    const m = line.trim().match(/^- \*\*(.+?)\*\*/)
    return m ? [m[1]] : []
  })
}

export type HeldOutRow = { dataset: string; photos: string; accuracy: string; misleading: string; unknown: string }

// docs/model-card-paddy.md's "### Leave one dataset out":
// | Held-out dataset | Photos | Classes | Accuracy | Macro-F1 | Misleading | "Unknown" |
export function parseLeaveOneOut(md: string): HeldOutRow[] {
  const section = md.split('### Leave one dataset out')[1]?.split('\n#')[0] ?? ''
  return tableRows(section).flatMap(([dataset, photos, , accuracy, , misleading, unknown]) =>
    unknown === undefined ? [] : [{ dataset, photos, accuracy, misleading, unknown }],
  )
}

// docs/field-photo-test.md's "## Headline": | Measure | Result ("12 of 120 (10%)") |
export function parseFieldPhotoHeadline(md: string): { measure: string; result: string }[] {
  const section = md.split('## Headline')[1]?.split('\n## ')[0] ?? ''
  return tableRows(section).flatMap(([measure, result]) => (result === undefined ? [] : [{ measure, result }]))
}

// The first paragraph of its "## Photos" (where the photos came from), as plain text: the headline
// means little without it.
export function parseFieldPhotoAbout(md: string): string {
  const section = md.split('## Photos')[1]?.split('\n## ')[0] ?? ''
  const first = section.trim().split(/\n\s*\n/)[0] ?? ''
  return first.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*|`/g, '').replace(/\s+/g, ' ').trim()
}

export type DatasetCredit = { name: string; url: string; authors: string; place: string; licence: string; note?: string }

// A model card's "### Datasets": | [Name](url) (note) | Authors | Place | Licence | Photos used |.
// The rows for other crops' photos (no link) are left out: they are credited on their own crop.
export function parseDatasetCredits(md: string): DatasetCredit[] {
  const section = md.split('### Datasets')[1]?.split('\n#')[0] ?? ''
  return tableRows(section).flatMap(([dataset, authors, place, licence]) => {
    const m = dataset?.match(/^\[([^\]]+)\]\(([^)]+)\)\s*(?:\((.+)\))?$/)
    return m && licence ? [{ name: m[1], url: m[2], authors, place, licence, ...(m[3] ? { note: m[3] } : {}) }] : []
  })
}

// The unseen class a model card names: "| Unseen class (never trained) | sooty_mould |".
export function parseUnseenClass(md: string): string | null {
  return md.match(/^\| Unseen (?:class|disease) \(never trained\) \| ([^|]+?) \|/m)?.[1] ?? null
}

export type Coverage = {
  testAccuracy: number
  // Over the datasets held out one at a time; null with fewer than two datasets.
  heldOut: { min: number; max: number; misleadingMax: number } | null
  unseenUnknown: number
  unseenPhotos: number
  // Decisions the FP16 export changed, when the notebook recorded it.
  fp16Changed: number | null
}

// docs/<crop>-metrics.json, as the training notebooks write it.
export function parseMetrics(json: string): Coverage | null {
  let m: Record<string, unknown>
  try {
    m = JSON.parse(json)
  } catch {
    return null
  }
  const ood = m.ood as { unseen_called_unknown?: number; unseen_n?: number } | undefined
  if (typeof m.accuracy !== 'number' || !ood) return null
  const lodo = Object.values((m.leave_one_dataset_out ?? {}) as Record<string, { accuracy: number; misleading: number }>)
  const exp = m.export as { changed_decisions_vs_pytorch?: number } | undefined
  return {
    testAccuracy: m.accuracy,
    heldOut:
      lodo.length >= 2
        ? {
            min: Math.min(...lodo.map((r) => r.accuracy)),
            max: Math.max(...lodo.map((r) => r.accuracy)),
            misleadingMax: Math.max(...lodo.map((r) => r.misleading)),
          }
        : null,
    unseenUnknown: ood.unseen_called_unknown ?? 0,
    unseenPhotos: ood.unseen_n ?? 0,
    fp16Changed: exp?.changed_decisions_vs_pytorch ?? null,
  }
}

// 0.6139 → "61%"
export const pct = (x: number) => `${Math.round(x * 100)}%`
