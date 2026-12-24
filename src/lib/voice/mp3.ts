// The voice models send WAV, 48 KB a second. As MP3 the same speech is 6 KB, on a farmer's data.
import type { Pcm } from './wav'

const KBPS = 48
// One MP3 frame.
const BLOCK = 1152

export async function encodeMp3({ samples, rate }: Pcm): Promise<Buffer> {
  // Imported here and not above: its file for `require`, which the tests would get, exports nothing.
  const { Mp3Encoder } = await import('@breezystack/lamejs')
  const encoder = new Mp3Encoder(1, rate, KBPS)
  // It sends signed bytes, whatever its types say, and Buffer.concat takes only unsigned ones.
  const bytes = (part: Uint8Array) => new Uint8Array(part.buffer, part.byteOffset, part.byteLength)
  const parts: Uint8Array[] = []
  for (let i = 0; i < samples.length; i += BLOCK) parts.push(bytes(encoder.encodeBuffer(samples.subarray(i, i + BLOCK))))
  return Buffer.concat([...parts, bytes(encoder.flush())])
}
