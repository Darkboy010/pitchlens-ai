import React, { useState } from 'react'
import {
  stages,
  statuses,
  factors,
  related,
  rankSamples,
  compose,
  assessment,
  now,
  blocked,
  expired,
  followAllowed,
  confidence,
  validate,
} from './core.ts'
import { B, I, Out, Modal, Note, Field, bind, fmt, localTime } from './ui.jsx'
import { saveLead, update } from './store.js'

export function Editor({ p, initial, tab = 'Details', close, toast, open }) {
  const [copied, copy] = useState(false)
  const old = p.leads.find((q) => q.id === initial.id)
  const [l, set] = useState(initial),
    [page, go] = useState(tab),
    [problem, error] = useState(''),
    [busy, lock] = useState(false)
  let remote = l.provider === 'himalayas',
    cold = blocked(l, p.leads),
    over = expired(l),
    score = assessment(l),
    samples = rankSamples(l, p),
    rel = related(l, p)
  const prop = (k) => bind(l, set, k),
    dirty = JSON.stringify(initial) !== JSON.stringify(l)
  function exit(next) {
    if (!dirty || confirm('Discard unsaved changes?')) next()
  }
  function changeStage(stage) {
    set({ ...l, stage, due: stages.indexOf(stage) >= 8 ? '' : l.due })
  }
  function generate(short = false) {
    try {
      if (!l.name.trim()) throw Error('Add the client name in Details first.')
      if (l.kind === 'Follow-up' && !followAllowed(l, p))
        throw Error('Follow-up limit reached or lead closed.')
      if (l.draft && !confirm('Replace the current draft with a new template?')) return
      const data = compose(l, p, short)
      set({ ...l, ...data, stage: stages.indexOf(l.stage) < 3 ? 'Outreach drafted' : l.stage })
      error('')
    } catch (e) {
      error(e.message)
    }
  }
  async function commit() {
    if (busy) return
    lock(true)
    try {
      let payload = { ...l, name: l.name.trim(), url: l.url.trim(), contact: l.contact.trim() }
      if (l.contact !== old?.contact || l.source !== old?.source || l.url !== old?.url)
        payload.contactObserved = l.contact ? now() : ''
      validate(payload)
      if (
        payload.stage === 'Do not contact' &&
        old?.stage !== 'Do not contact' &&
        !confirm('Block outreach and clear this draft and reminder?')
      )
        return
      if (
        old?.stage === 'Do not contact' &&
        payload.stage !== 'Do not contact' &&
        !confirm('Only resume outreach with documented permission. Remove this block?')
      )
        return
      if (old?.stage !== payload.stage)
        payload.history = [...payload.history, { at: now(), what: 'Stage · ' + payload.stage }]
      await saveLead(p.id, payload, old ? initial.updated : null)
      close()
      toast(old ? 'Changes saved' : 'Added to pipeline')
    } catch (e) {
      error(e.message)
    } finally {
      lock(false)
    }
  }
  function log(follow) {
    const record = { at: now(), what: follow ? 'Follow-up sent' : 'Contact made' }
    set({ ...l, history: [...l.history, record], stage: 'Contacted', due: '' })
  }
  async function remove() {
    if (
      confirm(
        'Permanently delete this lead and its history? Any do-not-contact block on this entry will also be removed.',
      )
    ) {
      await update(p.id, (x) => {
        x.leads = x.leads.filter((a) => a.id !== l.id)
      })
      close()
      toast('Lead deleted')
    }
  }
  const sourceURL = l.source || l.url
  const disabled = cold || over
  const inactive = disabled || (l.kind === 'Follow-up' && !followAllowed(l, p))
  return (
    <Modal wide title={old ? 'Lead details' : 'New lead'} close={() => exit(close)}>
      <div className="tabs">
        {['Details', 'Fit', 'Pitch', 'Timeline'].map((t) => (
          <button
            className={page === t ? 'selected' : ''}
            key={t}
            onClick={() => {
              go(t)
              error('')
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="editor">
        {disabled && (
          <Note bad>
            {cold
              ? 'This prospect is marked do not contact. Drafting and reminders are paused.'
              : 'This listing has expired. Outreach and reminders are paused.'}
          </Note>
        )}
        {page === 'Details' && (
          <>
            {remote && l.excerpt && <p>{l.excerpt}</p>}
            {remote && (
              <Note>
                From <Out href={l.url}>Himalayas</Out> · {l.location} · {l.pay || 'Pay undisclosed'} ·
                Listed until {fmt(new Date(l.expiry).toISOString())} at latest. Source fields expire with
                this listing.
              </Note>
            )}
            <div className="two">
              <Field
                label="Client or company *"
                {...prop('name')}
                readOnly={remote}
                placeholder="Name"
                maxLength={150}
              />
              <Field
                label="Role or project"
                {...prop('role')}
                readOnly={remote}
                placeholder="What do they need?"
                maxLength={180}
              />
              <Field
                label="Source URL"
                {...prop('url')}
                readOnly={remote}
                placeholder="https://…"
                hint={<Out href={l.url}>Open original</Out>}
              />
              <Field label="Pipeline stage" options={stages} v={l.stage} set={changeStage} />
              <Field
                label="Hiring evidence"
                v={l.intent}
                disabled={remote}
                set={(v) => set({ ...l, intent: v, verified: v === 'Active listing' ? now() : '' })}
                options={statuses}
                hint={
                  l.intent === 'Active listing'
                    ? confidence(l) + ' · ' + fmt(l.verified, true)
                    : 'Only mark active after checking the original.'
                }
              />
              {remote ? (
                <Field label="Source updated" readOnly v={fmt(l.lastSeen, true)} />
              ) : (
                <Field label="Application deadline" type="date" {...prop('deadline')} />
              )}
              <Field
                label="Service to offer"
                {...prop('service')}
                placeholder={p.service}
                maxLength={160}
              />
              <Field
                label="Tags for matching"
                {...prop('tags')}
                placeholder="Gaming, short form, English"
                maxLength={300}
              />
              {!remote && (
                <>
                  <Field
                    label="Public business contact"
                    {...prop('contact')}
                    placeholder="Email, form or management"
                    maxLength={300}
                  />
                  <Field
                    label="Contact source URL"
                    {...prop('source')}
                    placeholder="Defaults to source above"
                    maxLength={1000}
                    hint={
                      l.contact && (
                        <>
                          <Out href={sourceURL}>Check source</Out> · User entered{' '}
                          {l.contactObserved ? fmt(l.contactObserved) : ''}
                        </>
                      )
                    }
                  />
                </>
              )}
              <Field
                label="Estimated deal value"
                type="number"
                min={0}
                {...prop('value')}
                placeholder="Your own estimate"
              />
              <Field label="Currency" {...prop('currency')} maxLength={6} />
            </div>
            {!remote && l.intent === 'Active listing' && (
              <B kind="subtle" i="Check" onClick={() => set({ ...l, verified: now() })}>
                I checked the listing today
              </B>
            )}
            <Field
              label="Private notes"
              {...prop('notes')}
              area
              rows={3}
              maxLength={8000}
              placeholder="Scope, next steps or questions…"
            />
            <div className="row between wrap">
              <small>Saved only after you click Save.</small>
              <B i="Target" onClick={() => go('Fit')}>
                Assess fit
              </B>
            </div>
          </>
        )}
        {page === 'Fit' && (
          <>
            <div className="score row">
              <strong>{score.display}</strong>
              <div>
                <h3>{score.label}</h3>
                <small>{score.coverage}% of factors assessed · Your judgement</small>
              </div>
            </div>
            <p>
              Use independent evidence such as a client brief. Leave unknowns blank. Never use YouTube API
              statistics for this rating.
            </p>
            <Field
              label="Specific observation for your pitch"
              {...prop('evidence')}
              area
              rows={3}
              maxLength={1500}
              placeholder="Write a complete sentence based on something you actually observed."
            />
            <div className="two">
              {factors.map(([name, w], i) => (
                <Field
                  key={name}
                  label={name + ' · ' + w + '%'}
                  v={l.ratings[i] || ''}
                  set={(v) => {
                    let a = Array.from({ length: 6 }, (_, j) => l.ratings[j] || '')
                    a[i] = v
                    set({ ...l, ratings: a })
                  }}
                  options={[
                    ['', 'Unknown'],
                    ['0', 'Weak · 0'],
                    ['1', 'Partial · ' + w / 2],
                    ['2', 'Strong · ' + w],
                  ]}
                />
              ))}
            </div>
            <small>
              Provide evidence and rate service need plus at least 70% of the total weight. Missing factors
              widen the possible range. Fit never proves hiring.
            </small>
            <h3>Similar saved prospects</h3>
            {rel.length ? (
              rel.slice(0, 4).map(({ lead, reasons }) => (
                <button key={lead.id} className="listlink" onClick={() => exit(() => open(lead))}>
                  {lead.name}
                  <small>Shared words · {reasons.join(', ')}</small>
                  <I n="ArrowRight" />
                </button>
              ))
            ) : (
              <small>Add matching services, roles or niche tags to other leads to compare them here.</small>
            )}
            <Out
              href={
                'https://www.youtube.com/results?search_query=' +
                encodeURIComponent(l.tags || l.role || p.niche || p.role)
              }
            >
              Search YouTube for these keywords
            </Out>
          </>
        )}
        {page === 'Pitch' && (
          <>
            {inactive && !disabled && <Note>Follow-up limit reached or this lead is closed.</Note>}
            <div className="row between wrap">
              <h3>{l.name || 'New prospect'}</h3>
              <span className="chip">Local template</span>
            </div>
            <div className="two">
              <Field
                label="Message"
                options={
                  remote
                    ? ['Application', 'Follow-up']
                    : ['Application', 'Cold email', 'Direct message', 'Follow-up']
                }
                {...prop('kind')}
              />
              <Field label="Tone" options={['Friendly', 'Professional', 'Agency']} {...prop('tone')} />
            </div>
            <Field
              label="Work sample"
              v={l.sample}
              set={(a) => set({ ...l, sample: a })}
              options={[
                ['', 'No sample'],
                ...samples.map(({ s, why }) => [
                  s.id,
                  s.title + (why.length ? ' · matches ' + why.join(', ') : ''),
                ]),
              ]}
              hint={
                samples.length
                  ? 'Ranked by shared words. Pick the example you want.'
                  : 'Add work in Portfolio to match samples here.'
              }
            />
            <Field
              label="Personal line from Fit"
              area
              rows={2}
              {...prop('evidence')}
              placeholder="An honest observation, written as a complete sentence."
            />
            <div className="row wrap">
              <B i="WandSparkles" kind="subtle" disabled={inactive} onClick={() => generate()}>
                {l.draft ? 'Regenerate' : 'Create draft'}
              </B>
              <B disabled={inactive} onClick={() => generate(true)}>
                Short template
              </B>
            </div>
            <Field label="Subject" {...prop('subject')} disabled={disabled} />
            <Field
              label="Editable message"
              area
              rows={8}
              {...prop('draft')}
              disabled={disabled}
              maxLength={20000}
            />
            <div className="row between wrap">
              <small>Review before use. Copying never records a send.</small>
              <B
                i="Copy"
                disabled={inactive || !l.draft}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(l.draft)
                    error('')
                    copy(true)
                    setTimeout(() => copy(false), 1800)
                  } catch {
                    error('Select the message and copy it manually.')
                  }
                }}
              >
                {copied ? 'Copied' : 'Copy message'}
              </B>
            </div>
            {remote ? (
              !disabled && <Out href={l.url}>Apply on Himalayas</Out>
            ) : (
              <small>
                Check permission, sender identity, address and opt-out requirements for the recipient’s
                location before sending.
              </small>
            )}
          </>
        )}
        {page === 'Timeline' && (
          <>
            <h3>Contact history</h3>
            <p>
              Record a message only after you have sent it yourself. Logging a contact clears the previous
              reminder.
            </p>
            <div className="row wrap">
              <B
                i="CheckCheck"
                disabled={disabled || l.history.length > (old?.history.length || 0)}
                onClick={() => log(false)}
              >
                I made contact
              </B>
              <B
                i="Mail"
                disabled={disabled || !followAllowed(l, p) || l.history.length > (old?.history.length || 0)}
                onClick={() => log(true)}
              >
                I sent a follow-up
              </B>
            </div>
            <Field
              label="Next follow-up"
              type="datetime-local"
              disabled={disabled || !followAllowed(l, p)}
              v={localTime(l.due)}
              set={(v) =>
                set({
                  ...l,
                  due: v ? new Date(v).toISOString() : '',
                  zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                })
              }
              hint={
                Intl.DateTimeFormat().resolvedOptions().timeZone +
                ' · ' +
                l.history.filter((x) => x.what === 'Follow-up sent').length +
                ' of ' +
                p.maxFollow +
                ' follow-ups recorded'
              }
            />
            {l.due && (
              <B kind="ghost" i="X" onClick={() => set({ ...l, due: '' })}>
                Clear reminder
              </B>
            )}
            {!followAllowed(l, p) && (
              <small>Closed leads and leads at the follow-up limit cannot receive reminders.</small>
            )}
            {[...l.history].reverse().map((h, i) => (
              <div key={i} className="row between event">
                <span>{h.what}</span>
                <small>{fmt(h.at, true)}</small>
              </div>
            ))}
            {!l.history.length && <small>No contact recorded.</small>}
          </>
        )}
      </div>
      <div className="editorFoot">
        {problem && <Note bad>{problem}</Note>}
        <div className="row between">
          {old ? (
            <B i="Trash2" aria-label="Delete lead" kind="ghost icon red" onClick={remove} />
          ) : (
            <span />
          )}
          <div className="row">
            <B kind="ghost" onClick={() => exit(close)}>
              Cancel
            </B>
            <B disabled={busy} kind="blue" i="Check" onClick={commit}>
              {old ? 'Save changes' : 'Save lead'}
            </B>
          </div>
        </div>
      </div>
    </Modal>
  )
}
