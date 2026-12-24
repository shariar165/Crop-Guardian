import { expect, type Page, test } from '@playwright/test'

const INTRO_SEEN = () => localStorage.setItem('crop-guardian:intro-seen', '1')

test('the intro\'s পরের button is on screen without scrolling', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'পরের' })).toBeInViewport()
})

test('the bottom nav stays on screen while Home scrolls', async ({ page }) => {
  await page.addInitScript(INTRO_SEEN)
  await page.goto('/')
  await page.mouse.wheel(0, 600)
  await expect(page.getByRole('navigation', { name: 'মূল মেনু' })).toBeInViewport({ ratio: 1 })
})

test('the camera\'s shutter, gallery and crop switch fit on a 360×640 screen', async ({ page }) => {
  await page.goto('/camera')
  await expect(page.getByRole('button', { name: 'ছবি তুলুন', exact: true }).last()).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'গ্যালারি থেকে ছবি নিন' })).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('radiogroup', { name: 'কোন ফসলের পাতা' })).toBeInViewport({ ratio: 1 })
})

// Guides are one page per crop (src/app/[crop]); only crops with a guide have a page.
test('/potato is the potato guide, and Home links to it', async ({ page }) => {
  await page.addInitScript(INTRO_SEEN)
  await page.goto('/')
  await page.getByRole('link', { name: 'আলু চাষের পরামর্শ →' }).click()
  await expect(page).toHaveURL(/\/potato$/)
  await expect(page.getByRole('heading', { name: 'আলু চাষের পরামর্শ' })).toBeVisible()
  expect((await page.request.get('/paddy')).status()).toBe(404)
})

const BURY = /পুঁতে ফেলুন/

// The real FP16-weight model in onnxruntime-web decides the late-blight showcase sample
// (src/lib/diagnosis/samples.ts) as the notebook did. A potato disease the photos are sure of isn't
// named yet (`confirmDiseases` in src/lib/diagnosis/crops.ts): the farmer is asked its hallmark.
async function lateBlightSample(page: Page) {
  await page.goto('/camera')
  await page.getByRole('button', { name: 'নমুনা ছবি দিয়ে দেখুন / Try a sample leaf' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /নাবি ধসা/ }).click()
  await expect(page).toHaveURL(/[/]result[/]uncertain$/, { timeout: 90_000 })
  await expect(page.getByRole('heading', { level: 1, name: 'ছবি দেখে নিশ্চিত হওয়া যায় না' })).toBeVisible()
  await expect(page.getByText('নাবি ধসা')).toHaveCount(0)
  await page.getByRole('link', { name: /১টা প্রশ্নের উত্তর দিন/ }).click()
  await expect(page.getByRole('heading', { level: 2, name: /দাগের কিনারায় কি সাদা তুলার মতো আস্তরণ আছে/ })).toBeVisible()
  await expect(page.getByText('নাবি ধসা')).toHaveCount(0)
}

// The farmer's "yes" shows the disease, labelled as from their answer, with the pull-up step.
async function confirmLateBlight(page: Page) {
  await page.getByRole('button', { name: /হ্যাঁ, আছে/ }).click()
  await page.getByRole('link', { name: 'ফলাফল ও করণীয় দেখুন' }).click()
  await expect(page).toHaveURL(/[/]result$/)
  await expect(page.getByRole('heading', { level: 1, name: 'নাবি ধসা' })).toBeVisible()
}

test('a sure late-blight sample is shown only after the farmer confirms it', async ({ page }) => {
  test.setTimeout(120_000)
  await lateBlightSample(page)
  await confirmLateBlight(page)
  await expect(page.getByText('ছবি আর আপনার উত্তর মিলিয়ে').first()).toBeVisible()
  await expect(page.getByText(BURY)).toBeVisible()
})

test('an unconfirmed late-blight sample is "can’t identify", with what to look for, never the pull-up step', async ({ page }) => {
  test.setTimeout(120_000)
  await lateBlightSample(page)
  await page.getByRole('button', { name: /না, নেই/ }).click()
  await expect(page.getByText('এটা আমি চিনতে পারছি না')).toBeVisible()
  await expect(page.getByText(/কাল ভোরে আবার পাতা উল্টে দেখুন/)).toBeVisible()
  await expect(page.getByText(/দাগ ছড়াতে থাকলে আজই কৃষি কর্মকর্তাকে দেখান/)).toBeVisible()
  await expect(page.getByText(BURY)).toHaveCount(0)
  await page.goto('/result')
  await expect(page).toHaveURL(/[/]result[/]uncertain$/)
  await expect(page.getByText(BURY)).toHaveCount(0)
})

