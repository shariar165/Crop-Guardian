import { expect, type Page, test } from '@playwright/test'

// The app by voice, for a farmer who can't read. The browser's ears and the phone's voice are made up here:
// `say` is what the farmer says, one entry each time the microphone opens, and `heard()` what the phone said.
test.use({ permissions: ['microphone'], serviceWorkers: 'block' })

const speech = () => {
  localStorage.setItem('crop-guardian:intro-seen', '1')
  const said: string[] = []
  const w = window as unknown as Record<string, unknown>
  w.__said = said
  w.webkitSpeechRecognition = w.SpeechRecognition = class {
    onaudiostart?: () => void
    onresult?: (e: unknown) => void
    onerror?: (e: unknown) => void
    onend?: () => void
    open = false
    start() {
      this.open = true
      const words = JSON.parse(sessionStorage.getItem('say') ?? '[]') as string[]
      const next = words.shift()
      sessionStorage.setItem('say', JSON.stringify(words))
      setTimeout(() => {
        if (!this.open) return
        this.onaudiostart?.()
        if (next) this.onresult?.({ results: [[{ transcript: next }]] })
        else this.onerror?.({ error: 'no-speech' })
        this.stop()
      }, 100)
    }
    stop() {
      if (this.open) this.onend?.()
      this.open = false
    }
    abort() {
      this.stop()
    }
  }
  w.SpeechSynthesisUtterance = class {
    constructor(public text: string) {}
  }
  Object.defineProperty(window, 'speechSynthesis', {
    value: {
      getVoices: () => [{ lang: 'bn-BD', name: 'Bangla', localService: true }],
      speak: (u: SpeechSynthesisUtterance) => {
        said.push(u.text)
        setTimeout(() => u.onstart?.({} as SpeechSynthesisEvent), 5)
        setTimeout(() => u.onend?.({} as SpeechSynthesisEvent), 30)
      },
      cancel() {},
    },
  })
}
const say = (page: Page, ...words: string[]) => page.evaluate((all) => sessionStorage.setItem('say', JSON.stringify(all)), words)
const heard = (page: Page) => page.evaluate(() => (window as unknown as { __said: string[] }).__said.join(' '))

test('a leaf question is read aloud, answered by voice, and the result read by itself', async ({ page }) => {
  test.setTimeout(120_000)
  await page.addInitScript(speech)
  await page.goto('/camera')
  await page.getByRole('button', { name: 'নমুনা ছবি দিয়ে দেখুন / Try a sample leaf' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /নাবি ধসা/ }).click()
  await expect(page).toHaveURL(/[/]result[/]uncertain$/, { timeout: 90_000 })
  await page.getByRole('link', { name: /১টা প্রশ্নের উত্তর দিন/ }).click()
  await expect.poll(() => heard(page)).toContain('সাদা তুলার মতো আস্তরণ আছে?')

  // Neither yes nor no: asked again by itself. Then a "yes", said back before it counts.
  await say(page, 'কী বললেন', 'হ্যাঁ আছে')
  const mic = page.getByRole('button', { name: 'মুখে উত্তর দিন' })
  await expect(mic).toBeInViewport({ ratio: 1 })
  await mic.click()
  await expect(page.getByRole('alert').filter({ hasText: 'হ্যাঁ, না, বা জানি না বলুন' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'নাবি ধসা' })).toBeVisible({ timeout: 15_000 })
  expect(await heard(page)).toMatch(/বুঝতে পারিনি।.*হ্যাঁ, আছে।/)
  await expect.poll(() => heard(page)).toContain('নিচের হলুদ বোতাম চাপুন।')

  await page.getByRole('link', { name: 'ফলাফল ও করণীয় দেখুন' }).click()
  await expect(page).toHaveURL(/[/]result[?]read=1$/)
  await expect.poll(() => heard(page), { timeout: 15_000 }).toContain('প্রথম কাজ।')
  await expect.poll(() => heard(page), { timeout: 15_000 }).toContain('এই ফলাফল পরীক্ষামূলক')
})

test('a tap answers instead of the voice, and nothing said is told so', async ({ page }) => {
  test.setTimeout(120_000)
  await page.addInitScript(speech)
  await page.goto('/camera')
  await page.getByRole('button', { name: 'নমুনা ছবি দিয়ে দেখুন / Try a sample leaf' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /নাবি ধসা/ }).click()
  await expect(page).toHaveURL(/[/]result[/]uncertain$/, { timeout: 90_000 })
  await page.getByRole('link', { name: /১টা প্রশ্নের উত্তর দিন/ }).click()
  await say(page)
  await page.getByRole('button', { name: 'মুখে উত্তর দিন' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'কিছু শোনা যায়নি' })).toBeVisible()
  // A "yes" the app heard is dropped when the farmer taps the other answer.
  await say(page, 'হ্যাঁ')
  await page.getByRole('button', { name: 'মুখে উত্তর দিন' }).click()
  await expect.poll(() => heard(page)).toContain('হ্যাঁ, আছে।')
  await page.getByRole('button', { name: /না, নেই/ }).click()
  await expect(page.getByText('এটা আমি চিনতে পারছি না')).toBeVisible()
  await page.waitForTimeout(2500)
  await expect(page.getByText('এটা আমি চিনতে পারছি না')).toBeVisible()
})

