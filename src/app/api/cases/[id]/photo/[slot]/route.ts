import type { NextRequest } from 'next/server'
import { getSession } from '@/lib/auth/session'
import { getPhoto } from '@/lib/caseDb'
import { showcaseActive } from '@/lib/showcase'

// A case's leaf photo, for agriculture officers only. In showcase mode anyone else is the demo officer,
// who gets the photos sent in that mode and never a farmer's.
export async function GET(_request: NextRequest, ctx: RouteContext<'/api/cases/[id]/photo/[slot]'>) {
  const session = await getSession().catch((err) => {
    console.error('Session check failed', err)
    return undefined
  })
  if (session === undefined) return new Response(null, { status: 503 })
  const officer = session?.user.role === 'officer'
  if (!officer && !showcaseActive()) return new Response(null, { status: 403 })

  const { id, slot } = await ctx.params
  if (!/^\d+$/.test(id) || (slot !== 'top' && slot !== 'under')) return new Response(null, { status: 404 })

  const photo = await getPhoto(Number(id), slot, !officer).catch((err) => {
    console.error('Could not read the photo', err)
    return undefined
  })
  if (photo === undefined) return new Response(null, { status: 503 })
  if (!photo) return new Response(null, { status: 404 })
  return new Response(new Uint8Array(photo), {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=86400' },
  })
}
