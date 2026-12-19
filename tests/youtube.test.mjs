import test from 'node:test'

import assert from 'node:assert/strict'
const id = 'a'.repeat(32)
process.env.YOUTUBE_API_KEY = 'invalid-local-fixture'
process.env.EXTENSION_ID = id
const channel = 'UC1234567890123456789012'
async function withServer(mode, fn) {
  const { server } = await import('../api/youtube.mjs?case=' + mode)
  const original = global.fetch
  const methods = []
  global.fetch = async (u) => {
    assert.equal(u.hostname, 'youtube.googleapis.com')
    assert(!u.searchParams.has('key'))
    const method = u.pathname.split('/').at(-1)
    methods.push(method)
    if (mode === 'offline') throw Error('unreachable')
    if (mode === 'quota')
      return Response.json({ error: { errors: [{ reason: 'quotaExceeded' }] } }, { status: 403 })
    if (mode === 'key')
      return Response.json({ error: { errors: [{ reason: 'keyInvalid' }] } }, { status: 400 })
    const rows = {
      channels: [
        {
          id: channel,
          snippet: { title: 'Example channel' },
          statistics: { hiddenSubscriberCount: true, videoCount: '3' },
          contentDetails: { relatedPlaylists: { uploads: 'UU1234567890123456789012' } },
        },
      ],
      videos: [
        {
          id: '123456789ab',
          snippet: { title: 'Example video', channelId: channel },
          statistics: { viewCount: '20' },
          contentDetails: { duration: 'PT5M' },
        },
      ],
      playlistItems: [{ contentDetails: { videoId: '123456789ab' } }],
      search: [{ id: { channelId: channel }, snippet: { title: 'Example channel' } }],
    }
    return Response.json({ items: mode === 'deleted' ? [] : rows[method] })
  }

  // Dispatch into the real HTTP handler in memory. No external sockets or credentials.
  async function call(url, origin = 'chrome-extension://' + id) {
    const req = {
      method: 'GET',
      url: '/scan?' + new URLSearchParams({ url, limit: 10 }),
      headers: { host: '127.0.0.1:4179', origin, 'x-pitchlens-client': id },
    }
    return new Promise((resolve, reject) => {
      let status
      const res = {
        writeHead(code) {
          status = code
        },
        end(text) {
          resolve({ status, body: JSON.parse(text) })
        },
      }
      server.listeners('request')[0](req, res).catch(reject)
    })
  }
  try {
    await fn(call, methods)
  } finally {
    global.fetch = original
    server.close()
  }
}
test('loopback connector origin guard, input allowlist, video resolution, missing counts and cap', () =>
  withServer('scan', async (call, methods) => {
    assert.equal((await call('@sample', 'https://example.org')).status, 403)
    assert.equal((await call('https://example.org/x')).status, 400)
    const r = await call('https://youtu.be/123456789ab')
    assert.equal(r.status, 200)
    assert.equal(r.body.subscribers, null)
    assert.equal(r.body.clips[0].views, '20')
    assert.deepEqual(methods, ['videos', 'channels', 'playlistItems', 'videos'])
    assert.equal((await call('@sample')).status, 429)
  }))
test('creator search returns source channels', () =>
  withServer('search', async (call) => {
    assert.equal(
      (await call('https://www.youtube.com/results?search_query=interview')).body.results[0].id,
      channel,
    )
  }))
for (let [mode, expected] of [
  ['offline', 'unreachable'],
  ['key', 'rejected'],
  ['quota', 'quota'],
  ['deleted', 'unavailable'],
])
  test('connector error feedback · ' + mode, () =>
    withServer(mode, async (call) => {
      const { body } = await call('@sample')
      assert.match(body.error, new RegExp(expected))
      assert(!JSON.stringify(body).includes(process.env.YOUTUBE_API_KEY))
    }),
  )
