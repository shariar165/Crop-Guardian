import { getSession } from '@/lib/auth/session'
import { todayIn } from '@/lib/dates'
import { insertReport } from '@/lib/reportDb'
import { parseReport } from '@/lib/reports'

// A farmer's area report from the result screen: JSON with the date, union, crop, class and source
// (src/lib/reports.ts). Signed-in phones only, so each counts once and none can be faked anonymously.
// 201 when it counted; 200 with { counted: false } when this phone already counted for it.
export async function POST(request: Request) {
  // Without the database there are no sessions either; the phone keeps the report and tries again later.
  const session = await getSession().catch((err) => {
    console.error('Session check failed', err)
    return undefined
  })
  if (session === undefined) return Response.json({ error: 'Reports are unavailable right now' }, { status: 503 })
  if (!session) return Response.json({ error: 'Sign in to report' }, { status: 401 })

  let json: unknown
  try {
    json = await request.json()
  } catch {
    return Response.json({ error: 'Expected JSON' }, { status: 400 })
  }
  const report = parseReport(json, todayIn())
  if ('error' in report) return Response.json({ error: report.error }, { status: 400 })

  try {
    const outcome = await insertReport(session.user.id, report)
    return Response.json({ counted: outcome === 'counted' }, { status: outcome === 'counted' ? 201 : 200 })
  } catch (err) {
    console.error('Could not save the report', err)
    return Response.json({ error: 'Could not save the report' }, { status: 500 })
  }
}
