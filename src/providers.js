import { jobRecord } from './core.ts'
import { ext } from './store.js'
export async function permission(origin) {
  if (ext && !(await chrome.permissions.request({ origins: [origin] })))
    throw Error('Access declined. Try again to allow this source or add a link manually.')
}
let cache = new Map()
export async function listings(query, country, page, type, signal, granted=false) {
  const u = new URL('https://himalayas.app/jobs/api/search')
  u.searchParams.set('q', query)
  u.searchParams.set('sort', 'recent')
  u.searchParams.set('page', page)
  if (country) u.searchParams.set('country', country)
  if (type) u.searchParams.set('employment_type', type)
  let cached = cache.get(u.href)
  if (cached && cached.until > Date.now() && cached.items.every((x) => x.expiry > Date.now())) return cached
  if(!granted)await permission('https://himalayas.app/*')
  let res
  try {
    res = await fetch(u, {
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.any([signal, AbortSignal.timeout(14000)]),
    })
  } catch {
    throw Error(
      'Could not reach Himalayas. Check your connection or open the job board below. Local files may face browser restrictions.',
    )
  }
  if (res.status === 429)
    throw Error('Shared feed limit reached. Wait before retrying or open the job board.')
  if (!res.ok) throw Error('The feed returned ' + res.status + '. Check filters or try again later.')
  const j = await res.json()
  if (!Array.isArray(j.jobs)) throw Error('Unexpected job feed response. Use the original job board.')
  const items = j.jobs.map((x) => jobRecord(x)).filter(Boolean)
  let data = {
    items: [...new Map(items.map((x) => [x.externalId, x])).values()],
    until: Date.now() + 3600000,
    more: !!j.nextCursor || page * (j.limit || 20) < j.totalCount,
  }
  if (cache.size > 25) cache.clear()
  cache.set(u.href, data)
  return data
}
export async function youtube(url, limit, signal) {
  if (!ext) throw Error('Live statistics require the optional extension connector.')
  await permission('http://127.0.0.1/*')
  let res
  try {
    res = await fetch('http://127.0.0.1:4179/scan?' + new URLSearchParams({ url, limit }), {
      headers: { 'X-PitchLens-Client': chrome.runtime.id },
      signal: AbortSignal.any([signal, AbortSignal.timeout(40000)]),
      credentials: 'omit',
      redirect: 'error',
    })
  } catch {
    throw Error(
      'Local YouTube connector unavailable. Start it using the setup guide or review the link manually.',
    )
  }
  const result = await res.json()
  if (!res.ok) throw Error(result.error || 'Could not load channel.')
  return result
}
