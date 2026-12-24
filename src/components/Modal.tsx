'use client'

import { useEffect, useRef } from 'react'

/**
 * A pop-up over the page, as a native <dialog>: the browser keeps focus and screen readers inside it,
 * and closes it with Esc and Android's Back button, which would otherwise leave the page. Render it to
 * open it, and stop rendering it in `onClose`. Focus goes to the element marked `data-autofocus`, so a
 * stray Enter doesn't press a button that changes something. `className` sets its height and background;
 * a layout class needs `open:`, or the box shows before it is opened.
 */
export default function Modal({
  labelledBy,
  onClose,
  role,
  className,
  children,
}: {
  labelledBy: string
  onClose: () => void
  role?: 'alertdialog'
  className: string
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      role={role}
      aria-labelledby={labelledBy}
      // `close` arrives a moment late: ignore one from before React re-opened it (Strict Mode, in development).
      onClose={() => {
        if (ref.current && !ref.current.open) onClose()
      }}
      // The dialog fills its box, so a tap on the dialog itself is a tap outside the sheet in it.
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      // Its own ring colour: it can open over a dark screen, which has set a light one.
      className={`phone-width mx-auto text-ink [--focus-ring:var(--color-teal)] backdrop:bg-black/50 ${className}`}
    >
      {children}
    </dialog>
  )
}

/** A Modal whose content is a card at the bottom of the screen, within a thumb's reach. */
export function Sheet({ children, ...modal }: Omit<React.ComponentProps<typeof Modal>, 'className'>) {
  return (
    <Modal {...modal} className="mt-auto max-h-dvh bg-transparent p-3">
      <div className="flex max-h-[calc(100dvh-24px)] flex-col gap-3 overflow-y-auto rounded-[20px] bg-cream p-4">{children}</div>
    </Modal>
  )
}
