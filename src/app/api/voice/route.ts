import { say } from '@/lib/voice/server'
import { sayable } from '@/lib/voice/request'

export const maxDuration = 30

// A line that has no recording, said aloud: ?t=<spoken text>, as MP3. The same words always give the same
// clip, so the phone and Vercel's network keep it.
const KEEP = 'public, max-age=2592000, s-maxage=31536000, immutable'
const no = (error: string, status: number) => Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } })

export async function GET(request: Request) {
  // Not for other sites to read their own pages with: it would use up the farmers' daily clips.
  if (/^(cross-site|same-site)$/.test(request.headers.get('sec-fetch-site') ?? '')) return no('Only for this app', 403)
  const text = sayable(new URL(request.url).searchParams.get('t'))
  if (!text) return no('Nothing to say', 400)
  try {
    const audio = await say(text)
    if (!audio) return no('Daily limit reached', 429)
    return new Response(new Uint8Array(audio), { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': KEEP } })
  } catch (err) {
    console.error('No voice for a line:', err instanceof Error ? err.message : err)
    return no('No voice right now', 503)
  }
}
