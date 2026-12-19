import test from 'node:test'
import assert from 'node:assert/strict'
import { contacts, candidate } from '../src/world.js'
import { newLead } from '../src/core.ts'
import { checkRow, prepare, message } from '../src/mail.js'
const lead = newLead({
  name: 'Example',
  contact: 'hello@example.org',
  url: 'https://example.org',
  service: 'Editing',
})
const profile = {
  name: 'QA',
  role: 'Video editor',
  skills: 'Editing',
  samples: [],
  leads: [lead, { ...lead, id: 'other' }],
}
const row = prepare(profile, [lead.id, 'other'])[0]
test('source matching only surfaces role inboxes', () => {
  assert.deepEqual(contacts('ana@example.org Hi@Example.org hi@example.org careers@example.org'), [
    'hi@example.org',
    'careers@example.org',
  ])
  assert.equal(candidate(lead, profile), null)
})
test('per-recipient merge, duplication and opt-outs', () => {
  assert.equal(prepare(profile, [lead.id, 'other']).length, 1)
  assert.match(row.body, /Example/)
  assert.throws(() => checkRow({ ...profile, leads: [{ ...lead, stage: 'Do not contact' }] }, row))
  assert.throws(() => checkRow({ ...profile, leads: [{ ...lead, updated: 'changed' }] }, row))
})
test('approval, compliant footer and header isolation', () => {
  assert.throws(() => message(row, 'Test address'))
  const approved = { ...row, approved: true, proof: 'Fictional test only' }
  assert.throws(() =>
    message({ ...approved, subject: 'test\r\nBcc: other@example.org' }, 'Test address'),
  )
  const m = message(approved, 'Test address')
  assert.match(m.body, /reply unsubscribe/)
  const raw = Buffer.from(m.raw, 'base64url').toString()
  assert.match(raw, /^To: hello@example.org/)
  assert(!raw.includes('Bcc:'))
})