// Brinjal's phomopsis sample: the unseen verticillium wilt came out as phomopsis 128 of 160 times, so
// a sure phomopsis is held back until the farmer has seen its black pinpoint dots. Without them it is
// "can't identify", with the wilt check and never the burying step.
test('a sure brinjal phomopsis sample asks for the black dots, and without them is "can’t identify"', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/camera?crop=brinjal')
  await page.getByRole('button', { name: 'নমুনা ছবি দিয়ে দেখুন / Try a sample leaf' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /ফোমপসিস/ }).click()
  await expect(page).toHaveURL(/[/]result[/]uncertain$/, { timeout: 90_000 })
  await expect(page.getByText('ফোমপসিস ব্লাইট')).toHaveCount(0)
  await page.getByRole('link', { name: /১টা প্রশ্নের উত্তর দিন/ }).click()
  await expect(page.getByRole('heading', { level: 2, name: /কালো বিন্দু/ })).toBeVisible()
  await page.getByRole('button', { name: /না, নেই/ }).click()
  await expect(page.getByText('এটা আমি চিনতে পারছি না')).toBeVisible()
  await expect(page.getByText(/গাছ কি ঢলে পড়ছে/)).toBeVisible()
  await expect(page.getByText(BURY)).toHaveCount(0)
})

test('/brinjal is the brinjal guide', async ({ page }) => {
  await page.goto('/brinjal')
  await expect(page.getByRole('heading', { name: 'বেগুন চাষের পরামর্শ' })).toBeVisible()
  await expect(page.getByText(/সেক্স ফেরোমন ফাঁদ/).first()).toBeVisible()
})

// Maize's grey leaf spot sample: the model is sure, but its spots are small, not the narrow boxes the
// hallmark question asks about. A "no" is "can't identify", never the residue-burning step.
test('a sure maize grey leaf spot sample asks for the narrow boxes, and without them is "can’t identify"', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/camera?crop=maize')
  await page.getByRole('button', { name: 'নমুনা ছবি দিয়ে দেখুন / Try a sample leaf' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /ধূসর দাগ/ }).click()
  await expect(page).toHaveURL(/[/]result[/]uncertain$/, { timeout: 90_000 })
  await expect(page.getByText('পাতার ধূসর দাগ')).toHaveCount(0)
  await page.getByRole('link', { name: /১টা প্রশ্নের উত্তর দিন/ }).click()
  await expect(page.getByRole('heading', { level: 2, name: /চারকোনা/ })).toBeVisible()
  await page.getByRole('button', { name: /না, নেই/ }).click()
  await expect(page.getByText('এটা আমি চিনতে পারছি না')).toBeVisible()
  await expect(page.getByText(/পুড়িয়ে বা মাটিতে পুঁতে/)).toHaveCount(0)
})

// A healthy result is never held back, so it carries the whorl check (fall armyworm hides there) and
// the yellow stripes the model can't tell from healthy (the unseen virus came out healthy 14 of 89).
test('a healthy maize sample is named at once, and asks to look in the whorl', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/camera?crop=maize')
  await page.getByRole('button', { name: 'নমুনা ছবি দিয়ে দেখুন / Try a sample leaf' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /সুস্থ পাতা/ }).click()
  await expect(page).toHaveURL(/[/]result$/, { timeout: 90_000 })
  await expect(page.getByText(/পাকানো কচি পাতা ফাঁক করে দেখুন/)).toBeVisible()
  await expect(page.getByText(/লম্বা হলুদ ডোরা/)).toBeVisible()
})

test('/maize is the maize guide', async ({ page }) => {
  await page.goto('/maize')
  await expect(page.getByRole('heading', { name: 'ভুট্টা চাষের পরামর্শ' })).toBeVisible()
  await expect(page.getByText(/সেক্স ফেরোমন ফাঁদ/).first()).toBeVisible()
})

