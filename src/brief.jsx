import React, { useState } from 'react'
import { B, I, Out, Field, bind, fmt, Note, Avatar, Empty } from './ui.jsx'
import { defaults, visible, runRadar, nextTime } from './radar.js'
import { ext, update } from './store.js'
import { uid } from './core.ts'

export function Brief({ p, open, goto }) {
  const [c, set] = useState(p.radar || defaults(p)),
    [busy, W] = useState(false),
    [err, E] = useState('')
  const rows = visible(p),
    d = p.digest,
    active = p.radar?.enabled
  async function start(e) {
    e.preventDefault()
    E('')
    W(true)
    try {
      if (!c.query.trim() || !(c.feed || c.saved)) throw Error('Choose a source and enter a keyword.')
      let origins = [
        ...(c.feed ? ['https://himalayas.app/*'] : []),
        ...(c.model ? ['http://127.0.0.1/*'] : []),
      ]
      if (ext && origins.length && !(await chrome.permissions.request({ origins })))
        throw Error('Access declined. Disable the external source or local model and try again.')
      await update(p.id, (x) => {
        x.radar = { ...c, revision: uid(), enabled: ext && c.enabled }
      })
      await runRadar(p.id)
    } catch (e) {
      E(e.message)
    } finally {
      W(false)
    }
  }
  return (
    <>
      <div className="pageHeading">
        <div>
          <h1>Morning shortlist</h1>
          <p>Review your best matches and their first drafts.</p>
        </div>
        <span className={'chip ' + (active ? 'green' : 'grey')}>
          <I n="CalendarClock" />
          {active ? 'Daily · ' + p.radar.time : 'On demand'}
        </span>
      </div>
      <form onSubmit={start} className="card section">
        <div className="two">
          <Field label="Role or keywords" required maxLength={100} {...bind(c, set, 'query')} />
          <Field
            label="Exclude phrases"
            placeholder="Senior, unpaid, on-site"
            {...bind(c, set, 'exclude')}
          />
          <Field
            label="Shortlist size"
            options={['3', '5', '10']}
            v={c.limit}
            set={(v) => set({ ...c, limit: Number(v) })}
          />
          <Field
            label={'Run time · ' + Intl.DateTimeFormat().resolvedOptions().timeZone}
            type="time"
            required
            disabled={!ext}
            {...bind(c, set, 'time')}
          />
        </div>
        <div className="row wrap">
          {[
            ['feed', 'Himalayas · ' + (p.market || 'All locations')],
            ['saved', 'Uncontacted prospects'],
            ...(ext ? [['enabled', 'Run daily']] : []),
          ].map(([k, t]) => (
            <label className="check" key={k}>
              <input
                type="checkbox"
                checked={c[k]}
                onChange={(e) => set({ ...c, [k]: e.target.checked })}
              />
              {t}
            </label>
          ))}
        </div>
        <small>
          {ext
            ? 'Daily runs use this computer’s clock. If Chrome is closed, the extension checks for a missed run at startup.'
            : 'Manual runs only here. Install the Chrome extension for scheduled runs.'}{' '}
          Nothing is emailed.
        </small>
        {ext && (
          <details>
            <summary>Optional local AI · Ollama</summary>
            <div className="stack">
              <p>
                Use an installed local model to reorder matches and propose a specific opening offer.
                Role, skills, services and short briefs go to Ollama on this device. Keep cloud features
                off.
              </p>
              <Field
                label="Installed model name"
                placeholder="Leave blank for rules and templates"
                {...bind(c, set, 'model')}
              />
              <small>Allow this extension origin in Ollama and restart it · {location.origin}</small>
            </div>
          </details>
        )}
        <div className="row wrap">
          <B type="submit" kind="blue" disabled={busy} i="Sparkles">
            {busy ? 'Preparing…' : 'Save & run'}
          </B>
          {active && (
            <B
              disabled={busy}
              onClick={async () => {
                await update(p.id, (x) => {
                  x.radar.enabled = false
                  x.radar.revision = uid()
                })
                set({ ...c, enabled: false })
              }}
            >
              Pause schedule
            </B>
          )}
          {d && (
            <small>
              Last run {fmt(d.at, true)} · {d.checked} listings checked
            </small>
          )}
        </div>
        {active && (
          <small>Next check · {fmt(new Date(nextTime(p.radar, d?.at)).toISOString(), true)}</small>
        )}
        {err && <Note bad>{err}</Note>}
      </form>
      <div className="row between wrap source">
        <h3>
          {d
            ? rows.length === 1
              ? '1 match to review'
              : rows.length + ' matches to review'
            : 'Your daily brief'}
        </h3>
        <small>Ranked by role, skills, niche and recency</small>
      </div>
      {d?.warnings.map((w, i) => (
        <Note key={i} bad>
          {w}
        </Note>
      ))}
      {!rows.length ? (
        <section className="card">
          <Empty
            icon="Radio"
            title={d ? 'No unreviewed matches' : 'Ready for your first scan'}
            desc="Each run checks the first page of recent jobs and your selected pipeline prospects. Saved drafts, closed records and opt-outs are skipped."
          >
            <B onClick={() => goto('pipeline')}>Open pipeline</B>
          </Empty>
        </section>
      ) : (
        rows.map(({ lead: l, ai, reasons, historyScore }) => (
          <article key={l.id} className="listing card">
            <div className="row">
              <Avatar s={l.name} />
              <div className="grow">
                <h3>{l.role || l.service}</h3>
                {l.name}
              </div>
              <span className="chip">{ai ? 'AI assisted' : 'Local template'}</span>
            </div>
            <div className="row wrap">
              {!!historyScore && (
                <span className="chip grey">
                  Past outcomes {historyScore > 0 ? '+' : ''}
                  {historyScore}
                </span>
              )}
              <small>Matched</small>
              {reasons.map((x) => (
                <span className="chip grey" key={x}>
                  {x}
                </span>
              ))}
            </div>
            <p>{l.excerpt || l.evidence || l.tags}</p>
            <div className="row between wrap">
              {l.provider === 'manual' ? (
                <small>Pipeline · {l.contact || 'Contact unknown'}</small>
              ) : (
                <Out href={l.url}>Apply on Himalayas</Out>
              )}
              <div className="row">
                <B
                  onClick={() =>
                    update(p.id, (x) => {
                      x.digest.items = x.digest.items.filter((y) => y.lead.id !== l.id)
                    })
                  }
                >
                  Dismiss
                </B>
                <B
                  kind="subtle"
                  i="PenLine"
                  onClick={() => open({ ...l, stage: 'Outreach drafted' }, 'Pitch')}
                >
                  Review pitch
                </B>
              </div>
            </div>
          </article>
        ))
      )}
    </>
  )
}
