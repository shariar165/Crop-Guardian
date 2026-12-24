// Keeps a crop's recordings on the phone once its model is there, so the way from the camera to the result is
// heard with no internet too. public/sw.js plays them from the same cache, and adds every other recording
// that is played. Client-only.
import type { CropId } from '@/lib/crops'
import { audioSrc } from './player'
import { RECORDED_IDS } from './recorded'

const CACHE = 'crop-guardian-voice'
const AT_ONCE = 4

const urlsOf = (ids: string) => ids.split(' ').filter(Boolean).map(audioSrc)

/** Never throws: without these, a line is said by the phone's own voice. */
export async function keepVoice(crop: CropId): Promise<void> {
  // Only the production app has the service worker that reads them.
  if (process.env.NODE_ENV !== 'production' || typeof caches === 'undefined') return
  try {
    const cache = await caches.open(CACHE)
    const kept = new Set((await cache.keys()).map((r) => new URL(r.url).pathname))
    const current = new Set(Object.values(RECORDED_IDS).flatMap(urlsOf))
    await Promise.all([...kept].filter((url) => !current.has(url)).map((url) => cache.delete(url)))
    const missing = [...urlsOf(RECORDED_IDS.everywhere), ...urlsOf(RECORDED_IDS[crop])].filter((url) => !kept.has(url))
    for (let i = 0; i < missing.length; i += AT_ONCE) await Promise.all(missing.slice(i, i + AT_ONCE).map((url) => cache.add(url)))
  } catch (err) {
    console.warn('Could not keep the recordings on this phone:', err)
  }
}
