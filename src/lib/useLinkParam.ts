import { useSyncExternalStore } from 'react'

const noSubscribe = () => () => {}

// A query parameter, read after hydration (null before), so the page stays static and works offline.
export function useLinkParam(name: string): string | null {
  return useSyncExternalStore(
    noSubscribe,
    () => new URLSearchParams(window.location.search).get(name),
    () => null,
  )
}