test('a question to the assistant can be spoken, and so can the crop it asks for', async ({ page }) => {
  await page.addInitScript(speech)
  const asked: { question: string; crop: string | null }[] = []
  await page.route('**/api/ask', (route) => {
    const { question, crop } = route.request().postDataJSON()
    asked.push({ question, crop })
    const base = { sources: [], escalate: false, note: null }
    return route.fulfill({ json: crop ? { ...base, answer: 'দাগওয়ালা পাতা ছিঁড়ে ফেলুন।' } : { ...base, answer: 'কোন ফসলের কথা বলছেন?', askCrop: true } })
  })
  await page.goto('/ask')
  await say(page, 'পাতায় দাগ কেন', 'বেগুন')
  await page.getByRole('button', { name: 'মুখে প্রশ্ন করুন' }).click()
  await expect(page.getByText('দাগওয়ালা পাতা ছিঁড়ে ফেলুন।')).toBeVisible({ timeout: 20_000 })
  expect(asked).toEqual([
    { question: 'পাতায় দাগ কেন', crop: null },
    { question: 'পাতায় দাগ কেন', crop: 'brinjal' },
  ])
  await expect.poll(() => heard(page)).toContain('কোন ফসলের কথা বলছেন? দাগওয়ালা পাতা ছিঁড়ে ফেলুন।')

  // With something typed, the words are added to it and nothing is sent.
  await page.getByRole('textbox', { name: 'আপনার প্রশ্ন' }).fill('ধানের')
  await say(page, 'ব্লাস্ট কেমন')
  await page.getByRole('button', { name: 'মুখে প্রশ্ন করুন' }).click()
  await expect(page.getByRole('textbox', { name: 'আপনার প্রশ্ন' })).toHaveValue('ধানের ব্লাস্ট কেমন')
  expect(asked).toHaveLength(2)
})

test('«সব পাতা নিজে থেকে পড়ে শোনাও» on the first card reads each page as it opens', async ({ page }) => {
  await page.addInitScript(speech)
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('opened')) localStorage.removeItem('crop-guardian:intro-seen')
    sessionStorage.setItem('opened', '1')
  })
  await page.goto('/')
  await page.getByRole('switch', { name: 'সব পাতা নিজে থেকে পড়ে শোনাও' }).click()
  await expect.poll(() => heard(page)).toContain('রোজ সকালে ঝুঁকির রং দেখুন।')
  await page.getByRole('button', { name: 'পরের' }).click()
  await expect.poll(() => heard(page)).toContain('সন্দেহ হলে পাতার ছবি তুলুন।')
  await page.getByRole('button', { name: 'বাদ দিন' }).click()
  await page.getByRole('link', { name: 'প্রশ্ন', exact: true }).click()
  await expect.poll(() => heard(page)).toContain('নিচের হলুদ মাইক বোতাম চেপে মুখে বলুন।')
  // And off again, in settings.
  await page.goto('/settings')
  await page.getByRole('radiogroup', { name: 'কখন পড়বে' }).getByRole('radio', { name: '«শুনুন» চাপলে' }).click()
  await page.goto('/guide')
  await page.waitForTimeout(1500)
  expect(await heard(page)).toBe('')
})

test('a field can be told: the crop, then when it was planted', async ({ page }) => {
  await page.addInitScript(speech)
  await page.goto('/planting')
  await say(page, 'কী বললেন', 'আমি ভুট্টা লাগিয়েছি', 'দুই সপ্তাহ আগে')
  await page.getByRole('button', { name: 'মুখে বলুন' }).click()
  await expect(page.getByRole('button', { name: 'ভুট্টা', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: /২ সপ্তাহ আগে/ })).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => heard(page)).toMatch(/ফসলের নাম বলুন।.*কবে লাগিয়েছেন\?.*ভুট্টা।.*ঠিক থাকলে নিচের হলুদ বোতাম চাপুন।/)
  // Another crop doesn't take over the date that was said for this one, and nothing is kept without a tap.
  await page.getByRole('button', { name: 'বেগুন', exact: true }).click()
  await expect(page.getByRole('button', { name: 'তারিখ রাখুন' })).toBeDisabled()
  expect(await page.evaluate(() => localStorage.getItem('crop-guardian:fields'))).toBeNull()
  await say(page, 'আলু ১৫ নভেম্বর')
  await page.getByRole('button', { name: 'মুখে বলুন' }).click()
  await expect(page.getByRole('combobox', { name: 'মাস' })).toHaveValue('11')
  await page.getByRole('button', { name: 'তারিখ রাখুন' }).click()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('crop-guardian:fields'))).toMatch(/potato.*-11-15/)
})

test('the union found by location is confirmed by voice', async ({ page, context }) => {
  await context.grantPermissions(['geolocation', 'microphone'])
  await context.setGeolocation({ latitude: 25.0, longitude: 89.32 })
  await page.addInitScript(speech)
  await page.goto('/planting')
  await page.getByRole('button', { name: 'আমার অবস্থান থেকে বেছে নিন' }).click()
  const card = page.locator('form', { hasText: 'এটাই?' })
  await expect(card).toBeVisible()
  const union = await card.locator('.font-display').first().innerText()
  await card.getByRole('button', { name: 'ইউনিয়নের নাম শোনান' }).click()
  await expect.poll(() => heard(page)).toContain('এটাই হলে হ্যাঁ বলুন')
  await say(page, 'আলু', 'হ্যাঁ এটাই')
  await card.getByRole('button', { name: 'মুখে বলুন' }).click()
  await expect(card.getByRole('alert')).toHaveText('বুঝতে পারিনি। হ্যাঁ বা না বলুন।')
  await card.getByRole('button', { name: 'মুখে বলুন' }).click()
  await expect(card).toHaveCount(0)
  await expect(page.getByText(union.split(',')[0]).first()).toBeVisible()
  await expect.poll(async () => (await context.cookies()).some((c) => c.name === 'cg-union')).toBe(true)
})
