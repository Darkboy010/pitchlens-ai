const assert = require('node:assert/strict')
const { chromium } = require('playwright'),
  path = require('path')
;(async () => {
  let ctx
  try {
    ctx = await chromium.launchPersistentContext('', {
      channel: 'chrome',
      headless: true,
      ignoreDefaultArgs: ['--disable-extensions'],
      args: ['--enable-unsafe-extension-debugging'],
      timeout: 14000,
    })
    const cd = await ctx.browser().newBrowserCDPSession()
    const { id } = await cd.send('Extensions.loadUnpacked', { path: path.resolve('dist') })
    const t = await ctx.newPage()
    t.setDefaultTimeout(3000)
    await t.goto('chrome-extension://' + id + '/dashboard.html')
    await t.getByText('Video editor', { exact: true }).click()
    await t.getByLabel('Your name').fill('Tester')
    await t.getByText('Open workspace').click()
    await t.getByText('Find remote openings', { exact: false }).waitFor()
    await t.route('https://www.youtube.com/**', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<title>Local QA fixture</title><p>Fictional test page</p>',
      }),
    )
    await t.goto('https://www.youtube.com/@example')
    const all = (await cd.send('Target.getTargets', { filter: [{ type: 'tab' }] })).targetInfos
    const tabId = all.find((x) => x.url === t.url())?.targetId
    await cd.send('Extensions.triggerAction', { id, targetId: tabId })
    await t.waitForTimeout(800)
    const popupId = (await cd.send('Target.getTargets')).targetInfos.find((x) =>
      x.url.endsWith('popup.html'),
    ).targetId
    async function run(targetId, expression) {
      const { sessionId } = await cd.send('Target.attachToTarget', { targetId, flatten: false })
      return new Promise(async (resolve, reject) => {
        const timer = setTimeout(() => reject(Error('Target detached')), 1500)
        const onMessage = ({ sessionId: s, message }) => {
          if (s === sessionId && JSON.parse(message).id === 1) {
            clearTimeout(timer)
            cd.off('Target.receivedMessageFromTarget', onMessage)
            resolve(JSON.parse(message).result.result.value)
          }
        }
        cd.on('Target.receivedMessageFromTarget', onMessage)
        await cd.send('Target.sendMessageToTarget', {
          sessionId,
          message: JSON.stringify({
            id: 1,
            method: 'Runtime.evaluate',
            params: { expression, userGesture: true, returnByValue: true },
          }),
        })
      })
    }
    assert.match(await run(popupId, 'document.body.innerText'), /@example/)
    await run(popupId, "document.querySelector('#scan').click()").catch(() => {})
    await t.waitForTimeout(550)
    const panelId = (await cd.send('Target.getTargets')).targetInfos.find((x) =>
      x.url.endsWith('panel.html'),
    )?.targetId
    assert(panelId)
    if (panelId) {
      assert.equal(
        await run(panelId, 'document.querySelector("input").value'),
        'https://www.youtube.com/@example',
      )
      await t.evaluate(() => history.pushState({}, '', '/shorts/123456789ab'))
      await t.waitForTimeout(800)
      assert.equal(
        await run(panelId, 'document.querySelector("input").value'),
        'https://www.youtube.com/watch?v=123456789ab',
      )
    }

    console.log('PASS Chrome toolbar, popup, side panel and in-page navigation on intercepted fixture')
  } catch (e) {
    console.error(e)
    process.exitCode = 1
  } finally {
    await ctx?.close()
  }
})()
