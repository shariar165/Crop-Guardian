import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import BottomNav from '@/components/BottomNav'
import GuideIcon from '@/components/GuideIcon'
import ListenButton from '@/components/ListenButton'
import TopBar from '@/components/TopBar'
import { toBnDigits } from '@/lib/bn'
import { GUIDE_CROPS, GUIDE_SOURCES, GUIDES } from '@/lib/cropGuides'
import { type CropId, CROPS } from '@/lib/crops'
import { sectionSpeech } from '@/lib/voice/speeches'

// One page per crop with a guide (/potato; /paddy and others as their guides are written), all built
// at build time. Static routes such as /map still win over this segment, and any other path is a 404.
export const dynamicParams = false
export const generateStaticParams = () => GUIDE_CROPS.map((crop) => ({ crop }))

const titleOf = (crop: CropId) => `${CROPS[crop].nameBn} চাষের পরামর্শ`
const guideCrop = (crop: string): CropId | null => (GUIDE_CROPS.includes(crop as CropId) ? (crop as CropId) : null)

export async function generateMetadata({ params }: PageProps<'/[crop]'>): Promise<Metadata> {
  const crop = guideCrop((await params).crop)
  return { title: crop ? `${titleOf(crop)} — সবুজবিধি` : 'সবুজবিধি' }
}

// Growing, harvest, storage and disease advice for Bangladesh, each part with its own read-aloud.
// Cached for offline use (public/sw.js), since it is read in the field.
export default async function CropGuidePage({ params }: PageProps<'/[crop]'>) {
  const crop = guideCrop((await params).crop)
  if (!crop) notFound()
  const sections = GUIDES[crop] ?? []
  const sources = GUIDE_SOURCES[crop] ?? []
  return (
    <div className="flex flex-1 flex-col">
      <TopBar back="/" title={titleOf(crop)} right={<span className="size-11" />} />

      <nav aria-label="পরামর্শের অংশ" className="mx-4 flex shrink-0 flex-wrap gap-1.5">
        {sections.map((s, i) => (
          <a key={s.id} href={`#${s.id}`} className="rounded-full bg-sand px-3 py-1 text-base font-semibold text-muted-2 no-underline">
            {toBnDigits(i + 1)}. {s.title.split(':')[0]}
          </a>
        ))}
      </nav>

      <ol className="m-0 mt-3 flex shrink-0 list-none flex-col gap-3 px-4 pb-4">
        {sections.map((s, i) => (
          <li key={s.id} id={s.id} className="stitch-lg flex scroll-mt-4 flex-col gap-2.5 rounded-[20px] p-4">
            <div className="flex items-center gap-3">
              <GuideIcon kind={s.icon} />
              <h2 className="m-0 flex-1 font-display text-[1.1875rem] leading-[1.2] font-extrabold">
                {toBnDigits(i + 1)}. {s.title}
              </h2>
            </div>

            <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5 text-[0.9375rem] leading-[1.45]">
              {s.lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>

            <p className="m-0 text-sm text-muted">সূত্র: {s.source}</p>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <ListenButton main={i === 0} text={sectionSpeech(s)} label={`${s.title} পড়ে শোনান`} />
              {s.link && (
                <Link href={s.link.href} className="text-base font-bold text-teal">
                  {s.link.label} →
                </Link>
              )}
            </div>
          </li>
        ))}

        <li id="sources" className="stitch-lg flex scroll-mt-4 flex-col gap-2.5 rounded-[20px] p-4">
          <div className="flex items-center gap-3">
            <GuideIcon kind="doc" />
            <h2 className="m-0 flex-1 font-display text-[1.1875rem] leading-[1.2] font-extrabold">সূত্র</h2>
          </div>
          <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5 text-[0.875rem] leading-[1.45]">
            {sources.map((s) =>
              s.href ? (
                <li key={s.label}>
                  <a href={s.href} target="_blank" rel="noreferrer" className="text-teal">
                    {s.label}
                  </a>
                </li>
              ) : (
                <li key={s.label}>{s.label}</li>
              ),
            )}
          </ul>
          <p className="m-0 text-[0.875rem] leading-[1.45]">পরামর্শগুলো পরীক্ষামূলক। ওষুধ সবসময় লেবেল অনুযায়ী দিন, সন্দেহ হলে উপসহকারী কৃষি কর্মকর্তার পরামর্শ নিন।</p>
        </li>
      </ol>

      <div className="min-h-4 flex-1" />
      <BottomNav />
    </div>
  )
}
