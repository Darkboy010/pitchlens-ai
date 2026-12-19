import test from 'node:test'
import assert from 'node:assert/strict'
import { newLead } from '../src/core.ts'
const leads = ['Alpha', 'Beta', 'Gamma'].map((name) =>
  newLead({
    name,
    contact: name + '@example.org',
    url: 'https://example.org/' + name,
    service: 'Design',
  }),
)
const p = { id: 'test', name: 'Sample', role: 'Designer', skills: 'Design', samples: [], leads }
globalThis.chrome = {
  runtime: { id: 'test' },
  identity: { getAuthToken: async () => ({ token: 'stub' }) },
  storage: { local: { get: async () => ({ workspace: { profiles: [p] } }), set: async () => {} } },
}
Object.defineProperty(navigator, 'locks', { value: { request: (_, fn) => fn() } })
const { prepare, sendBatch } = await import('../src/mail.js')
test('isolated batch, ambiguous response hold and retry prevention', async () => {
  const rows = prepare(
    p,
    leads.map((l) => l.id),
  ).map((r) => ({ ...r, proof: 'Test permission', approved: true }))
  const sent = []
  globalThis.fetch = async (_, opts) => {
    sent.push(Buffer.from(JSON.parse(opts.body).raw, 'base64url').toString())
    return { ok: sent.length < 3, json: async () => ({ id: 'test' }) }
  }
  const send = (rs) => sendBatch(p.id, rs, 'Sample office address', { current: false }, () => {})
  await assert.rejects(send(rows), /Gmail did not confirm/)
  assert.equal(sent.length, 3)
  rows.forEach((r, i) => {
    assert.ok(sent[i].startsWith('To: ' + r.to))
    assert.equal((sent[i].match(/^To:/gm) || []).length, 1)
  })
  assert.equal(leads[0].stage, 'Contacted')
  assert.equal(p.dispatch[rows[2].id].state, 'Check Sent before retry')
  await assert.rejects(send(rows.slice(2)), /processed/)
  assert.equal(sent.length, 3)
})
