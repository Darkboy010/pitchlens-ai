import test from 'node:test'
import assert from 'node:assert/strict'
import * as pl from '../src/core.ts'
const job = {
  title: 'Editor',
  companyName: 'Test Fixture',
  guid: 'x',
  locationRestrictions: [],
  applicationLink: 'https://himalayas.app/jobs',
  expiryDate: (Date.now() + 60000) / 1000,
}
const lead = () =>
  pl.newLead({
    name: 'Fixture',
    url: 'https://www.youtube.com/@sample',
    role: 'Editor',
    service: 'Editing',
    evidence: 'I can outline a cut.',
  })
const p = { name: 'Demo', samples: [], role: 'Video editor', service: 'Editing', leads: [], maxFollow: 1 }
test('handles and canonical URLs', () => {
  assert.equal(pl.ytLink('https://youtube.com/@example/videos'), 'https://www.youtube.com/@example')
  assert.equal(pl.resolveYT('https://youtube.com/watch?v=123456789ab').value, '123456789ab')
  assert.equal(pl.resolveYT('https://m.youtube.com/shorts/123456789ab').kind, 'video')
  assert.equal(pl.resolveYT('https://youtu.be/123456789ab').kind, 'video')
  assert.equal(pl.resolveYT('https://www.youtube.com/results?search_query=food+blog').value, 'food blog')
  assert.equal(pl.resolveYT('UC1234567890123456789012').kind, 'id')
})
test('host spoofing and active content rejected', () => {
  for (const u of [
    'https://youtube.com.evil.invalid/@sample',
    'https://youtube.com@evil.invalid/@fake',
    'file:///tmp/index',
    'javascript:alert(1)',
    'data:text/html,<svg>',
    'https://www.youtube.com/%5C',
  ])
    assert.equal(pl.ytLink(u), '')
  assert(!pl.safe('https://name:password@example.org/'))
  assert(!pl.safe('java\nscript:alert(1)'))
})
test('deduplication normalises tracking and formats', () => {
  assert(pl.same(lead(), pl.newLead({ url: 'https://youtube.com/@sample?utm_source=x' })))
  assert(
    pl.same(
      pl.newLead({ url: 'https://youtu.be/123456789ab' }),
      pl.newLead({ url: 'https://www.youtube.com/shorts/123456789ab' }),
    ),
  )
})
test('jobs preserve unknowns, original link and expiry', () => {
  const r = pl.jobRecord(job)
  assert.equal(r.pay, '')
  assert.equal(r.lastSeen, '')
  assert.equal(r.location, 'Worldwide')
  assert.equal(pl.confidence(r), 'Active listing')
  assert.equal(pl.jobRecord({ ...job, applicationLink: 'https://example.org' }), null)
  assert.equal(pl.jobRecord({ ...job, expiryDate: 100 }), null)
  assert.equal(
    pl.jobRecord({ ...job, minSalary: 20, maxSalary: 30, currency: 'USD', salaryPeriod: 'hourly' }).pay,
    'USD 20–30 hourly',
  )
  assert.equal(pl.jobRecord({ ...job, expiryDate: null }), null)
  assert.equal(pl.confidence({ ...r, verified: '2020-01-01' }), 'Recheck listing')
  const clean = pl.cleanExpired({ leads: [r] }, Date.now() + 70000).leads[0]
  assert.equal(clean.url, '')
  assert.equal(clean.intent, 'Expired')
  assert(!pl.csv([r]).includes('Test Fixture'))
})
test('insufficient evidence, bounded uncertainty, deterministic scores', () => {
  const l = lead()
  assert.equal(pl.assessment(l).display, '—')
  l.ratings = ['2', '2', '2', '2', '', '']
  assert.equal(pl.assessment(l).display, '75–100')
  l.ratings = ['2', '2', '2', '2', '2', '0']
  assert.equal(pl.assessment(l).low, 90)
  assert.equal(pl.assessment(l).label, 'Priority')
  assert.equal(pl.confidence(l), 'Unknown')
  l.evidence = ''
  assert.equal(pl.assessment(l).label, 'Insufficient evidence')
})
test('matching excludes blocked and won prospects', () => {
  const l = lead(),
    a = { ...lead(), id: 'a', name: 'B', url: 'https://example.org' },
    b = { ...a, name: 'C', id: 'b', stage: 'Client won' }
  assert.equal(pl.related(l, { ...p, leads: [l, a, b] }).length, 1)
  assert.equal(pl.related(l, { ...p, leads: [l, { ...a, stage: 'Do not contact' }] }).length, 0)
  const x = pl.rankSamples(l, {
    samples: [
      { title: 'Cat', tags: 'animals' },
      { title: 'Interview', tags: 'editing' },
    ],
  })
  assert.equal(x[0].s.title, 'Interview')
})
test('contact provenance and active source', () => {
  assert.throws(() => pl.validate({ ...lead(), url: '', contact: 'test@example.org' }))
  assert.throws(() => pl.validate({ ...lead(), url: '', intent: 'Active listing' }))
  assert.throws(() => pl.validate({ ...lead(), url: 'javascript:alert(1)' }))
})
test('opt-out overrides drafting and all reminders', () => {
  const l = { ...lead(), due: pl.now(), contact: 'test@example.org' }
  assert(pl.pending(l, p))
  const pp = { ...p, leads: [{ ...l, stage: 'Do not contact' }] }
  assert(!pl.pending(l, pp))
  assert.throws(() => pl.compose(l, pp))
  assert(!pl.pending({ ...l, history: [{ what: 'Follow-up sent' }] }, p))
  assert(!pl.pending({ ...l, intent: 'Expired' }, p))
  assert(!pl.pending({ ...l, stage: 'Not interested' }, p))
})
test('draft uses profile, evidence and chosen sample without recording contact', () => {
  const l = lead(),
    before = JSON.stringify(l)
  const { draft } = pl.compose(
    { ...l, sample: 's' },
    { ...p, samples: [{ id: 's', url: 'https://example.org/sample', title: 'Project' }] },
  )
  for (const text of [p.name, l.evidence, 'https://example.org/sample', 'cut plan'])
    assert(draft.includes(text))
  assert.equal(before, JSON.stringify(l))
})
test('CSV quotes, multiline fields, unsafe cells, invalid records and duplicate rejection', () => {
  let a = { ...lead(), name: 'Jane, Inc.', notes: 'One\n"two"', tags: '=1+2' }
  const csv = pl.csv([a, a])
  assert(csv.includes("'=1+2"))
  let ret = pl.importCsv(csv, [])
  assert.equal(ret.skipped, 1)
  assert.equal(ret.added[0].notes, a.notes)
  assert.equal(pl.importCsv('name,url\nBad,javascript:alert(1)', []).invalid, 1)
  assert.throws(() => pl.importCsv('name\n"Oops', []))
  assert.throws(() => pl.importCsv('title\nx', []))
  const fixture = lead()
  assert.equal(pl.importCsv('name,stage\nFixture,Do not contact', [fixture]).suppress[0], fixture.id)
})
