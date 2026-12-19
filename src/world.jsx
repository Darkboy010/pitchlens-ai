import { inboxIndex } from './radar.js'
import React, { useEffect, useState } from 'react'
import { Field, Avatar, B, Out, Note, Empty } from './ui.jsx'
import { ext } from './store.js'
import { contacts, candidate, directory, searchWorld, origins } from './world.js'
import { safe, newLead } from './core.ts'
export function World({ p, open }) {
  const [suggest, setSuggest] = useState()
  const [q, Q] = useState(''),
    [region, R] = useState(''),
    [type, T] = useState('Creator'),
    [found, F] = useState(),
    [busy, W] = useState(false),
    [err, E] = useState(''),
    [pick, P] = useState(),
    [snippet, S] = useState(''),
    [source, U] = useState('')
  const data =
    found?.items ||
    directory.filter(
      (x) =>
        x.type === type &&
        [q, region].every((t) => [x.name, x.tags].join(' ').toLowerCase().includes(t.toLowerCase())),
    )
  function choose(x) {
    P(x)
    U(x?.url || '')
    S('')
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    if (ext && location.hash === '#world?capture')
      chrome.storage.session.get('capture').then(({ capture: a }) => {
        if (a && Date.now() - a.at < 60000) {
          choose({ name: a.name, url: a.url, source: a.url, tags: '' })
          S(a.emails.join(' '))
          chrome.storage.session.remove('capture')
        }
      })
  }, [])
  const change = (fn) => (v) => {
    F(null)
    E('')
    fn(v)
  }
  async function run(offset = 0) {
    W(true)
    E('')
    try {
      if (ext && !(await chrome.permissions.request({ origins }))) throw Error()
      F({ ...(await searchWorld(q.trim(), region.trim(), type, offset)), offset })
    } catch {
      E('Live directory unavailable. Check permissions or try the external search links.')
      F(null)
    } finally {
      W(false)
    }
  }
  const google = (s) => 'https://www.google.com/search?q=' + encodeURIComponent(s)
  function review(email) {
    const l = pick
      ? candidate(pick, p)
      : newLead({ service: p.service, tone: p.tone, kind: 'Cold email' })
    if (!l) return E('Already saved or on your exclusion list.')
    open({ ...l, contact: email, source: source || l.source, url: l.url || source })
  }
  const addresses = contacts(snippet)
  return (
    <>
      <div className="pageHeading">
        <div>
          <h1>Worldwide discovery</h1>
          <p>Find creators and agencies. Check the original before reaching out.</p>
        </div>
        <B i="AtSign" onClick={() => choose({ name: '', url: '', source: '', tags: '' })}>
          Contact finder
        </B>
      </div>
      {pick && (
        <section className="card section">
          <div className="row between">
            <h2>{pick.name || 'Public contact finder'}</h2>
            <B i="X" aria-label="Close finder" onClick={() => P(null)} />
          </div>
          <div className="row wrap">
            <Out href={pick.url}>Research source</Out>
            {pick.name && (
              <Out href={google(pick.name + ' official business contact partnerships')}>
                Find business page
              </Out>
            )}
          </div>
          <Field label="Public business source URL" v={source} set={U} placeholder="https://…" />
          <Field
            label="Public business contact text"
            area
            rows={3}
            v={snippet}
            set={S}
            maxLength={10000}
            placeholder="Paste a permitted contact section here. Only role inboxes are suggested."
          />
          <small>
            Confirm the source and purpose. Neither deliverability nor consent has been verified. No
            private addresses are inferred.
          </small>
          <div className="row wrap">
            {addresses.length > 1 &&
              (p.radar?.model ? (
                <B
                  disabled={suggest?.busy}
                  onClick={async () => {
                    setSuggest({ busy: true })
                    try {
                      const i = await inboxIndex(addresses, p, p.radar.model)
                      setSuggest({
                        snippet,
                        answer: 'Local AI suggests ' + addresses[i] + '. Check its purpose before use.',
                      })
                    } catch {
                      setSuggest({
                        snippet,
                        answer: 'Local AI unavailable. Review the inboxes manually.',
                      })
                    }
                  }}
                >
                  {suggest?.busy ? 'Comparing…' : 'Compare with local AI'}
                </B>
              ) : (
                <small>Set a local model in Morning shortlist for AI inbox suggestions.</small>
              ))}
            {suggest?.snippet === snippet && <small>{suggest.answer}</small>}
            {addresses.map((a) => (
              <B key={a} disabled={!safe(source)} kind="subtle" onClick={() => review(a)}>
                {a}
              </B>
            ))}
            {snippet && !addresses.length && <small>No supported business inbox found.</small>}
            <B kind="blue" disabled={!safe(source)} onClick={() => review('')}>
              Use page only
            </B>
          </div>
        </section>
      )}
      <form
        className="card searchBox"
        onSubmit={(e) => {
          e.preventDefault()
          run()
        }}
      >
        <div className="searchGrid">
          <Field
            label="Topic or name"
            maxLength={70}
            v={q}
            set={change(Q)}
            placeholder="Technology"
            disabled={busy}
          />
          <Field
            label="Location keyword"
            v={region}
            set={change(R)}
            maxLength={50}
            disabled={busy}
            placeholder="Worldwide"
          />
          <Field
            label="Prospect type"
            v={type}
            set={change(T)}
            options={['Creator', 'Agency']}
            disabled={busy}
          />
          <B kind="blue" type="submit" i="Search" disabled={busy}>
            {busy ? 'Searching…' : 'Search live'}
          </B>
        </div>
        <div className="row wrap suggestions">
          <Out
            href={google(
              [q, region, type === 'Creator' ? 'creator podcast' : 'creative agency', 'contact'].join(
                ' ',
              ),
            )}
          >
            Google
          </Out>
          <Out
            href={
              'https://www.youtube.com/results?search_query=' +
              encodeURIComponent([q, region, type].join(' '))
            }
          >
            YouTube
          </Out>
          <Out href={google('site:linkedin.com/company ' + q + ' ' + region + ' agency')}>
            LinkedIn companies
          </Out>
          <Out href={google('site:instagram.com ' + q + ' ' + region + ' creator')}>Instagram</Out>
        </div>
      </form>
      <div className="source">
        <h3>{found ? 'Wikipedia search · Wikidata records' : 'Starter directory'}</h3>
        <small>
          Location guides the English search. Confirm actual base, relevance and availability. Listings
          here do not establish hiring.
        </small>
      </div>
      {err && <Note bad>{err}</Note>}
      {!data.length && (
        <Empty
          icon="Globe"
          title="No results here"
          desc="Try a broader topic, another page or a live search."
        />
      )}
      {data.map((x) => (
        <article key={x.source} className="listing card">
          <div className="row start">
            <Avatar s={x.name} />
            <div className="grow">
              <h3>{x.name}</h3>
              <p>{x.tags}</p>
            </div>
            <span className="chip grey">{x.type}</span>
          </div>
          <div className="row between wrap">
            <div className="row wrap">
              <Out href={x.url}>Open source</Out>
              {x.source !== x.url && <Out href={x.source}>Wikidata</Out>}
            </div>
            {candidate(x, p) ? (
              <div className="row wrap">
                <B i="AtSign" onClick={() => choose(x)}>
                  Find contact
                </B>
                <B kind="subtle" onClick={() => open(candidate(x, p))}>
                  Review prospect
                </B>
              </div>
            ) : (
              <small>Saved or excluded</small>
            )}
          </div>
        </article>
      ))}
      {found && (
        <div className="row between">
          <B disabled={!found.offset || busy} onClick={() => run(found.offset - 10)}>
            Previous
          </B>
          <B disabled={!found.more || busy} onClick={() => run(found.offset + 10)}>
            Next
          </B>
        </div>
      )}
    </>
  )
}
