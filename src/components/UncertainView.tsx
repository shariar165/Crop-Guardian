'use client'

import { PrimaryLink, SectionRule } from '@/components/Buttons'
import CapturedThumb from '@/components/CapturedThumb'
import { Loading, NoDiagnosis, ValidationBadge, WhyCard } from '@/components/DiagnosisParts'
import { ChatQuestionIcon, QuestionIcon, SendIcon } from '@/components/icons'
import { CandidateThumb } from '@/components/illustrations'
import ListenButton from '@/components/ListenButton'
import OfficerShareButton from '@/components/OfficerShareButton'
import TopBar, { HomeLink } from '@/components/TopBar'
import { toBnDigits } from '@/lib/bn'
import { contentOf } from '@/lib/diagnosis/content'
import { CONFIDENCE_WORD, labelOf } from '@/lib/diagnosis/explain'
import { toConfirm } from '@/lib/diagnosis/flow'
import { questionCount } from '@/lib/diagnosis/questions'
import { useDiagnosis } from '@/lib/diagnosis/useDiagnosis'

export default function UncertainView() {
  const view = useDiagnosis()
  if (view.status === 'loading') return <Loading />
  if (view.status === 'empty') return <NoDiagnosis />

  const { crop, config, record } = view
  const candidates = record.result.candidates
  // One disease the farmer must confirm: not named before the question, so the name can't prompt a
  // "yes" (the answer is the only safeguard). The officer still sees the model's guess.
  const neutral = toConfirm(record)
  const heading = neutral ? 'ছবি দেখে নিশ্চিত হওয়া যায় না' : `${toBnDigits(candidates.length)}টার যেকোনোটা হতে পারে`
  const asks = questionCount(candidates, [], crop)
  const ask = `${toBnDigits(asks)}টা প্রশ্নের উত্তর দিন`
  const lead = neutral ? `${ask}, তারপর করণীয় বলব।` : 'ভুল ওষুধ এড়াতে আমি আন্দাজে একটা নাম বলব না।'
  const speech = neutral
    ? `${CONFIDENCE_WORD.uncertain}। ${heading}। ${lead}`
    : `${CONFIDENCE_WORD.uncertain}। ${heading}: ` +
      candidates.map((id) => labelOf(id, config)).join(', ') +
      `। ${lead}` +
      (asks ? ` বাছাই করতে ${ask}।` : ' কৃষি কর্মকর্তাকে দেখান।')

  return (
    <div className="flex flex-1 flex-col">
      <TopBar
        back="/camera"
        title="ফলাফল"
        right={
          <div className="flex gap-1.5">
            <ListenButton text={speech} label="ফলাফল পড়ে শোনান" />
            <HomeLink />
          </div>
        }
      />

      <div className="flex shrink-0 items-start gap-3.5 px-4">
        <div className="stitch relative flex h-28 w-[92px] shrink-0 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-[18px] bg-[#1F2A17]!">
          <CapturedThumb />
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="flex h-8 items-center gap-1.5 self-start rounded-2xl bg-sun px-3 text-[0.9375rem] font-bold text-ink">
            <QuestionIcon size={18} weight={2.4} />
            {CONFIDENCE_WORD.uncertain}
          </span>
          <h1 className="m-0 font-display text-[1.5625rem] leading-[1.15] font-extrabold">{heading}</h1>
          <p className="m-0 text-[0.9375rem] leading-[1.45]">{lead}</p>
        </div>
      </div>
      <ValidationBadge crop={crop} sample={record.sample} className="mx-4 mt-2.5" />

      {!neutral && (
        <>
          <SectionRule label="সম্ভাব্য তালিকা" className="mx-4 mt-4 mb-2.5" />

          <ul className="m-0 flex shrink-0 list-none flex-col gap-2.5 px-4">
            {candidates.map((id) => (
              <li key={id} className="stitch flex items-center gap-3 rounded-[18px] px-3.5 py-3">
                <CandidateThumb crop={crop} id={id} />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <div className="flex flex-wrap items-baseline gap-1.5">
                    <span className="font-display text-xl font-extrabold">{labelOf(id, config)}</span>
                    <span className="text-sm text-muted" lang="en">
                      {contentOf(crop, id)?.en}
                    </span>
                  </div>
                  <span className="text-sm leading-[1.4]">{contentOf(crop, id)?.sign}</span>
                </div>
              </li>
            ))}
          </ul>

          <WhyCard crop={crop} record={record} config={config} title="ছবি আর আবহাওয়া" />
        </>
      )}

      <div className="min-h-4 flex-1" />

      <div className="flex shrink-0 flex-col gap-2 px-4 pb-[18px]">
        {asks > 0 && (
          <PrimaryLink href="/questions" className="min-h-[72px] gap-3 px-4 py-2">
            <ChatQuestionIcon size={30} weight={2.2} />
            <span className="flex flex-col leading-[1.2]">
              <span className="font-display text-[1.375rem] font-extrabold">{ask}</span>
              <span className="text-sm font-medium">পাতা দেখে হ্যাঁ বা না বলুন</span>
            </span>
          </PrimaryLink>
        )}
        <OfficerShareButton
          record={record}
          config={config}
          className="flex min-h-12 items-center justify-center gap-2 border-0 bg-transparent text-base font-bold text-teal"
        >
          <SendIcon size={20} />
          সরাসরি কৃষি কর্মকর্তাকে পাঠান
        </OfficerShareButton>
      </div>
    </div>
  )
}
