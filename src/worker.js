import { transaction } from './store.js'
import { pending, expired } from './core.ts'
import { runRadar, nextTime } from './radar.js'
async function daily() {
  const s = await transaction()
  let next = Infinity
  for (const p of s.profiles) {
    if (p.digest?.items.some((x) => x.lead.expiry && x.lead.expiry <= Date.now()))
      await transaction(() => {})
    if (!p.radar?.enabled) continue
    let t = nextTime(p.radar, p.digest?.at)
    if (t <= Date.now()) {
      await chrome.alarms.create('brief', { delayInMinutes: 5 })
      await runRadar(p.id, true)
      t = nextTime(p.radar, new Date().toISOString())
    }
    next = Math.min(next, t)
  }
  if (Number.isFinite(next)) await chrome.alarms.create('brief', { when: next })
  else await chrome.alarms.clear('brief')
}
let queue = Promise.resolve()
async function check() {
  await daily()
  let state = await transaction()
  if (
    state.profiles.some((p) => p.leads.some((l) => l.provider === 'removed' && expired(l) && !l.purged))
  ) {
    state = await transaction((s) => {
      for (let p of s.profiles) for (let l of p.leads) if (l.provider === 'removed') l.purged = true
    })
  }
  const times = state.profiles.flatMap((p) =>
      (p.digest?.items || []).map((x) => x.lead.expiry).filter((x) => x > Date.now()),
    ),
    due = []
  for (const p of state.profiles)
    for (const l of p.leads) {
      if (l.expiry > Date.now()) times.push(l.expiry)
      if (!pending(l, p)) continue
      if (Date.parse(l.due) > Date.now()) times.push(Date.parse(l.due))
      else due.push(l.id + '@' + l.due)
    }
  const { notified = [] } = await chrome.storage.local.get('notified')
  await chrome.action.setBadgeBackgroundColor({ color: '#2563eb' })
  await chrome.action.setBadgeText({ text: due.length ? String(due.length) : '' })
  if (
    state.notifications &&
    due.some((k) => !notified.includes(k)) &&
    (await chrome.permissions.contains({ permissions: ['notifications'] }))
  ) {
    await chrome.notifications.create('pitchlens-due', {
      type: 'basic',
      iconUrl: '128.png',
      title: 'PitchLens • Follow-ups',
      message: due.length + ' reminder(s) due. Open your workspace to review.',
    })
    await chrome.storage.local.set({ notified: due })
  }
  if (times.length) await chrome.alarms.create('next', { when: Math.min(...times) })
  else await chrome.alarms.clear('next')
}
function schedule() {
  queue = queue.then(check).catch(() => chrome.alarms.create('next', { delayInMinutes: 5 }))
}
chrome.runtime.onInstalled.addListener(schedule)
chrome.runtime.onStartup.addListener(schedule)
chrome.alarms.onAlarm.addListener(schedule)
chrome.runtime.onMessage.addListener((m) => {
  if (m.action === 'schedule') schedule()
})
chrome.notifications?.onClicked.addListener(() =>
  chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html#follow') }),
)
schedule()
