import React, { useState, useEffect, useRef } from 'react'
import { I, B, Field, Out, Avatar, Empty, Note, fmt, Country, Brand } from './ui.jsx'
import { roles, newLead, same, blocked, expired, resolveYT, ytLink, matches } from './core.ts'
import { ext } from './store.js'
import { listings, youtube } from './providers.js'

export function Discover({ p, open, goto, toast }) {
  const [q, Q] = useState(p.role),
    [market, M] = useState(p.market),
    [type, T] = useState(''),
    [age, A] = useState(''),
    [paid, P] = useState(false),
    [err, E] = useState(''),
    [result, R] = useState(null),
    [busy, W] = useState(false),
    [hide, H] = useState([])
  const req = useRef()
  useEffect(() => () => req.current?.abort(), [])
  async function run(page = 1, val = q) {
    if (!val.trim() || busy) return
    E('')
    W(true)
    const c = new AbortController()
    req.current = c
    try {
      const d = await listings(val.trim(), market, page, type, c.signal)
      if (!c.signal.aborted) R({ ...d, page, query: val.trim() })
    } catch (e) {
      if (!c.signal.aborted) {
        E(e.message)
        R(null)
      }
    } finally {
      W(false)
    }
  }
  const items = result?.items.filter(
    (x) =>
      !expired(x) &&
      !blocked(x, p.leads) &&
      !p.leads.some((l) => l.stage === 'Client won' && l.name.toLowerCase() === x.name.toLowerCase()) &&
      !hide.includes(x.externalId) &&
      (!paid || x.pay) &&
      (!age || Date.now() - Date.parse(x.lastSeen) < Number(age) * 86400000),
  )
  const suggested = (roles.find((r) => r[0] === p.role)?.[4] || p.service).split('|')
  const reset = (f) => (v) => {
    f(v)
    R(null)
    E('')
  }
  return (
    <>
      <div className="pageHeading">
        <div>
          <h1>Hot leads</h1>
          <p>Find remote openings for your skills and location.</p>
        </div>
        <B i="Plus" kind="blue" onClick={() => open()}>
          Add lead
        </B>
      </div>
      <form
        className="card searchBox"
        onSubmit={(e) => {
          e.preventDefault()
          run()
        }}
      >
        <div className="searchGrid">
          <Field
            disabled={busy}
            label="Role or keyword"
            placeholder="Search roles"
            required
            maxLength={120}
            v={q}
            set={reset(Q)}
          />
          <Country disabled={busy} v={market} set={reset(M)} />
          <Field
            disabled={busy}
            label="Work type"
            options={[['', 'All types'], 'Contractor', 'Full Time', 'Part Time', 'Temporary', 'Intern']}
            v={type}
            set={reset(T)}
          />
          {busy ? (
            <B i="X" onClick={() => req.current?.abort()}>
              Cancel
            </B>
          ) : (
            <B kind="blue" i="Search" type="submit">
              Search jobs
            </B>
          )}
        </div>
        <div className="row wrap suggestions">
          <small>Try</small>
          {suggested.map((s) => (
            <button
              disabled={busy}
              key={s}
              type="button"
              onClick={() => {
                Q(s)
                run(1, s)
              }}
            >
              {s}
            </button>
          ))}
        </div>
      </form>
      <div className="row between wrap source">
        <span className="row">
          <i className="mount" />
          Jobs from <Out href="https://himalayas.app">Himalayas</Out>
        </span>
        <small>Searches send your filters only. Results may be cached.</small>
      </div>
      {busy ? (
        <div className="card">
          <Empty
            title="Searching openings…"
            desc="Checking role and location filters."
            icon="LoaderCircle"
          />
        </div>
      ) : err ? (
        <div className="card">
          <Empty title="Feed unavailable" desc={err} icon="Globe">
            <B i="RefreshCw" onClick={() => run()}>
              Retry
            </B>
            <Out kind="btn" href="https://himalayas.app/jobs">
              Open job board
            </Out>
            <B kind="blue" onClick={() => open()}>
              Add manually
            </B>
          </Empty>
        </div>
      ) : result ? (
        <>
          <div className="row between wrap resultsBar">
            <h3>
              {items.length} on page {result.page}
            </h3>
            <div className="row wrap">
              <select aria-label="Last updated" value={age} onChange={(e) => A(e.target.value)}>
                <option value="">Any update date</option>
                <option value="1">Last 24 hours</option>
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
              </select>
              <label className="check">
                <input type="checkbox" checked={paid} onChange={(e) => P(e.target.checked)} />
                Disclosed pay
              </label>
            </div>
          </div>
          {items.map((x) => {
            const old = p.leads.find((l) => same(l, x)),
              why = matches(p.skills + ' ' + p.service, x.tags + ' ' + x.role)
            return (
              <article className="card listing" key={x.externalId}>
                <div className="row start">
                  <Avatar s={x.name} />
                  <div className="grow">
                    <h3>{x.role}</h3>
                    <div className="muted">
                      {x.name} · Updated {fmt(x.lastSeen)}
                    </div>
                  </div>
                  <B
                    kind="ghost icon"
                    aria-label={'Dismiss ' + x.role}
                    i="X"
                    onClick={() => H([...hide, x.externalId])}
                  />
                </div>
                <div className="row wrap">
                  <span className="chip grey">
                    <I n="MapPin" s={14} />
                    {x.location}
                  </span>
                  {x.tags && <span className="chip grey">{x.tags.split(',')[0]}</span>}
                  <span className={'chip ' + (x.pay ? 'green' : 'grey')}>{x.pay || 'Pay undisclosed'}</span>
                </div>
                {x.excerpt && <p>{x.excerpt}</p>}
                {why.length > 0 && <small>Matches your profile · {why.join(', ')}</small>}
                <div className="row between wrap">
                  <small>
                    Checked {fmt(x.verified, true)} · Expires by {fmt(new Date(x.expiry).toISOString())}
                  </small>
                  <div className="row wrap">
                    <Out href={x.url}>View on Himalayas</Out>
                    <B
                      kind="subtle"
                      i={old ? 'BookmarkCheck' : 'Bookmark'}
                      onClick={() => open(old || { ...x, service: p.service, tone: p.tone })}
                    >
                      {old ? 'In pipeline' : 'Review & save'}
                    </B>
                  </div>
                </div>
              </article>
            )
          })}
          {!items.length && (
            <div className="card">
              <Empty
                title="No matches on this page"
                desc="Try a broader keyword or a different filter."
                icon="Search"
              />
            </div>
          )}
          <div className="row wrap between pagination">
            <B disabled={result.page <= 1} onClick={() => run(result.page - 1)}>
              Previous
            </B>
            {hide.length > 0 && (
              <B kind="ghost" onClick={() => H([])}>
                Undo dismissals
              </B>
            )}
            <B disabled={!result.more} onClick={() => run(result.page + 1)}>
              Next page
            </B>
          </div>
        </>
      ) : (
        <div className="launchGrid">
          <section className="card launch">
            <div className="row">
              <span className="bigIcon">
                <I n="BriefcaseBusiness" s={23} />
              </span>
              <span className="eyebrow">JOB SEARCH</span>
            </div>
            <h2>Start with a real opening</h2>
            <p>
              Search above to see who is hiring. Check the original post, shortlist a role and tailor your
              application.
            </p>
            <div className="row wrap">
              <B i="ArrowRight" kind="subtle" disabled={!q.trim()} onClick={() => run()}>
                Find openings
              </B>
              <Out href="https://himalayas.app/jobs">View source</Out>
            </div>
          </section>
          <section className="card launch">
            <div className="row">
              <span className="bigIcon sea">
                <I n="Scan" s={23} />
              </span>
              <span className="eyebrow">CREATOR RESEARCH</span>
            </div>
            <h2>Have a creator in mind?</h2>
            <p>
              Open a YouTube link or search by niche. Save your observations and choose a service to pitch.
            </p>
            <B kind="ghost link" onClick={() => goto('analyse')}>
              Research a creator <I n="ArrowRight" s={16} />
            </B>
          </section>
        </div>
      )}
    </>
  )
}
function count(v) {
  return v == null ? 'Hidden' : Number(v).toLocaleString()
}
export function Analyse({ p, open, panel = false, url = '', goto }) {
  const [value, V] = useState(url),
    [q, Q] = useState(p.niche || ''),
    [n, N] = useState('10'),
    [result, R] = useState(null),
    [busy, W] = useState(false),
    [err, E] = useState('')
  const req = useRef()
  const reset = (v) => {
    req.current?.abort()
    V(v)
    E('')
    R(null)
    W(false)
  }
  useEffect(() => {
    reset(url)
    return () => req.current?.abort()
  }, [url])
  const target = ytLink(value),
    x = resolveYT(value),
    query = x?.kind === 'query'
  async function scan() {
    const c = new AbortController()
    req.current = c
    W(true)
    E('')
    R(null)
    try {
      const r = await youtube(target, n, c.signal)
      if (!c.signal.aborted) R(r)
    } catch (e) {
      if (!c.signal.aborted) E(e.message)
    } finally {
      if (c === req.current) W(false)
    }
  }
  function save() {
    const data = newLead({ url: target, kind: 'Cold email', service: p.service, tone: p.tone })
    const old = p.leads.find((l) => same(l, data))
    open(old || data)
  }
  return (
    <>
      <div className="pageHeading">
        <div>
          <h1>Creator research</h1>
          <p>Review a YouTube link before deciding what to offer.</p>
        </div>
      </div>
      <div className="card section">
        <div className="row">
          <span className="bigIcon redIcon">
            <I n="CirclePlay" s={23} />
          </span>
          <h3>Analyse a creator</h3>
        </div>
        <Field
          label="Channel, @handle, video or Shorts URL"
          v={value}
          set={reset}
          placeholder="@handle or https://www.youtube.com/…"
        />
        {value && !target && (
          <Note bad>Use a YouTube @handle, channel ID, video link or search results URL.</Note>
        )}
        {target && (
          <>
            <div className="row wrap">
              <Out href={target}>Open on YouTube</Out>
              {!query && (
                <B kind="blue" i="Plus" onClick={save}>
                  Save prospect
                </B>
              )}
            </div>
            <small>
              Confirm the client name and add your own notes. Saving a channel link keeps hiring status
              unknown.
            </small>
          </>
        )}
        <details>
          <summary>Optional live metadata</summary>
          <div className="stack">
            <small>
              For developers with the local connector. Public statistics stay in this view and never affect
              the fit score. No video or audio is downloaded.
            </small>
            {!query && (
              <Field
                label="Recent uploads"
                options={['10', '20', '30']}
                v={n}
                set={(a) => {
                  N(a)
                  R(null)
                }}
              />
            )}
            <div className="row wrap">
              {busy ? (
                <B onClick={() => reset(value)}>Cancel</B>
              ) : (
                <B disabled={!target || !ext} kind="subtle" i="Scan" onClick={scan}>
                  {query ? 'Search channels' : 'Quick scan'}
                </B>
              )}
              <small>
                {!ext
                  ? 'Only available in the Chrome extension.'
                  : query
                    ? '1 search request'
                    : x?.kind === 'video'
                      ? 'About 4 API units'
                      : 'About 3 API units'}
              </small>
            </div>
            <small>
              Use the local setup guide in the source package. Without a connector, open YouTube and save a
              link manually.
            </small>
          </div>
        </details>
        {err && <Note bad>{err}</Note>}
        {result && (
          <section className="stack">
            <small>YouTube · Retrieved {fmt(result.observed, true)}</small>
            {result.results ? (
              result.results.map((r) => (
                <B kind="subtle" key={r.id} onClick={() => reset(ytLink(r.id))}>
                  {r.name}
                </B>
              ))
            ) : (
              <>
                <h2>{result.name}</h2>
                <small>
                  {result.handle} · Since {fmt(result.since)} · {result.country || 'Country unavailable'}
                </small>
                <div className="row wrap">
                  {[
                    ['Subscribers', result.subscribers],
                    ['Public uploads', result.uploads],
                    ['Views', result.views],
                  ].map(([k, v]) => (
                    <div className="stat" key={k}>
                      <small>{k}</small>
                      <h3>{count(v)}</h3>
                    </div>
                  ))}
                </div>
                <h3>Recent public uploads · {result.clips.length}</h3>
                {result.clips.map((c) => (
                  <div className="clip" key={c.id}>
                    <Out href={'https://www.youtube.com/watch?v=' + c.id}>{c.title}</Out>
                    <small>
                      {fmt(c.published)} · {count(c.views)} views ·{' '}
                      {c.duration?.replace('PT', '').toLowerCase() || 'Duration unknown'}
                    </small>
                  </div>
                ))}
              </>
            )}
          </section>
        )}
      </div>
      <div className="card section">
        <h3>Find similar creators</h3>
        <p>
          Enter shared topics, formats and language. Results open on YouTube. Compare saved prospects by
          tags in the Fit tab.
        </p>
        <Field label="Niche and format" v={q} set={Q} placeholder="e.g. English personal finance podcast" />
        <div className="row wrap">
          {['Tech reviews', 'Fitness coach', 'Business podcast', 'Travel vlog'].map((t) => (
            <B key={t} onClick={() => Q(t)} kind="tiny">
              {t}
            </B>
          ))}
        </div>
        {q.trim() && (
          <div className="row wrap">
            <Out
              kind="btn blue"
              href={'https://www.youtube.com/results?search_query=' + encodeURIComponent(q + ' channel')}
            >
              Find channels
            </Out>
            {ext && (
              <B
                onClick={() =>
                  reset('https://www.youtube.com/results?search_query=' + encodeURIComponent(q))
                }
              >
                Use in scan
              </B>
            )}
          </div>
        )}
      </div>
      <p className="small foot">
        Using YouTube features means you agree to the{' '}
        <Out href="https://www.youtube.com/t/terms">YouTube terms</Out>. See{' '}
        <Out href="https://policies.google.com/privacy">Google privacy</Out>.
      </p>
    </>
  )
}
export function Panel({ p, open }) {
  const [url, U] = useState('')
  useEffect(() => {
    if (!ext) return
    let active = true
    const current = async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
      const { selected } = await chrome.storage.session.get('selected')
      if (active)
        U(
          tab?.url
            ? ytLink(tab.url)
            : selected?.tab === tab?.id && selected.stamp > Date.now() - 12000
              ? selected.url
              : '',
        )
    }
    const handler = (id, info, tab) => {
      if (tab.active && (info.url || info.status === 'complete')) current()
    }
    current()
    chrome.tabs.onUpdated.addListener(handler)
    chrome.tabs.onActivated.addListener(current)
    return () => {
      active = false
      chrome.tabs.onUpdated.removeListener(handler)
      chrome.tabs.onActivated.removeListener(current)
    }
  }, [])
  return (
    <main className="panel">
      <div className="row between">
        <Brand />
        <B
          kind="icon"
          aria-label="Open workspace"
          i="ArrowUpRight"
          onClick={() => chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html') })}
        />
      </div>
      <Analyse panel p={p} open={open} url={url} />
    </main>
  )
}