// Mango's anthracnose sample: sure, but unnamed until the farmer sees the torn, brown-black patches.
test('a sure mango anthracnose sample is named only after its hallmark is confirmed', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/camera?crop=mango')
  await page.getByRole('button', { name: 'নমুনা ছবি দিয়ে দেখুন / Try a sample leaf' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /অ্যানথ্রাকনোজ/ }).click()
  await expect(page).toHaveURL(/[/]result[/]uncertain$/, { timeout: 90_000 })
  await expect(page.getByText('অ্যানথ্রাকনোজ')).toHaveCount(0)
  await page.getByRole('link', { name: /১টা প্রশ্নের উত্তর দিন/ }).click()
  await expect(page.getByRole('heading', { level: 2, name: /ছেঁড়া/ })).toBeVisible()
  await page.getByRole('button', { name: /হ্যাঁ, আছে/ }).click()
  await page.getByRole('link', { name: 'ফলাফল ও করণীয় দেখুন' }).click()
  await expect(page).toHaveURL(/[/]result$/)
  await expect(page.getByRole('heading', { level: 1, name: 'অ্যানথ্রাকনোজ' })).toBeVisible()
  await expect(page.getByText(/ছবি আর আপনার উত্তর মিলিয়ে/).first()).toBeVisible()
})

// Sooty mould was never trained; this sample comes out «চিনি না», and a healthy result asks about it.
test('the unseen sooty mould sample is unknown, and a healthy mango leaf asks about a black coating', async ({ page }) => {
  test.setTimeout(180_000)
  await page.goto('/camera?crop=mango')
  await page.getByRole('button', { name: 'নমুনা ছবি দিয়ে দেখুন / Try a sample leaf' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /শুটি মোল্ড/ }).click()
  await expect(page).toHaveURL(/[/]unknown$/, { timeout: 90_000 })
  await page.goto('/camera?crop=mango')
  await page.getByRole('button', { name: 'নমুনা ছবি দিয়ে দেখুন / Try a sample leaf' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /সুস্থ পাতা/ }).click()
  await expect(page).toHaveURL(/[/]result$/, { timeout: 90_000 })
  await expect(page.getByText(/কালো ঝুলের মতো আস্তরণ/).first()).toBeVisible()
})

test('/mango is the mango guide', async ({ page }) => {
  await page.goto('/mango')
  await expect(page.getByRole('heading', { name: 'আম চাষের পরামর্শ' })).toBeVisible()
  await expect(page.getByText(/ট্রাইকোডার্মা/).first()).toBeVisible()
})

// «এলাকার হিসাবে যোগ করব?» (src/lib/reports.ts): a sample leaf never reports, so the sample's result is
// made the farmer's own. The server's answers come from here, so nothing reaches the database.
test('a disease result can be added to the area reports with one tap, once signed in', async ({ page, context }) => {
  test.setTimeout(120_000)
  await context.addCookies([{ name: 'cg-union', value: 'bogura-shibganj.kichak', url: 'http://localhost:3100' }])
  await lateBlightSample(page)
  await confirmLateBlight(page)
  await expect(page.getByRole('heading', { name: 'এলাকার হিসাবে যোগ করব?' })).toHaveCount(0)

  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('crop-guardian')
        open.onsuccess = () => {
          const tx = open.result.transaction('diagnosis', 'readwrite')
          const store = tx.objectStore('diagnosis')
          const get = store.get('current')
          get.onsuccess = () => store.put({ ...get.result, sample: undefined }, 'current')
          tx.oncomplete = () => resolve()
          tx.onerror = () => reject(tx.error)
        }
      }),
  )
  const sent: unknown[] = []
  let signedIn = false
  await page.route('**/api/reports', (route) => {
    sent.push(route.request().postDataJSON())
    return signedIn ? route.fulfill({ status: 201, json: { counted: true } }) : route.fulfill({ status: 401, json: {} })
  })
  await page.reload()
  const add = page.getByRole('button', { name: 'হ্যাঁ, যোগ করুন' })
  await add.click()
  await expect(page.getByRole('link', { name: 'মোবাইল নম্বর দিয়ে ঢুকুন →' })).toBeVisible()
  signedIn = true
  await add.click()
  await expect(page.getByText('এলাকার হিসাবে যোগ হয়েছে। ধন্যবাদ!')).toBeVisible()
  // The union and the date, never the photo.
  expect(Object.keys(sent[1] as object).sort()).toEqual(['classId', 'crop', 'date', 'source', 'unionId'])
  // Confirmed by the farmer's answer, so it counts as from the answers.
  expect(sent[1]).toMatchObject({ unionId: 'bogura-shibganj.kichak', crop: 'potato', classId: 'late_blight', source: 'answer' })
  await page.reload()
  await expect(page.getByText('এলাকার হিসাবে যোগ হয়েছে। ধন্যবাদ!')).toBeVisible()
})

