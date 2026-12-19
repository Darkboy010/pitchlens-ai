import React, { useRef, useState } from 'react'
import { Field, B, Note, Empty, Out } from './ui.jsx'
import { ext, update } from './store.js'
import { allowed, prepare, message, sendBatch, verifyManual } from './mail.js'
export function Campaign({ p, goto }) {
  const [ids, S] = useState([]),
    [rows, R] = useState([]),
    [address, A] = useState(''),
    [status, T] = useState(''),
    [busy, W] = useState(false),
    stop = useRef(false)
  const live = ext && !!chrome.runtime.getManifest().oauth2
  const list = p.leads.filter((l) => allowed(l, p)),
    holds = p.leads.filter((l) => p.dispatch?.[l.id]?.state === 'Check Sent before retry')
  const ready =
    rows.length > 0 &&
    rows.every((r) => {
      try {
        return !!message(r, address)
      } catch {
        return false
      }
    })
  function edit(i, patch) {
    R(rows.map((x, j) => (j === i ? { ...x, approved: false, ...patch } : x)))
  }
  async function send() {
    if (
      !ready ||
      !confirm('Send ' + rows.length + ' separate emails now from your connected Gmail account?')
    )
      return
    W(true)
    stop.current = false
    T('Waiting for Gmail…')
    let n = 0
    try {
      await sendBatch(p.id, rows, address, stop, (i) => {
        n = i
        T(i + ' accepted by Gmail')
      })
      T(n + ' accepted by Gmail. ' + (stop.current ? 'Batch stopped.' : ''))
    } catch (e) {
      T(n + ' accepted. ' + e.message)
    } finally {
      W(false)
      S([])
      R([])
    }
  }
  async function manual(r) {
    try {
      await verifyManual(p.id, r)
      const { body } = message(r, address)
      const url =
        'https://mail.google.com/mail/?view=cm&fs=1&' +
        new URLSearchParams({ to: r.to, su: r.subject, body })
      if (url.length > 7000) throw Error('Shorten the draft before opening Gmail.')
      window.open(url, '_blank', 'noopener,noreferrer')
      T('Opened compose only. Record contact in Timeline after sending.')
    } catch (e) {
      T(e.message)
    }
  }
  return (
    <>
      <div className="pageHeading">
        <div>
          <h1>Campaigns</h1>
          <p>One personalised message per recipient. Review every draft before sending.</p>
        </div>
      </div>
      <Note>
        Only use opted-in business addresses. A public contact is not permission. Record opt-outs in
        Pipeline immediately.{' '}
        {live
          ? 'Gmail API enabled.'
          : 'Manual Gmail compose available. Batch sending requires the OAuth build described in START-HERE.'}
      </Note>
      {status && (
        <p role="status" className="source">
          {status}
        </p>
      )}
      {holds.map((l) => (
        <div className="row between card section" key={l.id}>
          {l.name} · Delivery uncertain. Check Sent and log confirmed contact in Timeline.
          <B
            onClick={() => {
              if (confirm('Only clear if you verified this was NOT sent. Continue?'))
                update(p.id, (x) => delete x.dispatch[l.id])
            }}
          >
            Clear unsent hold
          </B>
        </div>
      ))}
      {!rows.length ? (
        <div className="card section" style={{ marginTop: 20 }}>
          <h2>Choose recipients</h2>
          <small>
            Only uncontacted manual leads with a sourced email can enter review. Duplicate email
            addresses are combined. Maximum 10 per batch.
          </small>
          {!list.length ? (
            <Empty
              title="No eligible contacts"
              desc="Add an authorised business email and its source URL to an uncontacted lead."
            >
              <B onClick={() => goto('pipeline')}>Open pipeline</B>
            </Empty>
          ) : (
            <>
              <div className="row wrap">
                <B onClick={() => S(list.slice(0, 10).map((x) => x.id))}>Select first 10</B>
                <B onClick={() => S([])}>Clear</B>
              </div>
              {list.map((l) => (
                <label key={l.id} className="check">
                  <input
                    type="checkbox"
                    checked={ids.includes(l.id)}
                    disabled={ids.length >= 10 && !ids.includes(l.id)}
                    onChange={(e) =>
                      S(e.target.checked ? [...ids, l.id] : ids.filter((i) => i !== l.id))
                    }
                  />
                  {l.name} · {l.contact}
                </label>
              ))}
              <B
                kind="blue"
                i="PenLine"
                disabled={!ids.length}
                onClick={() => {
                  R(prepare(p, ids))
                  T('')
                }}
              >
                Prepare drafts
              </B>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="card section" style={{ marginTop: 20 }}>
            <Field
              label="Sender identity and valid postal address"
              maxLength={250}
              disabled={busy}
              v={address}
              set={(v) => {
                A(v)
                R(rows.map((x) => ({ ...x, approved: false })))
              }}
            />
            <small>
              Every message ends with “Commercial offer · {address}” and “To opt out, reply unsubscribe.”
            </small>
          </div>
          {rows.map((r, i) => (
            <article key={r.id} className="card section">
              <div className="row between wrap">
                <h3>
                  {r.name} · {r.to}
                </h3>
                <Out
                  href={
                    p.leads.find((l) => l.id === r.id)?.source || p.leads.find((l) => l.id === r.id)?.url
                  }
                >
                  Source
                </Out>
              </div>
              <Field
                disabled={busy}
                label="Subject"
                maxLength={170}
                v={r.subject}
                set={(subject) => edit(i, { subject })}
              />
              <Field
                disabled={busy}
                label="Email body"
                area
                rows={7}
                maxLength={5000}
                v={r.body}
                set={(body) => edit(i, { body })}
              />
              <Field
                disabled={busy}
                label="Where and when did they opt in?"
                v={r.proof}
                maxLength={180}
                set={(proof) => edit(i, { proof })}
              />
              <label className="check">
                <input
                  disabled={busy || r.proof.trim().length < 6 || !address.trim()}
                  type="checkbox"
                  checked={r.approved}
                  onChange={(e) => edit(i, { approved: e.target.checked })}
                />
                I verified consent, the recipient and this message.
              </label>
              <div className="row wrap">
                <B disabled={busy || !r.approved} onClick={() => manual(r)}>
                  Open Gmail draft
                </B>
                <B disabled={busy} onClick={() => R(rows.filter((x) => x.id !== r.id))}>
                  Remove
                </B>
              </div>
            </article>
          ))}
          <div className="toolbar row wrap">
            {busy ? (
              <B onClick={() => (stop.current = true)}>Stop after current message</B>
            ) : (
              <>
                <B onClick={() => R([])}>Back</B>
                <B kind="blue" disabled={!ready || !live} onClick={send}>
                  Send {rows.length} reviewed emails
                </B>
              </>
            )}
          </div>
        </>
      )}
    </>
  )
}
