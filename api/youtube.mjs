import { createServer } from 'node:http'
import { resolveYT } from '../src/core.ts'
const { YOUTUBE_API_KEY: key, EXTENSION_ID: id } = process.env
if (!key || !/^[a-p]{32}$/.test(id || ''))
  throw Error('Set YOUTUBE_API_KEY and EXTENSION_ID in .env first.')
const origin = 'chrome-extension://' + id
let next = 0,
  used = 0,
  day = ''
async function get(method, params) {
  const url = new URL('https://youtube.googleapis.com/youtube/v3/' + method)
  url.search = new URLSearchParams(params).toString()
  const response = await fetch(url, {
    headers: { 'X-Goog-Api-Key': key },
    signal: AbortSignal.timeout(9000),
    redirect: 'error',
  })
  const data = await response.json()
  if (!response.ok)
    throw Error(
      /quota|limit/i.test(data?.error?.errors?.[0]?.reason || '')
        ? 'YouTube quota reached. Try again after reset.'
        : 'YouTube rejected the request. Check API access and key restrictions.',
    )
  return data.items || []
}
export const server = createServer(async (req, res) => {
  const reply = (status, body) => {
    res.writeHead(status, {
      'content-type': 'application/json',
      'cache-control': 'no-store',
      'access-control-allow-origin': origin,
      'access-control-allow-methods': 'GET',
      'access-control-allow-headers': 'X-PitchLens-Client',
      'access-control-allow-private-network': 'true',
    })
    res.end(JSON.stringify(body))
  }
  if (
    (req.headers.origin && req.headers.origin !== origin) ||
    (!req.headers.origin && req.headers['x-pitchlens-client'] !== id) ||
    req.headers.host !== '127.0.0.1:4179'
  )
    return reply(403, { error: 'Check EXTENSION_ID in .env.' })
  if (req.method === 'OPTIONS') return reply(204, {})
  if (req.method !== 'GET' || req.headers['x-pitchlens-client'] !== id || req.url.length > 1500)
    return reply(400, { error: 'Bad request' })
  const url = new URL(req.url, 'http://127.0.0.1:4179'),
    v = url.searchParams.get('url') || '',
    x = resolveYT(v)
  let n = Number(url.searchParams.get('limit'))
  if (
    url.pathname !== '/scan' ||
    !x ||
    !['video', 'id', 'handle', 'query'].includes(x.kind) ||
    ![10, 20, 30].includes(n)
  )
    return reply(400, { error: 'Unsupported YouTube URL' })
  const today = new Date().toLocaleDateString('en-US', { timeZone: 'America/Los_Angeles' })
  if (today !== day) {
    day = today
    used = 0
  }
  if (next > Date.now() || used >= 80)
    return reply(429, { error: 'Local rate limit reached. Wait or check the daily cap of 80 requests.' })
  used++
  next = Date.now() + 1800
  try {
    if (x.kind === 'query') {
      let items = await get('search', { type: 'channel', q: x.value, maxResults: 10, part: 'snippet' })
      return reply(200, {
        results: items.map((i) => ({ name: i.snippet.title, id: i.id.channelId })),
        observed: new Date().toISOString(),
      })
    }
    let selector = x.kind === 'handle' ? { forHandle: x.value } : { id: x.value }
    if (x.kind === 'video') {
      const [v] = await get('videos', { part: 'snippet', id: x.value })
      if (!v) return reply(404, { error: 'Video is unavailable or private.' })
      selector.id = v.snippet.channelId
    }
    const [c] = await get('channels', { part: 'snippet,statistics,contentDetails', ...selector })
    if (!c) return reply(404, { error: 'Channel unavailable. Check its handle.' })
    const ids = (
      await get('playlistItems', {
        part: 'contentDetails',
        playlistId: c.contentDetails.relatedPlaylists.uploads,
        maxResults: n,
      })
    ).map((i) => i.contentDetails.videoId)
    const clips = ids.length
      ? await get('videos', { part: 'snippet,statistics,contentDetails', id: ids.join(',') })
      : []
    return reply(200, {
      observed: new Date().toISOString(),
      name: c.snippet.title,
      id: c.id,
      handle: c.snippet.customUrl,
      country: c.snippet.country,
      since: c.snippet.publishedAt,
      subscribers: c.statistics.hiddenSubscriberCount ? null : c.statistics.subscriberCount,
      uploads: c.statistics.videoCount,
      views: c.statistics.viewCount,
      clips: clips.map((v) => ({
        id: v.id,
        title: v.snippet.title,
        views: v.statistics.viewCount,
        duration: v.contentDetails.duration,
        published: v.snippet.publishedAt,
      })),
    })
  } catch (e) {
    reply(502, {
      error: e.message.startsWith('YouTube')
        ? e.message
        : 'YouTube unreachable. Check the network and try again.',
    })
  }
})
if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href)
  server.listen(4179, '127.0.0.1', () =>
    console.log('PitchLens developer connector running on 127.0.0.1:4179'),
  )
