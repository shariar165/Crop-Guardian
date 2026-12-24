'use client'

import { useEffect } from 'react'
import { primaryClass } from '@/components/Buttons'
import { RestartIcon, WarnIcon } from '@/components/icons'

/**
 * Shown in place of a page that broke (src/app/error.tsx and global-error.tsx). Next's own screen is in
 * English: «This page couldn't load». The buttons load a page afresh rather than call Next's retry(),
 * which would keep whatever broke in this tab, such as files from before an update.
 */
export default function ErrorScreen({ error }: { error: unknown }) {
  useEffect(() => {
    console.error(error)
  }, [error])
  return (
    <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-10 text-center">
      <span className="flex size-[72px] items-center justify-center rounded-full bg-amber-soft text-amber">
        <WarnIcon size={40} />
      </span>
      <h1 className="m-0 font-display text-[1.875rem] leading-[1.15] font-extrabold">পাতাটা খুলল না</h1>
      <p className="m-0 text-base leading-[1.45] text-muted">আবার চেষ্টা করুন। তাতেও না হলে একটু পরে আসুন। পাতার ছবি তুলে রোগ চেনা এখনো চলবে।</p>
      <button type="button" onClick={() => location.reload()} className={`${primaryClass} mt-2 min-h-[64px] w-full gap-2.5 font-display text-xl font-extrabold`}>
        <RestartIcon size={26} weight={2.2} />
        আবার চেষ্টা করুন
      </button>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full load, as above */}
      <a href="/camera" className="flex min-h-11 items-center text-base font-bold text-teal">
        পাতার ছবি তুলুন
      </a>
    </div>
  )
}
