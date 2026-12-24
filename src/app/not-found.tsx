import { PrimaryLink } from '@/components/Buttons'
import { HomeIcon, SearchIcon } from '@/components/icons'

export const metadata = { title: 'পাতা পাওয়া যায়নি — সবুজবিধি' }

export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="flex size-[72px] items-center justify-center rounded-full bg-mist text-teal">
        <SearchIcon size={40} />
      </span>
      <h1 className="m-0 font-display text-[1.875rem] leading-[1.15] font-extrabold">পাতাটা পাওয়া গেল না</h1>
      <p className="m-0 text-base leading-[1.45] text-muted">লিংকটা ভুল হতে পারে, বা পাতাটা আর নেই।</p>
      <PrimaryLink href="/" className="mt-2 min-h-[64px] w-full gap-2.5 font-display text-xl font-extrabold">
        <HomeIcon size={26} weight={2.2} />
        হোমে যান
      </PrimaryLink>
    </div>
  )
}
