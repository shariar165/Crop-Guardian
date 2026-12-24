// The microphone as React state. Client-only.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { canHear, hear, type HeardText, type Hearing } from './hear'

// `opening`: asked for; the browser may be asking the farmer. `thinking`: heard, not written down yet.
export type MicState = 'closed' | 'opening' | 'open' | 'thinking'

export type Mic = {
  // False on a browser with no way to hear, on the server and during hydration.
  supported: boolean
  state: MicState
  listen: (onWords?: (soFar: string) => void) => Promise<HeardText>
  // The farmer has finished: what was heard so far counts.
  finish: () => void
  cancel: () => void
}

const noSubscribe = () => () => {}

export function useHearing(): Mic {
  const supported = useSyncExternalStore(noSubscribe, canHear, () => false)
  const [state, setState] = useState<MicState>('closed')
  const current = useRef<Hearing | null>(null)

  // Leaving the page closes the microphone.
  useEffect(() => {
    return () => current.current?.cancel()
  }, [])

  async function listen(onWords?: (soFar: string) => void): Promise<HeardText> {
    setState('opening')
    const mine = hear({ onOpen: () => setState('open'), onClosed: () => setState('thinking'), onWords })
    current.current = mine
    const heard = await mine.result
    if (current.current === mine) {
      current.current = null
      setState('closed')
    }
    return heard
  }

  return { supported, state, listen, finish: () => current.current?.finish(), cancel: () => current.current?.cancel() }
}
