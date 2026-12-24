// Speaking and listening take turns, one at a time in the whole app: a microphone that is open while the
// phone speaks hears the phone.
let stopCurrent: (() => void) | null = null

/** Stops what is speaking or listening now. `stop` will stop what starts instead. Returns a way to end the turn. */
export function takeTurn(stop: () => void): () => void {
  stopCurrent?.()
  stopCurrent = stop
  return () => {
    if (stopCurrent === stop) stopCurrent = null
  }
}