// The answer comes from here, not the models: the crash was in rendering a new turn, and the eval
// is what tests the answers.
test('/ask stays up after a question', async ({ page }) => {
  await page.route('**/api/ask', (route) =>
    route.fulfill({ json: { answer: 'পরীক্ষার উত্তর।', sources: [], escalate: false, note: null } }),
  )
  await page.goto('/ask')
  await page.getByLabel('আপনার প্রশ্ন').fill('আলুর পাতায় দাগ কেন?')
  await page.getByRole('button', { name: 'পাঠান' }).click()
  await expect(page.getByText('পরীক্ষার উত্তর।')).toBeVisible()
  // A second turn re-runs the scroll effect, which is when the old bug crashed the page.
  await page.getByLabel('আপনার প্রশ্ন').fill('আরেকটা প্রশ্ন?')
  await page.getByRole('button', { name: 'পাঠান' }).click()
  await expect(page.getByText('পরীক্ষার উত্তর।')).toHaveCount(2)
  await expect(page.getByText("This page couldn't load")).toHaveCount(0)
})

test('showcase mode opens /officer and /account without signing in, as the demo officer', async ({ page }) => {
  for (const path of ['/officer', '/account']) {
    await page.goto(path)
    expect(new URL(page.url()).pathname).toBe(path)
    await expect(page.getByText('ডেমো কর্মকর্তা')).toBeVisible()
  }
})

// On a danger day the card's camera button replaces the big one under it; on other days the card
// has none and the big one shows. Either way there is exactly one, whatever today's weather is.
test('Home has one «পাতার ছবি তুলুন» besides the nav, in season or out', async ({ page }) => {
  await page.addInitScript(INTRO_SEEN)
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'পাতার ছবি তুলুন' })).toHaveCount(1)
  const danger = (await page.getByRole('heading', { name: 'আজই পাতা দেখুন' }).count()) > 0
  // Planted today, the potato field isn't up yet: no decision card, so the big button shows.
  await page.evaluate(() =>
    localStorage.setItem('crop-guardian:fields', JSON.stringify([{ season: 'potato', planted: new Date().toISOString().slice(0, 10) }])),
  )
  await page.reload()
  await expect(page.getByRole('heading', { name: 'আজই পাতা দেখুন' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'পাতার ছবি তুলুন' })).toHaveCount(1)
  test.info().annotations.push({ type: 'weather', description: danger ? 'danger day: checked the card button' : 'not a danger day' })
})

test('the gear opens Settings, and «বড়» text grows the text and stays after a reload', async ({ page }) => {
  await page.addInitScript(INTRO_SEEN)
  await page.goto('/')
  await page.getByRole('link', { name: 'সেটিংস' }).click()
  await expect(page.getByRole('heading', { name: 'সেটিংস', level: 1 })).toBeVisible()
  const size = () => page.getByRole('radiogroup', { name: 'লেখার আকার' })
  await size().getByRole('radio', { name: 'বড়' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-text', 'large')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-text', 'large')
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('18px')
  // Only text grows: the page still fits the 360px screen.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  await size().getByRole('radio', { name: 'স্বাভাবিক' }).click()
  await expect(page.locator('html')).not.toHaveAttribute('data-text', 'large')
})

test('«সব মুছুন» in Settings clears the phone, and the intro shows again', async ({ page }) => {
  await page.goto('/settings')
  await page.evaluate(() => {
    localStorage.setItem('crop-guardian:intro-seen', '1')
    localStorage.setItem('crop-guardian:fields', JSON.stringify([{ season: 'potato', planted: '2026-11-01' }]))
    localStorage.setItem('cg-ask', '[]')
    localStorage.setItem('other-site', 'kept')
  })
  await page.getByRole('button', { name: 'সব মুছুন' }).click()
  await page.getByRole('button', { name: 'হ্যাঁ, মুছুন' }).click()
  await page.waitForURL((url) => url.pathname === '/')
  await expect(page.getByRole('button', { name: 'পরের' })).toBeVisible()
  const left = await page.evaluate(() => Object.keys(localStorage).sort())
  expect(left).toEqual(['other-site'])
})

// What Chrome does to a page when it translates it: each text becomes <font><font>…</font></font>. React
// then can't find its own text, and a button that swapped its icon beside it took the whole page down:
// «This page couldn't load» on every শুনুন.
const translatePage = () => {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, (n) =>
    n.nodeValue?.trim() && !n.parentElement?.closest('script, style') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
  )
  const texts: Text[] = []
  while (walker.nextNode()) texts.push(walker.currentNode as Text)
  for (const text of texts) {
    const font = document.createElement('font')
    font.append(document.createElement('font'))
    font.firstElementChild!.textContent = `EN ${text.data}`
    text.replaceWith(font)
  }
}
const BROKEN = /This page couldn.t load|পাতাটা খুলল না/

