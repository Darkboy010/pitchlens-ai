import { now, uid, same, blocked, pending, cleanExpired, validate, safe, blankLead } from './core.ts'
export const ext = !!globalThis.chrome?.runtime?.id
const channel = new BroadcastChannel('pitchlens-v1')
channel.unref?.()
function prune(state) {
  for (const p of state.profiles)
    if (p.digest)
      p.digest.items = p.digest.items.filter(({ lead: l }) =>
        l.provider === 'manual'
          ? p.leads.some((x) => x.id === l.id && x.updated === l.updated)
          : l.expiry > Date.now() && !blocked(l, p.leads) && !p.leads.some((x) => same(l, x)),
      )
}
let conn
function db() {
  if (!conn)
    conn = new Promise((resolve, reject) => {
      const a = indexedDB.open('pitchlens-private', 1)
      a.onupgradeneeded = () => a.result.createObjectStore('state')
      a.onsuccess = () => resolve(a.result)
      a.onerror = () => reject(Error('Allow browser storage or use a normal window.'))
    })
  return conn
}
export function listen(fn) {
  channel.onmessage = fn
  return () => {
    channel.onmessage = null
  }
}
async function extensionTransaction(change) {
  return navigator.locks.request('pitchlens-state', async () => {
    const { workspace } = await chrome.storage.local.get('workspace')
    const state = workspace || { profiles: [], active: '', notifications: false }
    state.profiles.forEach((p) => cleanExpired(p))
    if (change) {
      change(state)
      prune(state)
      await chrome.storage.local.set({ workspace: state })
      channel.postMessage('changed')
      channel.onmessage?.()
      if (typeof document !== 'undefined')
        chrome.runtime.sendMessage({ action: 'schedule' }).catch(() => {})
    }
    return state
  })
}
export async function transaction(change) {
  if (ext) return extensionTransaction(change)
  const d = await db()
  const result = await new Promise((resolve, reject) => {
    const tx = d.transaction('state', change ? 'readwrite' : 'readonly'),
      table = tx.objectStore('state'),
      r = table.get('local')
    let state
    tx.oncomplete = () => resolve(state)
    tx.onabort = () => reject(tx.error || Error('Unable to save local changes'))
    r.onsuccess = () => {
      state = r.result || { profiles: [], active: '', notifications: false }
      state.profiles.forEach((p) => cleanExpired(p))
      if (change)
        try {
          change(state)
          prune(state)
          table.put(state, 'local')
        } catch (e) {
          reject(e)
          tx.abort()
        }
    }
  })
  if (change) {
    channel.postMessage('changed')
    channel.onmessage?.()
    if (ext && typeof document !== 'undefined')
      chrome.runtime.sendMessage({ action: 'schedule' }).catch(() => {})
  }
  return result
}
export function update(id, fn) {
  return transaction((s) => {
    let p = s.profiles.find((a) => a.id === id)
    if (!p) throw Error('That profile has been deleted. Reload this page.')
    fn(p)
  })
}
export function saveLead(pid, l, revision) {
  validate(l)
  return update(pid, (p) => {
    const old = p.leads.find((a) => a.id === l.id)
    if ((revision && (!old || old.updated !== revision)) || (!revision && old))
      throw Error('Record changed in another view. Reopen it before saving.')
    if (p.leads.some((a) => a.id !== l.id && a.provider !== 'removed' && same(a, l)))
      throw Error('This lead is already in your pipeline.')
    if (l.provider === 'himalayas' && l.expiry <= Date.now()) throw Error('This listing has expired.')
    if (!pending(l, p)) l.due = ''
    if (blocked(l, p.leads) && l.stage !== 'Do not contact' && old?.stage !== 'Do not contact')
      throw Error('This prospect is on your do-not-contact list.')
    if (l.stage === 'Do not contact') {
      l.due = ''
      l.draft = ''
      l.subject = ''
    }
    l.updated = now()
    if (old) Object.assign(old, l)
    else p.leads.unshift(l)
  })
}
export function backup(p) {
  return JSON.stringify(
    {
      version: 1,
      profile: {
        ...p,
        dispatch:undefined,radar: undefined,
        digest: undefined,
        leads: p.leads.filter((l) => l.provider === 'manual'),
      },
    },
    null,
    2,
  )
}
export function restore(raw) {
  if (raw.length > 5000000) throw Error('File exceeds 5 MB.')
  const { version, profile: p } = JSON.parse(raw)
  if (
    version !== 1 ||
    !p ||
    !Array.isArray(p.leads) ||
    !Array.isArray(p.samples) ||
    p.leads.length > 3000
  )
    throw Error('Unsupported backup.')
  function strings(o, keys) {
    const v = {}
    for (let k of keys) {
      if (typeof o[k] !== 'string' || o[k].length > 30000) throw Error('Invalid backup field: ' + k)
      v[k] = o[k]
    }
    return v
  }
  const base = strings(p, [
    'name',
    'role',
    'service',
    'skills',
    'market',
    'niche',
    'rate',
    'tone',
    'availability',
  ])
  const samples = p.samples.map((s) => {
    let item = strings(s, ['id', 'title', 'url', 'tags'])
    if (!safe(item.url)) throw Error('Unsafe portfolio link')
    return item
  })
  const leads = p.leads.map((l) => {
    const obj = {
      ...blankLead,
      ...strings(
        l,
        Object.keys(blankLead).filter((k) => typeof blankLead[k] === 'string'),
      ),
      id: uid(),
      provider: 'manual',
      externalId: '',
      ratings: l.ratings.map((r) => (['0', '1', '2'].includes(r) ? r : '')).slice(0, 6),
      history: l.history.map((e) => strings(e, ['at', 'what'])),
    }
    validate(obj)
    return obj
  })
  return {
    ...base,
    name: base.name + ' (restored)',
    id: uid(),
    samples,
    leads,
    maxFollow: Number.isInteger(p.maxFollow) && p.maxFollow >= 0 && p.maxFollow <= 20 ? p.maxFollow : 2,
  }
}
