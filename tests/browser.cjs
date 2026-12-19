const { chromium } = require('playwright'),
  path = require('path'),
  fs = require('fs'),
  assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const output = path.resolve('qa')
fs.mkdirSync(output, { recursive: true })
const profile = fs.mkdtempSync(path.join(output, 'isolated-'))
let ctx,
  t,
  base,
  errors = []
async function start(extension) {
  ctx = await chromium.launchPersistentContext(profile, {
    headless: true,
    channel: process.env.TEST_BROWSER || 'chrome',
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--enable-unsafe-extension-debugging'],
    viewport: { width: 1360, height: 830 },
    timezoneId: 'Asia/Kolkata',
  })
  if (extension) {
    const cd = await ctx.browser().newBrowserCDPSession()
    const listed = await cd.send('Extensions.getExtensions')
    const id =
      listed.extensions.find((x) => x.name === 'PitchLens AI')?.id ||
      (await cd.send('Extensions.loadUnpacked', { path: path.resolve('dist') })).id
    base = 'chrome-extension://' + id + '/'
  }
  t = await ctx.newPage()
  t.setDefaultTimeout(4000)
  t.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  t.on('dialog', (d) => d.accept())
  await t.goto(
    extension ? base + 'dashboard.html' : pathToFileURL(path.resolve('release/PitchLens.html')).href,
  )
}
const btn = (name) => t.getByRole('button', { name, exact: true })
const click = (name) => btn(name).click()
const field = (name) => t.getByLabel(name, { exact: false }).first()
const fill = (name, v) => field(name).fill(v)
const nav = (name) => t.getByRole('link', { name, exact: true }).click()
const see = (s) => t.getByText(s, { exact: false }).filter({ visible: true }).first().waitFor()
async function shot(s) {
  await t.evaluate(() => document.fonts.ready)
  await t.waitForTimeout(160)
  assert(await t.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'overflow ' + s)
  await t.screenshot({ path: path.join(output, s + '.png'), fullPage: true })
}
async function onboarding(role, name) {
  await click(role)
  await fill('Your name', name)
  await fill('Your skills', 'Interviews, captions')
  await field('Applicant location').selectOption('IN')
  await click('Open workspace')
  await see('Find remote openings')
}
async function all() {
  await start(true)
  await see('What do you do')
  await shot('01-Welcome')
  await onboarding('Video editor', 'Studio Example')
  await shot('02-Discover')
  console.log('PASS MV3 installation and onboarding')
  await nav('Portfolio')
  await click('Add sample')
  await fill('Title', 'Interview reel')
  await fill('URL', 'https://example.org/reel')
  await fill('Skills and niche', 'Interviews, podcast')
  await click('Save sample')
  await see('Open sample')
  await nav('Creator research')
  await fill('Channel,', 'https://www.youtube.com/shorts/123456789ab')
  await click('Save prospect')
  await fill('Client or company', 'Example Media')
  await fill('Role or project', 'Podcast editor')
  await fill('Tags for matching', 'Podcast')
  await click('Fit')
  await fill('Specific observation', 'I can help adapt the interviews in your brief into clips.')
  for (let sel of await t.locator('dialog select').all()) await sel.selectOption('2')
  await see('Priority')
  await click('Pitch')
  await field('Work sample').selectOption({ index: 1 })
  await click('Create draft')
  assert.match(await field('Editable message').inputValue(), /example.org\/reel/)
  await fill('Editable message', 'Edited draft from fixture')
  await shot('03-Pitch')
  await click('Save lead')
  await t.locator('dialog').waitFor({ state: 'hidden' })
  await nav('Pipeline')
  await see('Example Media')
  await see('Outreach drafted')
  await click('Open Example Media')
  await click('Timeline')
  await click('I made contact')
  await fill('Next follow-up', '2033-09-21T12:15')
  await click('Save changes')
  await see('2033')
  await t.waitForFunction(async () => !!(await chrome.alarms.get('next')))
  console.log('PASS worker scheduled a Chrome alarm')
  console.log('PASS YouTube URL, work sample, evidence, editable draft, CRM and reminder')
  await click('Import')
  await fill(
    'Or paste CSV',
    'name,role,url,tags\nExample Creative,Podcast designer,https://example.org/client,Podcast\nExample Creative,Podcast designer,https://example.org/client,Podcast\nOther Studio,Video editor,https://example.org/post,Video',
  )
  await see('2 ready')
  await click('Import records')
  await see('Other Studio')
  await t.locator('.toast').waitFor({ state: 'hidden', timeout: 5000 })
  await shot('04-Pipeline')
  await nav('Morning shortlist')
  await field('Himalayas · IN').uncheck()
  await field('Run daily').check()
  await click('Save & run')
  await see('Other Studio')
  await t.waitForFunction(async () => !!(await chrome.alarms.get('brief')))
  await shot('09-Morning')
  await click('Review pitch')
  assert.match(await field('Editable message').inputValue(), /Other Studio/)
  await click('Cancel')
  await t.evaluate(async () => {
    let { workspace } = await chrome.storage.local.get('workspace')
    let p = workspace.profiles[0]
    p.radar.time = '00:00'
    p.digest.at = '2020-01-01T00:00:00Z'
    p.digest.items = []
    await chrome.storage.local.set({ workspace })
    await chrome.alarms.create('brief', { when: Date.now() + 200 })
  })
  await t.waitForFunction(
    async () =>
      (await chrome.storage.local.get('workspace')).workspace.profiles[0].digest.items.length > 0,
  )
  await click('Pause schedule')
  await t.waitForFunction(async () => !(await chrome.alarms.get('brief')))
  console.log('PASS shortlist, personalised draft, actual alarm catch-up and pause')
  await nav('Pipeline')
  await click('Board')
  await see('Change stage')
  await click('List')
  await click('Open Example Media')
  await click('Fit')
  await see('Shared words')
  await click('Pitch')
  assert.equal(await field('Editable message').inputValue(), 'Edited draft from fixture')
  await click('Cancel')
  let download = t.waitForEvent('download')
  await click('CSV')
  let csv = fs.readFileSync(await (await download).path(), 'utf8')
  assert.match(csv, /2033-09-21T06:45:00.000Z/)
  console.log('PASS CSV import, deduplication, board, similarity, CSV export and IST conversion')
  await nav('Settings')
  download = t.waitForEvent('download')
  await click('Back up profile')
  const backup = fs.readFileSync(await (await download).path())
  await click('New profile')
  await onboarding('Web developer', 'Example Web')
  await nav('Pipeline')
  await see('Your pipeline is ready')
  await nav('Settings')
  await t
    .locator('input[type=file]')
    .setInputFiles({ name: 'demo.json', mimeType: 'application/json', buffer: backup })
  await see('Studio Example (restored)')
  await nav('Pipeline')
  await see('Other Studio')
  await click('Open Other Studio')
  await field('Pipeline stage').selectOption('Do not contact')
  await click('Save changes')
  await see('Do not contact')
  await nav('Pitch studio')
  assert.equal(await t.getByText('Other Studio').count(), 0)
  console.log('PASS profile isolation, restore and do-not-contact suppression')
  await ctx.close()
  await start(true)
  await nav('Pipeline')
  await see('Example Media')
  const another = await ctx.newPage()
  await another.goto(base + 'dashboard.html#pipeline')
  await another.getByRole('button', { name: 'Open Example Media', exact: true }).click({ timeout: 3000 })
  await click('Open Example Media')
  await fill('Private notes', 'Updated in tab one')
  await click('Save changes')
  await t.locator('dialog').waitFor({ state: 'hidden' })
  await another.getByLabel('Private notes').fill('Stale edit')
  await another.getByRole('button', { name: 'Save changes' }).click()
  await another.getByText('Record changed in another view.', { exact: false }).waitFor({ timeout: 3000 })
  await another.close()
  console.log('PASS simultaneous edit conflict protection')
  await t.setViewportSize({ width: 375, height: 800 })
  await shot('05-Mobile')
  await t.goto(base + 'panel.html')
  await t.setViewportSize({ width: 330, height: 800 })
  await fill('Channel,', '@example')
  await shot('06-Panel')
  await click('Save prospect')
  await shot('07-Narrow-editor')
  await click('Pitch')
  await shot('08-Panel-pitch')
  await click('Cancel')
  await t.goto(base + 'popup.html')
  await see('Open workspace')
  await t.goto(base + 'dashboard.html#analyse')
  await fill('Channel,', 'https://www.youtube.com/results?search_query=podcast')
  await see('Open on YouTube')
  await t.setViewportSize({ width: 1360, height: 830 })
  console.log('PASS Chrome profile restart, popup page and 330px panel page')
  await ctx.close()
  await start(false)
  await onboarding('Graphic designer', 'Design Example')
  await t.route('https://himalayas.app/**', (route) =>
    route.fulfill({
      json: {
        totalCount: 1,
        limit: 20,
        jobs: [
          {
            title: 'Designer (QA fixture)',
            companyName: 'Test Example',
            guid: 'fixture',
            locationRestrictions: ['India'],
            applicationLink: 'https://himalayas.app/jobs',
            expiryDate: Date.now() / 1000 + 90000,
            pubDate: Date.now() / 1000 - 3600,
          },
        ],
      },
    }),
  )
  await click('Search jobs')
  await see('Designer (QA fixture)')
  await click('Review & save')
  await click('Save lead')
  await nav('Pipeline')
  await see('Test Example')
  await t.reload()
  await see('Test Example')
  await nav('Hot leads')
  await t.route('https://himalayas.app/**', (route) => route.fulfill({ status: 429, body: '' }))
  await click('Search jobs')
  await see('Shared feed limit')
  await click('Add manually')
  await fill('Client or company', 'Test <img src=x onerror=alert(1)>')
  await click('Save lead')
  await nav('Pipeline')
  await see('Test <img')
  assert.equal(await t.locator('.table img').count(), 0)
  console.log('PASS standalone, labelled API fixture, reload, 429, manual fallback and escaped markup')
  await nav('Worldwide')
  await click('Contact finder')
  await fill('Public business source URL', 'https://example.org/partnerships')
  await fill('Public business contact text', 'Contact hello@example.org')
  await click('hello@example.org')
  await fill('Client or company', 'Studio Test')
  await click('Save lead')
  await nav('Campaigns')
  await click('Select first 10')
  await click('Prepare drafts')
  assert.match(await field('Email body').inputValue(), /Studio Test/)
  assert(await btn('Open Gmail draft').isDisabled())
  await fill('Sender identity', 'Example test, 1 Demo Road')
  await fill('Where and when', 'QA - fictional only')
  await field('I verified consent').check()
  assert(await btn('Open Gmail draft').isEnabled())
  await shot('11-Campaigns')
  await nav('Worldwide')
  await shot('10-Worldwide')
  console.log(
    'PASS public inbox extraction, CRM handoff, campaign consent and personalised review without delivery',
  )
  assert.deepEqual(errors, [])
}
all()
  .catch(async (e) => {
    console.error(e.message)
    try {
      console.log((await t.locator('body').innerText()).slice(-1100))
      await shot('failure')
    } catch {}
    process.exitCode = 1
  })
  .finally(async () => {
    await ctx?.close()
  })
