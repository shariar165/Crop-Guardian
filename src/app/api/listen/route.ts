import { writeDown } from '@/lib/voice/server'
import { isRecording, RECORDING_MAX_BYTES } from '@/lib/voice/request'

export const maxDuration = 30

// What a farmer said, from a phone whose browser can't write speech down: a short WAV in, { text } out. The
// recording goes to the model and is not kept.
export async function POST(request: Request) {
  if (Number(request.headers.get('content-length')) > RECORDING_MAX_BYTES) return Response.json({ error: 'Recording too long' }, { status: 413 })
  const recording = new Uint8Array(await request.arrayBuffer())
  if (!isRecording(recording)) return Response.json({ error: 'Expected a short 16-bit mono WAV' }, { status: 400 })
  try {
    const text = await writeDown(recording)
    if (text === null) return Response.json({ error: 'Daily limit reached' }, { status: 429 })
    return Response.json({ text })
  } catch (err) {
    console.error('Could not write down a recording:', err instanceof Error ? err.message : err)
    return Response.json({ error: 'Not right now' }, { status: 503 })
  }
}