test('«শুনুন» doesn\'t break a page the browser has translated', async ({ page }) => {
  await page.addInitScript(INTRO_SEEN)
  for (const [path, label] of [
    ['/', 'পুরো স্ক্রিন পড়ে শোনান'],
    ['/map', 'ম্যাপের সারাংশ শোনান'],
    ['/guide', 'এক নজরে পড়ে শোনান'],
    ['/camera', 'নির্দেশনা পড়ে শোনান'],
  ]) {
    await page.goto(path)
    // Chrome is asked not to translate; an extension or another browser may do it anyway.
    await expect(page.locator('html')).toHaveAttribute('translate', 'no')
    await expect(page.locator('meta[name="google"]')).toHaveAttribute('content', 'notranslate')
    const listen = page.locator(`button[aria-label="${label}"]`)
    await expect(listen).toBeVisible()
    await page.evaluate(translatePage)
    await listen.click()
    // Whatever this machine's voices are: reading, or the sheet that says why it can't.
    await expect(page.locator('button[aria-label="পড়া থামান"], dialog[open]').first()).toBeVisible()
    await expect(page.getByText(BROKEN)).toHaveCount(0)
  }
})

test('a phone without a Bengali voice is told so on every tap, and Back closes the note', async ({ page }) => {
  await page.addInitScript(INTRO_SEEN)
  await page.addInitScript(() => {
    const voices = [{ lang: 'en-US', name: 'English', localService: true, default: true, voiceURI: 'en' }]
    speechSynthesis.getVoices = () => voices as SpeechSynthesisVoice[]
  })
  await page.goto('/')
  for (let tap = 0; tap < 2; tap++) {
    await page.getByRole('button', { name: 'পুরো স্ক্রিন পড়ে শোনান' }).click()
    const note = page.getByRole('dialog', { name: 'ফোনে বাংলা কণ্ঠ পাওয়া যায়নি' })
    await expect(note).toBeVisible()
    // Esc is what Android's Back button is to a dialog.
    await page.keyboard.press('Escape')
    await expect(note).toHaveCount(0)
  }
  expect(new URL(page.url()).pathname).toBe('/')
})

test('a page that breaks says so in Bengali, and a wrong link leads Home', async ({ page }) => {
  // Not a valid place for this app, so nothing else fails: the camera's own code is made to throw.
  await page.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', {
      get() {
        throw new Error('broken on purpose')
      },
    })
  })
  await page.goto('/camera')
  await expect(page.getByRole('heading', { name: 'পাতাটা খুলল না' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'আবার চেষ্টা করুন' })).toBeVisible()

  const res = await page.goto('/no-such-page')
  expect(res?.status()).toBe(404)
  await expect(page.getByRole('heading', { name: 'পাতাটা পাওয়া গেল না' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'হোমে যান' })).toBeVisible()
})

test('a result is still there after Back, and Home links to it', async ({ page }) => {
  test.setTimeout(120_000)
  await page.addInitScript(INTRO_SEEN)
  await lateBlightSample(page)
  await confirmLateBlight(page)
  await page.getByRole('link', { name: 'ফিরে যান' }).click()
  await expect(page).toHaveURL(/[/]camera$/)
  await expect(page.getByRole('heading', { name: 'পাতার ছবি' })).toBeVisible()
  await page.goto('/')
  await page.getByRole('link', { name: 'নমুনার ফলাফল: আলু, নাবি ধসা' }).click()
  await expect(page).toHaveURL(/[/]result$/)
  await expect(page.getByRole('heading', { level: 1, name: 'নাবি ধসা' })).toBeVisible()
})

// Today was picked by itself and saved with one tap, so a crop planted weeks ago got no risk news.
test('the planting date is the farmer\'s to pick, never today by default', async ({ page }) => {
  await page.goto('/planting')
  const save = page.getByRole('button', { name: 'তারিখ রাখুন' })
  await expect(save).toBeDisabled()
  await page.getByRole('button', { name: /১ মাস আগে/ }).click()
  await expect(save).toBeEnabled()
  await save.click()
  await page.waitForURL((url) => url.pathname === '/')
  const planted = await page.evaluate(() => JSON.parse(localStorage.getItem('crop-guardian:fields') ?? '[]')[0].planted)
  expect(planted < new Date().toISOString().slice(0, 10)).toBe(true)
})
