// The lines to record for the app's voice: every fixed line it can say (src/lib/voice/lines.ts), each named
// by its words, so changing a text asks for a new recording and drops the old one.
//   npx tsx scripts/audio-script.ts              how many are recorded, and what is missing
//   npx tsx scripts/audio-script.ts --write      saves docs/audio-script.md and src/lib/voice/recorded.ts, and
//                                                deletes the recordings no line uses any more
//   npx tsx scripts/audio-script.ts --json FILE  the missing lines, for scripts/record_voice.py
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { type CropId, CROP_IDS } from '@/lib/crops'
import { fixedLines, GROUPS, type Line } from '@/lib/voice/lines'
import { VOICE } from '@/lib/voice/recorded'

const DIR = `public/audio/${VOICE}`
const write = process.argv.includes('--write')
const jsonAt = process.argv.indexOf('--json')

const lines = fixedLines()
mkdirSync(DIR, { recursive: true })
const files = new Set(readdirSync(DIR).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)))
const recorded = (l: Line) => files.has(l.id)
const missing = lines.filter((l) => !recorded(l))
const unused = [...files].filter((id) => !lines.some((l) => l.id === id))

const WHERE: Record<Line['group'], string> = {
  app: 'The app itself: listening, the first cards, /planting',
  questions: 'The questions about the leaf',
  results: 'Results, and what to do',
  home: "Home: each weather sentence, and the seasons' starts",
  camera: 'The camera',
  assistant: "The assistant's fixed answers",
  guide: '/guide',
  crops: 'The growing guides',
}

// The screens that work with no internet: a phone keeps their lines with the crop's model.
const OFFLINE: Line['group'][] = ['app', 'questions', 'results', 'camera']

function manifest(): string {
  const place = (l: Line): CropId | 'everywhere' | 'other' => (OFFLINE.includes(l.group) ? (l.crop ?? 'everywhere') : 'other')
  const ids = (where: string) => lines.filter((l) => recorded(l) && place(l) === where).map((l) => l.id).join(' ')
  return `// Written by scripts/audio-script.ts --write from the files in public/audio/. Don't edit it by hand, but for
// VOICE: a new voice records into a new folder, so no phone plays an old clip from its cache.
// \`everywhere\`: said for every crop between the camera and the result, so it is kept on the phone with any
// crop's model. A crop's own lines are kept with its model. \`other\`: Home, the assistant and the guides.
import type { CropId } from '@/lib/crops'

export const VOICE = '${VOICE}'

export const RECORDED_IDS: Record<CropId | 'everywhere' | 'other', string> = {
${['everywhere', ...CROP_IDS, 'other'].map((where) => `  ${where}: '${ids(where)}',`).join('\n')}
}
`
}

const cell = (text: string) => text.replace(/\|/g, '\\|')
const doc = () => `# Audio script

Every fixed line the app can say, as it is said (numbers and signs in words). Written by \`npx tsx scripts/audio-script.ts --write\` from the texts the app shows: run it after changing any of them, and record the lines that are new.

A recording is \`public/audio/${VOICE}/<id>.mp3\` (mono, 24 kHz, 48 kbps), one line each, with no silence before it and a short one after it. «শুনুন» plays the ones that are there. The rest is said by the server's voice or the phone's own, so lines can be added a few at a time. What changes with the farmer or the day (the place, a planting date, the assistant's answers) is not here.

${lines.length} lines, ${lines.length - missing.length} recorded.
${GROUPS.map((group) => {
  const rows = lines.filter((l) => l.group === group)
  return `
## ${WHERE[group]} (${rows.length})

| Id | Crop | Recorded | Line |
|---|---|---|---|
${rows.map((l) => `| \`${l.id}\` | ${l.crop ?? ''} | ${recorded(l) ? 'yes' : ''} | ${cell(l.said)} |`).join('\n')}
`
}).join('')}`

if (write) {
  for (const id of unused) rmSync(`${DIR}/${id}.mp3`)
  writeFileSync('src/lib/voice/recorded.ts', manifest())
  writeFileSync('docs/audio-script.md', doc())
}
if (jsonAt > 0) writeFileSync(process.argv[jsonAt + 1], JSON.stringify(missing, null, 1))

console.log(`${lines.length} lines, ${lines.length - missing.length} recorded, ${missing.length} missing (${missing.reduce((n, l) => n + l.said.length, 0)} characters), ${unused.length} recordings no line uses${write ? ' (deleted)' : ''}`)
if (!write && jsonAt < 0) for (const l of missing.slice(0, 20)) console.log(`  ${l.id}  ${l.said}`)
