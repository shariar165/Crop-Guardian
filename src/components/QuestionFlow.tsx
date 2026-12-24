'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Loading, NoDiagnosis } from '@/components/DiagnosisParts'
import { toBnDigits } from '@/lib/bn'
import { type Answer, saveDiagnosis } from '@/lib/captureStore'
import { PHOTO_SPECS } from '@/lib/diagnosis/crops'
import { DONT_GUESS, labelOf, NARROWED } from '@/lib/diagnosis/explain'
import { finalOf, notConfirmedHints, toConfirm } from '@/lib/diagnosis/flow'
import { nextQuestion, questionCount, remainingAfter } from '@/lib/diagnosis/questions'
import { useDiagnosisState } from '@/lib/diagnosis/useDiagnosis'
import { narrowedSpeech, NOT_MATCHING, notConfirmedSpeech, STILL_UNSURE } from '@/lib/voice/speeches'
import AskedQuestion from './AskedQuestion'
import { primaryClass, tealClass } from './Buttons'
import { BackIcon, CheckIcon, HomeIcon, QuestionIcon, RestartIcon, WarnIcon } from './icons'
import ListenButton from './ListenButton'
import OfficerShareButton from './OfficerShareButton'
import { RoundLink } from './TopBar'

export default function QuestionFlow() {
  const [view, setRecord] = useDiagnosisState()
  // The farmer answers by voice, so the app goes on by itself: it listens after reading a question, and
  // reads the end aloud.
  const [talking, setTalking] = useState(false)
  if (view.status === 'loading') return <Loading />
  if (view.status === 'empty') return <NoDiagnosis />

  const { crop, config, record } = view
  const candidates = record.result.candidates
  const answers = record.answers
  const left = remainingAfter(candidates, answers, crop)
  const q = nextQuestion(candidates, answers, crop)
  const total = questionCount(candidates, answers, crop)
  // 'one' only once there is a final answer: a disease the crop must confirm needs the farmer's "yes".
  const final = finalOf(record)
  const outcome = q ? null : final ? 'one' : PHOTO_SPECS[crop].confirmDiseases ? 'unknown' : left.length === 0 ? 'none' : 'many'
  // A single disease to confirm isn't named until the farmer has said "yes".
  const neutral = toConfirm(record)
  const hints = outcome === 'unknown' ? notConfirmedHints(record) : []
  const advice = hints.length ? hints : [DONT_GUESS]
  const narrowed = final?.confirmed ? NARROWED.confirmed : NARROWED.other
  const stepLabel = q ? `প্রশ্ন ${toBnDigits(answers.length + 1)} / ${toBnDigits(total)}` : 'শেষ'

  // Answers are saved with the diagnosis.
  const update = (next: typeof answers) => {
    const updated = { ...record, answers: next }
    setRecord(updated)
    saveDiagnosis(updated).catch((err) => console.error('Could not save the answer', err))
  }
  const answer = (kind: Answer) => q && update([...answers, { question: q.id, answer: kind }])

  const name = final ? labelOf(final.id, config) : ''
  const speech = q
    ? [q.text]
    : outcome === 'one'
      ? narrowedSpeech({ narrowed, name })
      : outcome === 'unknown'
        ? notConfirmedSpeech(advice)
        : [outcome === 'none' ? NOT_MATCHING : STILL_UNSURE]

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between px-4">
        <RoundLink href="/result/uncertain" label="ফিরে যান">
          <BackIcon />
        </RoundLink>
        <div className="flex flex-col items-center gap-1">
          <h1 className="m-0 font-display text-[1.1875rem] font-bold" aria-live="polite">
            {stepLabel}
          </h1>
          <div className="flex gap-1.5" aria-hidden="true">
            {Array.from({ length: Math.max(total, 1) }, (_, i) => (
              <span key={i} className={`h-1.5 w-[26px] rounded-[3px] ${i <= answers.length || !q ? 'bg-sun' : 'bg-line'}`} />
            ))}
          </div>
        </div>
        <ListenButton key={outcome} text={speech} label={q ? 'প্রশ্নটি আবার শোনান' : 'পড়ে শোনান'} auto={outcome !== null && talking} main={outcome !== null} />
      </header>

      {!neutral && (
        <section className="stitch-lg mx-4 flex shrink-0 flex-col gap-2.5 rounded-[20px] px-3.5 pt-3.5 pb-4">
          <div className="flex items-center justify-between px-1">
            <span className="text-sm font-bold text-muted">সম্ভাব্য তালিকা</span>
            <span className="text-sm font-bold text-teal" aria-live="polite">
              বাকি {toBnDigits(left.length)}টা
            </span>
          </div>
          <ul className="m-0 flex min-h-[52px] list-none flex-wrap gap-2 p-0">
            {candidates.map((id) => {
              const gone = !left.includes(id)
              return (
                <li
                  key={id}
                  className={`flex h-11 items-center gap-1.5 rounded-full border-2 px-3.5 text-base font-bold transition-all duration-300 ${
                    gone ? 'border-line bg-sand/60 text-muted' : 'border-sun bg-sun-soft'
                  }`}
                >
                  <span className={gone ? 'line-through decoration-2' : ''}>{labelOf(id, config)}</span>
                  {gone && <span className="rounded-lg bg-danger-soft px-[7px] py-px text-sm font-bold text-[#8A3424]">বাদ</span>}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {q ? (
        <AskedQuestion key={q.id} question={q} talking={talking} onTalking={setTalking} onAnswer={answer} />
      ) : (
        <div className="flex flex-1 flex-col gap-3.5 px-4 py-[18px]">
          <div className="flex flex-1 flex-col items-center justify-center gap-2.5 rounded-3xl border-[1.5px] border-line bg-paper px-5 py-[22px] text-center outline-[1.5px] outline-offset-[-9px] outline-stitch outline-dashed">
            {outcome === 'one' ? (
              <>
                <span className="flex size-[72px] items-center justify-center rounded-full bg-leaf-soft text-leaf">
                  <CheckIcon size={40} weight={2.6} />
                </span>
                <span className="text-base font-semibold text-muted">{narrowed}</span>
                <h2 className="m-0 font-display text-[2.5rem] leading-[1.1] font-extrabold">{name}</h2>
                <span className="max-w-[280px] text-[0.9375rem] leading-[1.45]">ছবি আর আপনার উত্তর মিলিয়ে বাছাই করলাম।</span>
              </>
            ) : outcome === 'unknown' ? (
              <>
                <span className="flex size-[72px] items-center justify-center rounded-full bg-amber-soft text-amber">
                  <QuestionIcon size={40} weight={2.2} />
                </span>
                <h2 className="m-0 font-display text-[1.875rem] leading-[1.15] font-extrabold">এটা আমি চিনতে পারছি না</h2>
                {advice.map((line) => (
                  <span key={line} className="max-w-[290px] text-[0.9375rem] leading-[1.45]">
                    {line}।
                  </span>
                ))}
              </>
            ) : (
              <>
                <span className="flex size-[72px] items-center justify-center rounded-full bg-amber-soft text-amber">
                  {outcome === 'none' ? <WarnIcon size={40} weight={2.2} /> : <QuestionIcon size={40} weight={2.2} />}
                </span>
                <h2 className="m-0 font-display text-[1.875rem] leading-[1.15] font-extrabold">
                  {outcome === 'none' ? 'উত্তর ছবির সাথে মিলছে না' : 'এখনও নিশ্চিত নই'}
                </h2>
                <span className="max-w-[290px] text-[0.9375rem] leading-[1.45]">আন্দাজে ওষুধ না দিয়ে কৃষি কর্মকর্তাকে দেখানোই ভালো।</span>
              </>
            )}
          </div>
          {outcome === 'one' ? (
            <Link
              href={talking ? '/result?read=1' : '/result'}
              className={`${primaryClass} min-h-[70px] gap-2.5 font-display text-[1.375rem] font-extrabold`}
            >
              ফলাফল ও করণীয় দেখুন
            </Link>
          ) : (
            <OfficerShareButton
              record={record}
              config={config}
              className={`${tealClass} min-h-[70px] gap-2.5 font-display text-[1.375rem] font-extrabold`}
            >
              কৃষি কর্মকর্তাকে পাঠান
            </OfficerShareButton>
          )}
          <div className="flex flex-wrap items-center justify-center gap-x-3">
            <button
              type="button"
              onClick={() => update([])}
              className="flex min-h-12 items-center gap-1.5 border-0 bg-transparent px-2 text-base font-bold text-teal"
            >
              <RestartIcon size={20} weight={2.2} />
              আবার শুরু করুন
            </button>
            <Link href="/" className="flex min-h-12 items-center gap-1.5 px-2 text-base font-bold text-teal no-underline">
              <HomeIcon size={20} weight={2.2} />
              হোমে যান
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
