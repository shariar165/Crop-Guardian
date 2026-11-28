import { FieldStrip, LogoMark } from '@/components/illustrations'

const DOT_DELAYS = ['0s', '0.15s', '0.3s']

// Shown at once while a server page (Home's forecast, the map, the account…) is still on its way.
// One file for every route, so the words say nothing about weather.
export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="relative flex flex-1 flex-col items-center justify-center gap-3 bg-cream px-6 pb-16">
      <LogoMark className="size-20 motion-safe:animate-pulse" />
      <div className="flex flex-col items-center leading-[1.15]">
        <span className="font-display text-[1.75rem] font-extrabold">সবুজবিধি</span>
        <span className="text-sm font-medium text-muted">মাঠের সৎ ডাক্তার</span>
      </div>
      <div aria-hidden="true" className="mt-3 flex gap-2">
        {DOT_DELAYS.map((delay) => (
          <span key={delay} className="loading-dot size-2.5 rounded-full bg-leaf" style={{ animationDelay: delay }} />
        ))}
      </div>
      <span className="text-[0.9375rem] font-medium text-muted">একটু অপেক্ষা করুন…</span>
      <FieldStrip />
    </div>
  )
}
