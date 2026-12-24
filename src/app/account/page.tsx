import Link from 'next/link'
import AlertToggle from '@/components/AlertToggle'
import BottomNav from '@/components/BottomNav'
import { outlineClass, tealClass } from '@/components/Buttons'
import { PersonIcon } from '@/components/icons'
import ListenButton from '@/components/ListenButton'
import SignOutButton from '@/components/SignOutButton'
import TopBar from '@/components/TopBar'
import { isRole, type Role } from '@/lib/auth/roles'
import { requireUser } from '@/lib/auth/session'
import { getAlert } from '@/lib/alertDb'
import { viewerLabel } from '@/lib/showcase'
import { getPlace } from '@/lib/place'
import { accountSpeech } from '@/lib/voice/speeches'

export const metadata = { title: 'আমার অ্যাকাউন্ট — সবুজবিধি' }

const ROLE_LABEL: Record<Role, string> = { farmer: 'কৃষক', officer: 'কৃষি কর্মকর্তা' }

export default async function AccountPage() {
  const { user, showcase } = await requireUser('/account')
  const role = isRole(user.role) ? user.role : 'farmer'
  // The showcase officer has no phone to text. The account must open even if alerts can't be read.
  const [alert, place] = showcase
    ? [null, null]
    : await Promise.all([getAlert(user.id).catch((err) => (console.error('Alert read failed', err), null)), getPlace()])
  return (
    <div className="flex flex-1 flex-col">
      <TopBar
        back="/"
        title="আমার অ্যাকাউন্ট"
        right={place ? <ListenButton main text={accountSpeech({ alerts: alert?.enabled === true, needsUnion: place.union === null })} label="পড়ে শোনান" /> : <span className="size-11" />}
      />
      <div className="flex shrink-0 flex-col gap-4 px-4">
        <section className="stitch-lg flex items-center gap-3.5 rounded-[20px] p-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-mist text-teal">
            <PersonIcon size={30} />
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-sm font-semibold text-muted">{ROLE_LABEL[role]}</span>
            <span className="font-display text-[1.4375rem] font-extrabold">{viewerLabel(user, showcase)}</span>
          </div>
        </section>
        {place && <AlertToggle enabled={alert?.enabled === true} place={place.union ? place.name : null} />}
        {role === 'officer' && (
          <Link href="/officer" className={`${tealClass} h-[58px] text-lg font-bold`}>
            কৃষকদের পাঠানো কেস
          </Link>
        )}
        <Link href="/planting" className="text-center text-base font-bold text-teal">
          আমার জমি: ইউনিয়ন আর রোপণের তারিখ
        </Link>
        <Link href="/guide" className="text-center text-base font-bold text-teal">
          কীভাবে ব্যবহার করবেন
        </Link>
        {showcase ? (
          // Nobody is signed in, so there is nothing to sign out of; a real farmer still needs a way in.
          <Link href="/sign-in?next=/account" className={`${outlineClass} min-h-[52px] text-base font-bold`}>
            নিজের মোবাইল নম্বর দিয়ে ঢুকুন
          </Link>
        ) : (
          <SignOutButton />
        )}
      </div>
      <div className="min-h-4 flex-1" />
      <BottomNav />
    </div>
  )
}
