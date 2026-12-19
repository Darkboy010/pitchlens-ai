import { blocked, expired, compose, rankSamples, safe, now } from './core.ts'
import { emailOK } from './world.js'
import { transaction, update } from './store.js'
export function allowed(l, p) {
  return (
    l.provider === 'manual' &&
    emailOK(l.contact) &&
    safe(l.source || l.url) &&
    !blocked(l, p.leads) &&
    !expired(l) &&
    ['New', 'Analysed', 'Shortlisted', 'Outreach drafted'].includes(l.stage) &&
    !p.dispatch?.[l.id] &&
    !l.history.some((h) => ['Contact made', 'Follow-up sent'].includes(h.what))
  )
}
export function prepare(p, ids) {
  const seen = new Set(),
    rows = []
  for (const l of p.leads) {
    const key = l.contact.toLowerCase()
    if (!ids.includes(l.id) || !allowed(l, p) || seen.has(key)) continue
    seen.add(key)
    const top = rankSamples(l, p)[0]
    const v = compose(
      { ...l, kind: 'Cold email', tone: p.tone, sample: l.sample || (top?.why.length ? top.s.id : '') },
      p,
    )
    rows.push({
      id: l.id,
      to: l.contact,
      name: l.name,
      rev: l.updated,
      subject: l.subject || v.subject,
      body: l.draft || v.draft,
      proof: '',
      approved: false,
    })
  }
  return rows
}
const b64 = (s) => btoa(Array.from(new TextEncoder().encode(s), (x) => String.fromCharCode(x)).join(''))
export function message(r, address) {
  if (
    !r.approved ||
    r.proof.trim().length < 6 ||
    !address.trim() ||
    !emailOK(r.to) ||
    !r.body.trim() ||
    !r.subject.trim() ||
    /[\r\n]/.test(r.subject)
  )
    throw Error('Review recipient, consent, subject, body and sender address.')
  const body =
    r.body.trim() + '\n\nCommercial offer · ' + address.trim() + '\nTo opt out, reply unsubscribe.'
  const subject = Array.from(r.subject)
    .reduce(
      (a, x) => {
        if (b64(a.at(-1) + x).length > 56) a.push('')
        a[a.length - 1] += x
        return a
      },
      [''],
    )
    .map((x) => '=?UTF-8?B?' + b64(x) + '?=')
    .join('\r\n ')
  const mime = [
    'To: ' + r.to,
    'Subject: ' + subject,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64(body)
      .match(/.{1,76}/g)
      .join('\r\n'),
  ].join('\r\n')
  return { body, raw: b64(mime).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '') }
}
export function checkRow(p, r) {
  const l = p?.leads.find((x) => x.id === r.id)
  if (!l || !allowed(l, p) || l.updated !== r.rev || l.contact !== r.to)
    throw Error('Recipient changed, blocked or already processed. Refresh the campaign.')
  return l
}
export async function sendBatch(id, rows, address, stop, progress) {
  if (
    !rows.length ||
    rows.length > 10 ||
    new Set(rows.map((x) => x.to.toLowerCase())).size !== rows.length
  )
    throw Error('Select 1–10 unique recipients.')
  const raw = rows.map((r) => message(r, address).raw)
  const { token } = await chrome.identity.getAuthToken({ interactive: true })
  if (!token) throw Error('Sign-in required.')
  for (const [i, r] of rows.entries()) {
    if (stop.current) break
    await navigator.locks.request('send-' + id, async () => {
      if (stop.current) return
      await update(id, (p) => {
        checkRow(p, r)
        p.dispatch ??= {}
        p.dispatch[r.id] = { at: now(), proof: r.proof, state: 'Check Sent before retry' }
      })
      const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ raw: raw[i] }),
        redirect: 'error',
        signal: AbortSignal.timeout(20000),
      })
      if (!res.ok || !(await res.json()).id)
        throw Error('Gmail did not confirm delivery. Check Sent before clearing the hold.')
      await update(id, (p) => {
        const l = p.leads.find((x) => x.id === r.id)
        p.dispatch[r.id].state = 'Accepted by Gmail'
        if (l) {
          if (!blocked(l, p.leads) && l.updated === r.rev) l.stage = 'Contacted'
          l.updated = now()
          l.history.push({ at: l.updated, what: 'Contact made' })
        }
      })
      progress(i + 1)
    })
  }
}
export async function verifyManual(id, r) {
  const state = await transaction()
  checkRow(
    state.profiles.find((p) => p.id === id),
    r,
  )
}
