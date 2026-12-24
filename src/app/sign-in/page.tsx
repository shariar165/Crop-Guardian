import { redirect, unstable_rethrow } from 'next/navigation'
import SignInForm from '@/components/SignInForm'
import TopBar from '@/components/TopBar'
import { getSession } from '@/lib/auth/session'
import { safeNext } from '@/lib/auth/signIn'

export const metadata = { title: 'ঢুকুন — সবুজবিধি' }

// ?next= is where to go after signing in (a path on this site; /account otherwise).
export default async function SignInPage({ searchParams }: PageProps<'/sign-in'>) {
  const next = safeNext((await searchParams).next)
  const session = await getSession().catch((err) => {
    // Next's own signals (e.g. that the page is dynamic) must pass through.
    unstable_rethrow(err)
    // The form still opens, and says so if a code can't be sent.
    console.error('Session check failed', err)
    return null
  })
  if (session) redirect(next)
  return (
    <div className="flex flex-1 flex-col">
      <TopBar back="/" title="মোবাইল নম্বরে ঢুকুন" right={<span className="size-11" />} />
      <SignInForm next={next} />
    </div>
  )
}
