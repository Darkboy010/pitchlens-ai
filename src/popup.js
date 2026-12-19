import { resolveYT, ytLink } from './core.ts'
import { transaction } from './store.js'
import { publicInbox } from './world.js'
const root = document.querySelector('#root')
root.innerHTML =
  '<div class="row brand"><img width="35" src="48.png">PitchLens <b>AI</b></div><p id="hint">Checking the current tab…</p><button class="btn blue" id="scan">Analyse YouTube link</button><button class="btn" id="go">Open workspace ↗</button>'
const go = (route) => chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html' + route) })
document.getElementById('go').onclick = () => go('')
async function boot() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  let url = tab?.url || '',
    x = resolveYT(url),
    b = document.querySelector('#scan')
  const st = await transaction()
  const hint = document.querySelector('#hint')
  if (!st.active) {
    b.hidden = true
    hint.textContent = 'Set up your first profile in the workspace.'
    return
  }
  hint.textContent = x
    ? 'YouTube • ' + x.value
    : 'Open a YouTube channel, video or Short to review it in the side panel.'
  b.disabled = !x
  if (!x) {
    if (
      !/^https:\/\//.test(url) ||
      /(^|\.)(youtube\.com|instagram\.com|facebook\.com|linkedin\.com|google\.com|x\.com|tiktok\.com|reddit\.com|github\.com)$/.test(
        new URL(url).hostname,
      )
    )
      return
    hint.textContent =
      'On an authorised public business page, look for visible role inbox links. Review before saving.'
    b.textContent = 'Find business contacts'
    b.disabled = false
    b.onclick = async () => {
      try {
        const [{ result }] = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: () => ({
            url: location.origin + location.pathname,
            name: location.hostname.replace(/^www\./, ''),
            emails: Array.from(document.querySelectorAll('a[href^="mailto:"]'))
              .filter((a) => a.getClientRects().length && getComputedStyle(a).visibility === 'visible')
              .map((a) => a.href.slice(7).split('?')[0])
              .filter((s) =>
                /^(hello|contact|hi|partnerships?|partners|business|inquiries|enquiries|collabs?|media|press|careers|jobs|talent|work|hiring|team|studio|info|production|management|booking|bookings|sponsors?|advertising|sales|collaborations?)@/i.test(
                  s,
                ),
              )
              .slice(0, 8),
          }),
        })
        await chrome.storage.session.set({
          capture: { ...result, emails: result.emails.filter(publicInbox), at: Date.now() },
        })
        go('#world?capture')
      } catch {
        hint.textContent = 'Access unavailable. Paste the public contact text into Worldwide instead.'
      }
    }
    return
  }
  b.textContent = x.kind === 'query' ? 'Open creator search' : 'Analyse YouTube link'
  await chrome.storage.session.set({ selected: { tab: tab.id, url: ytLink(url), stamp: Date.now() } })
  b.onclick = async () => {
    try {
      await chrome.sidePanel.open({ tabId: tab.id })
      window.close()
    } catch {
      go('#analyse?url=' + encodeURIComponent(ytLink(url)))
    }
  }
}
boot().catch(() => (document.querySelector('#hint').textContent = 'Open the workspace to continue.'))
