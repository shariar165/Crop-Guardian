import assert from 'node:assert/strict'
import { afterEach, describe, it, mock } from 'node:test'
import { bengaliVoice, loadedVoices, onVoicesChanged, rateOf, RATE, speak, speechChunks, START_TIMEOUT_MS } from './speech'

describe('speechChunks', () => {
  it('splits at Bengali sentence ends', () => {
    assert.deepEqual(speechChunks('আজ বিপদ। পাতা দেখুন। কী করবেন?'), ['আজ বিপদ।', 'পাতা দেখুন।', 'কী করবেন?'])
  })

  it('cuts a long sentence at spaces, never over the limit', () => {
    const text = Array.from({ length: 80 }, () => 'পাতা').join(' ') + '।'
    const chunks = speechChunks(text, 50)
    assert.ok(chunks.length > 1)
    assert.ok(chunks.every((c) => c.length <= 50))
    assert.equal(chunks.join(' '), text)
  })

  it('drops empty pieces', () => {
    assert.deepEqual(speechChunks('  \n।  '), ['।'])
    assert.deepEqual(speechChunks(''), [])
  })
})

describe('rateOf', () => {
  it('is normal unless slow was chosen', () => {
    assert.equal(rateOf(null), RATE.normal)
    assert.equal(rateOf('junk'), RATE.normal)
    assert.equal(rateOf('slow'), RATE.slow)
  })
})

const voice = (lang: string, localService = true) => ({ lang, localService, name: lang }) as SpeechSynthesisVoice

describe('bengaliVoice', () => {
  it('finds Bengali however the engine writes it, and nothing else', () => {
    for (const lang of ['bn', 'bn-BD', 'bn_BD', 'bn-IN', 'ben-BGD']) assert.equal(bengaliVoice([voice('en-US'), voice(lang)])?.lang, lang)
    assert.equal(bengaliVoice([voice('en-US'), voice('hi-IN'), voice('bnt-ZA')]), undefined)
    assert.equal(bengaliVoice([]), undefined)
  })

  it("prefers Bangladesh's voice, then one that reads without the network", () => {
    assert.equal(bengaliVoice([voice('bn-IN'), voice('bn_BD', false)])?.lang, 'bn_BD')
    assert.equal(bengaliVoice([voice('bn-BD', false), voice('bn-BD', true)])?.localService, true)
  })
})

describe('a browser whose speechSynthesis has no addEventListener', () => {
  const old = { getVoices: () => [] } as unknown as SpeechSynthesis

  it('is waited for and read with, not crashed on', async () => {
    onVoicesChanged(old, () => {})()
    assert.deepEqual(await loadedVoices(old, 1), [])
  })
})

// One utterance per test: `engine` plays the phone's part.
describe('speak', () => {
  type Utterance = { onstart?: () => void; onend?: () => void; onerror?: (e: { error: string }) => void }
  const g = globalThis as { SpeechSynthesisUtterance?: unknown }
  const synthOf = (engine: (u: Utterance) => void) => ({ speak: engine, cancel: mock.fn() }) as unknown as SpeechSynthesis
  const read = (engine: (u: Utterance) => void, onStart?: () => void) => {
    g.SpeechSynthesisUtterance = class {}
    return speak(synthOf(engine), 'আজ বিপদ।', { rate: 1, onStart })
  }
  afterEach(() => {
    delete g.SpeechSynthesisUtterance
    mock.timers.reset()
  })

  it('says whether the text was read', async () => {
    const onStart = mock.fn()
    const ok = await read((u) => {
      u.onstart?.()
      u.onend?.()
    }, onStart)
    assert.equal(ok, true)
    assert.equal(onStart.mock.callCount(), 1)
    assert.equal(await read((u) => u.onerror?.({ error: 'synthesis-failed' })), false)
  })

  it('does not count being stopped as a failure', async () => {
    for (const error of ['canceled', 'interrupted']) assert.equal(await read((u) => u.onerror?.({ error })), true, error)
  })

  it('gives up on an engine that never starts, but not on one still reading', async () => {
    mock.timers.enable({ apis: ['setTimeout'] })
    const silent = read(() => {})
    mock.timers.tick(START_TIMEOUT_MS)
    assert.equal(await silent, false)

    let utterance: Utterance = {}
    const long = read((u) => {
      utterance = u
      u.onstart?.()
    })
    mock.timers.tick(START_TIMEOUT_MS * 2)
    utterance.onend?.()
    assert.equal(await long, true)
  })

  it('is a failure, not a crash, when the engine throws', async (t) => {
    t.mock.method(console, 'error', () => {})
    assert.equal(
      await read(() => {
        throw new Error('no engine')
      }),
      false,
    )
  })
})
