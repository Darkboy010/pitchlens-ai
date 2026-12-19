import React, { useState } from 'react'
import { I, B, Out, Field, bind, fmt, Avatar, Empty, Note, ProfileForm, Modal } from './ui.jsx'
import {
  stages,
  safe,
  uid,
  csv,
  importCsv,
  confidence,
  pending,
  blocked,
  assessment,
  expired,
} from './core.ts'
import { update, transaction, backup, ext } from './store.js'
function download(name, s, mime) {
  const u = URL.createObjectURL(new Blob([s], { type: mime })),
    a = document.createElement('a')
  a.href = u
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(u), 5000)
}
function Title({ name, sub, children }) {
  return (
    <div className="pageHeading">
      <div>
        <h1>{name}</h1>
        <p>{sub}</p>
      </div>
      <div className="row wrap">{children}</div>
    </div>
  )
}
export function Import({ p, close, toast }) {
  const [raw, put] = useState(''),
    [err, E] = useState(''),
    [counts, C] = useState(null)
  const [busy, W] = useState(false)
  async function submit() {
    W(true)
    try {
      let results
      await update(p.id, (x) => {
        results = importCsv(raw, x.leads)
        for (const l of x.leads)
          if (results.suppress.includes(l.id)) {
            l.stage = 'Do not contact'
            l.due = ''
            l.draft = ''
            l.subject = ''
            l.updated = new Date().toISOString()
          }
        x.leads.unshift(...results.added)
      })
      close()
      toast(
        results.added.length +
          ' added · ' +
          results.skipped +
          ' duplicates or blocked · ' +
          results.invalid +
          ' invalid · ' +
          results.suppress.length +
          ' blocked',
      )
    } catch (e) {
      E(e.message)
    } finally {
      W(false)
    }
  }
  function read(s) {
    put(s)
    E('')
    C(null)
    if (s.trim())
      try {
        C(importCsv(s, p.leads))
      } catch (e) {
        E(e.message)
      }
  }
  return (
    <Modal title="Import prospects" close={close}>
      <div className="section">
        <p>
          Import up to 500 of your own records at a time. Include a name column. Use full links for contacts
          and sources.
        </p>
        <B i="Download" onClick={() => download('PitchLens-template.csv', csv([]), 'text/csv')}>
          Get CSV template
        </B>
        <input
          type="file"
          accept=".csv,text/csv"
          aria-label="CSV file"
          onChange={async (e) => {
            const f = e.target.files[0]
            if (f) {
              if (f.size > 2000000) {
                read('')
                E('File exceeds 2 MB.')
              } else read(await f.text())
            }
          }}
        />
        <Field label="Or paste CSV" area rows={5} v={raw} set={read} placeholder="name,role,url,tags" />
        {err && <Note bad>{err}</Note>}
        {counts && (
          <Note>
            {counts.added.length} ready · {counts.skipped} duplicates or blocked · {counts.invalid} invalid
            · {counts.suppress.length} existing records will be marked do not contact and their drafts and
            reminders cleared.
          </Note>
        )}
        <B
          kind="blue"
          disabled={(!counts?.added.length && !counts?.suppress.length) || busy}
          onClick={submit}
        >
          Import records
        </B>
      </div>
    </Modal>
  )
}
export function Pipeline({ p, route, open, goto, toast }) {
  const [q, Q] = useState(''),
    [stage, S] = useState(''),
    [sort, T] = useState('Recently updated'),
    [board, G] = useState(false),
    [imp, U] = useState(false)
  const follow = route === 'follow',
    pitch = route === 'pitch'
  let rows = p.leads.filter(
    (l) =>
      (!follow || pending(l, p)) &&
      (!pitch ||
        (!blocked(l, p.leads) && !expired(l) && !['Client lost', 'Not interested'].includes(l.stage))) &&
      (!stage || l.stage === stage) &&
      [l.name, l.role, l.tags, l.service, l.notes].join(' ').toLowerCase().includes(q.toLowerCase()),
  )
  const soon = (a, b) => (a.due || 'z').localeCompare(b.due || 'z')
  rows.sort(
    follow || sort === 'Next reminder'
      ? soon
      : sort === 'Name'
        ? (a, b) => a.name.localeCompare(b.name)
        : (a, b) => b.updated.localeCompare(a.updated),
  )
  const dateText = (l) => (l.due && pending(l, p) ? fmt(l.due, true) : 'Unscheduled')
  const select = (l) => open(l, pitch ? 'Pitch' : follow ? 'Timeline' : 'Details')
  const lead = (l) => (
    <button className="leadName" onClick={() => select(l)}>
      <Avatar s={l.name} />
      <span>
        {l.name}
        <small>{l.role || l.service || 'No role set'}</small>
      </span>
    </button>
  )
  function badge(l) {
    return (
      <span
        className={
          'chip ' + (l.stage === 'Client won' ? 'green' : l.stage === 'Do not contact' ? 'warning' : '')
        }
      >
        {l.stage}
      </span>
    )
  }
  return (
    <>
      <Title
        name={follow ? 'Follow-ups' : pitch ? 'Pitch studio' : 'Pipeline'}
        sub={
          follow
            ? 'Your upcoming and overdue reminders in local time.'
            : pitch
              ? 'Select a lead to write a personalised message with a local template.'
              : 'Track conversations from first contact to signed work.'
        }
      >
        {!follow && !pitch && (
          <>
            <B i="Upload" onClick={() => U(true)}>
              Import
            </B>
            <B
              i="Download"
              onClick={() =>
                download('PitchLens-leads.csv', '\uFEFF' + csv(p.leads), 'text/csv;charset=utf-8')
              }
            >
              CSV
            </B>
          </>
        )}
        <B kind="blue" i="Plus" onClick={() => open()}>
          Add lead
        </B>
      </Title>
      {follow && (
        <Note>
          {ext
            ? 'Chrome checks for missed reminders when it restarts. Enable optional desktop alerts in Settings.'
            : 'Reminders appear here while the dashboard is open. Install the extension for Chrome alerts.'}
        </Note>
      )}
      {pitch && (
        <div className="note row">
          <I n="LockKeyhole" />
          Only your notes and selected work are used. You review, copy and send messages yourself.
        </div>
      )}
      {!pitch && !follow && (
        <div className="stats">
          {[
            ['Users', 'All leads', p.leads.length],
            [
              'Mail',
              'Contacted',
              p.leads.filter((l) =>
                l.history.some((e) => e.what === 'Contact made' || e.what === 'Follow-up sent'),
              ).length,
            ],
            ['CalendarClock', 'Reminders', p.leads.filter((l) => pending(l, p)).length],
            ['Handshake', 'Clients won', p.leads.filter((l) => l.stage === 'Client won').length],
          ].map(([i, t, n]) => (
            <div className="card stat" key={t}>
              <span className="row">
                <I n={i} />
                {t}
              </span>
              <strong>{n}</strong>
            </div>
          ))}
        </div>
      )}
      <div className="toolbar row wrap">
        <label className="inlineSearch">
          <I n="Search" />
          <input
            placeholder="Search clients, tags or notes"
            aria-label="Search leads"
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
        </label>
        <select aria-label="Stage filter" value={stage} onChange={(e) => S(e.target.value)}>
          <option value="">All stages</option>
          {stages.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        {!follow && (
          <select aria-label="Sort leads" value={sort} onChange={(e) => T(e.target.value)}>
            {['Recently updated', 'Name', 'Next reminder'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
        {!follow && !pitch && (
          <B i={board ? 'List' : 'Columns3'} onClick={() => G(!board)}>
            {board ? 'List' : 'Board'}
          </B>
        )}
      </div>
      {!rows.length ? (
        <section className="card">
          <Empty
            icon={follow ? 'CalendarDays' : pitch ? 'PenLine' : 'Users'}
            title={
              q || stage
                ? 'No matching leads'
                : follow
                  ? 'No reminders yet'
                  : pitch
                    ? 'No available prospects'
                    : 'Your pipeline is ready'
            }
            desc={
              q || stage
                ? 'Try a different name or stage.'
                : follow
                  ? 'Open a lead’s Timeline to choose a date and time.'
                  : 'Save an opening or add a client you already have in mind.'
            }
          >
            <B kind="blue" onClick={() => goto(follow ? 'pipeline' : 'discover')}>
              {follow ? 'Open pipeline' : 'Browse hot leads'}
            </B>
          </Empty>
        </section>
      ) : board ? (
        <div className="board">
          {stages
            .filter((s) => rows.some((l) => l.stage === s))
            .map((s) => (
              <div className="column" key={s}>
                <h4>
                  {s} · {rows.filter((l) => l.stage === s).length}
                </h4>
                {rows
                  .filter((l) => l.stage === s)
                  .map((l) => (
                    <div className="card mini stack" key={l.id}>
                      {lead(l)}
                      <small>{dateText(l)}</small>
                      <B onClick={() => open(l)}>Change stage</B>
                    </div>
                  ))}
              </div>
            ))}
        </div>
      ) : (
        <div className="card table">
          <div className="tableRow th">
            <span>Prospect</span>
            <span>Stage</span>
            <span>{pitch ? 'Draft status' : 'Hiring evidence'}</span>
            <span>{pitch ? 'Service' : 'Next follow-up'}</span>
            <span />
          </div>
          {rows.map((l) => (
            <div className="tableRow" key={l.id}>
              {lead(l)}
              <div>{badge(l)}</div>
              <div className="status">
                {pitch ? (
                  l.draft ? (
                    'Draft ready'
                  ) : (
                    'Start a draft'
                  )
                ) : (
                  <>
                    {confidence(l)}
                    {assessment(l).coverage > 0 && <small>Fit · {assessment(l).display}</small>}
                  </>
                )}
              </div>
              <div className={pending(l, p) && Date.parse(l.due) <= Date.now() ? 'red' : ''}>
                {pitch ? l.service : dateText(l)}
              </div>
              <B
                i={pitch ? 'PenLine' : 'ChevronRight'}
                kind="icon ghost"
                aria-label={'Open ' + l.name}
                onClick={() => select(l)}
              />
            </div>
          ))}
        </div>
      )}
      <p className="small foot">
        {rows.length} visible · {p.leads.length} saved
        {!pitch && !follow
          ? ' · CSV and backups contain personal records only. Feed listings are excluded.'
          : ''}
      </p>
      {imp && <Import p={p} toast={toast} close={() => U(false)} />}
    </>
  )
}
export function Portfolio({ p, toast }) {
  const [v, set] = useState(),
    [err, E] = useState('')
  async function save(e) {
    e.preventDefault()
    if (!safe(v.url) || !v.title.trim()) return E('Provide a title and a full http or https link.')
    await update(p.id, (x) => {
      x.samples = [v, ...x.samples.filter((y) => y.id !== v.id)]
    })
    set(null)
    toast('Work sample saved')
  }
  const add = () => {
    E('')
    set({ id: uid(), title: '', url: '', tags: '' })
  }
  return (
    <>
      <Title name="Portfolio" sub="Match your work to a prospect by role, niche and service.">
        <B i="Plus" kind="blue" onClick={add}>
          Add sample
        </B>
      </Title>
      {!p.samples.length ? (
        <div className="card">
          <Empty
            icon="FolderOpen"
            title="Choose the work you’d show a client"
            desc="Save a portfolio link or an authorised work sample. Add specific tags so it appears for relevant pitches."
          >
            <B i="Plus" onClick={add}>
              Add first sample
            </B>
          </Empty>
        </div>
      ) : (
        <div className="launchGrid">
          {p.samples.map((s) => (
            <div key={s.id} className="card section">
              <div className="row between">
                <span className="bigIcon">
                  <I n="Link2" />
                </span>
                <B
                  i="Pencil"
                  onClick={() => {
                    set(s)
                    E('')
                  }}
                >
                  Edit
                </B>
              </div>
              <h3>{s.title}</h3>
              <small>{s.tags || 'No tags'}</small>
              <Out href={s.url}>Open sample</Out>
            </div>
          ))}
        </div>
      )}
      {v && (
        <Modal title="Work sample" close={() => set(null)}>
          <form className="section" onSubmit={save}>
            <Field label="Title" required maxLength={120} {...bind(v, set, 'title')} />
            <Field label="URL" required type="url" {...bind(v, set, 'url')} placeholder="https://…" />
            <Field
              label="Skills and niche tags"
              {...bind(v, set, 'tags')}
              maxLength={300}
              placeholder="Podcast, captions, interview"
            />
            <small>
              Only include work you have permission to share. Existing drafts keep any links already added.
            </small>
            {err && <Note bad>{err}</Note>}
            <div className="row between">
              {p.samples.some((s) => s.id === v.id) ? (
                <B
                  i="Trash2"
                  kind="ghost red"
                  onClick={async () => {
                    if (confirm('Remove this sample?')) {
                      await update(p.id, (x) => {
                        x.samples = x.samples.filter((s) => s.id !== v.id)
                      })
                      set(null)
                    }
                  }}
                >
                  Delete
                </B>
              ) : (
                <span />
              )}
              <B kind="blue" type="submit">
                Save sample
              </B>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
export function Settings({ p, state, toast, create, restore }) {
  async function notify() {
    const enable = !state.notifications
    if (enable && !(await chrome.permissions.request({ permissions: ['notifications'] })))
      return toast('Desktop notifications were declined.')
    await transaction((s) => {
      s.notifications = enable
    })
    toast(enable ? 'Notifications enabled' : 'Notifications disabled')
  }
  async function del() {
    if (!confirm('Permanently delete ' + p.name + ' and all local leads, drafts, blocks and reminders?'))
      return
    await transaction((s) => {
      s.profiles = s.profiles.filter((x) => x.id !== p.id)
      s.active = s.profiles[0]?.id || ''
    })
  }
  return (
    <>
      <Title name="Settings" sub="Manage your local workspace and permissions.">
        <B i="UserPlus" onClick={create}>
          New profile
        </B>
      </Title>
      <div className="card section">
        <h2>Profile</h2>
        <ProfileForm
          profile={p}
          done={async ({ leads, samples, radar,digest,...v }) => {
            await update(p.id, (x) => Object.assign(x, v))
            toast('Profile updated')
          }}
        />
      </div>
      <div className="card section">
        <h2>Data & privacy</h2>
        <p>
          Profiles separate your work in this browser, without passwords. Anyone with access to this browser
          profile can view them. Data is not synced. Export before uninstalling or switching browsers.
        </p>
        <div className="row wrap">
          <B i="Download" onClick={() => download('PitchLens-profile.json', backup(p), 'application/json')}>
            Back up profile
          </B>
          <label className="btn">
            Restore copy
            <input
              type="file"
              accept=".json"
              aria-label="Restore profile"
              onChange={restore}
              className="visuallyHidden"
            />
          </label>
          <B i="Trash2" kind="ghost red" onClick={del}>
            Delete profile
          </B>
        </div>
        <small>
          Backups contain personal records and your work samples in plain text. Listings from the jobs
          provider are excluded. Store backups privately.
        </small>
      </div>
      <div className="card section">
        <h2>Connections</h2>
        <h3>Follow-ups</h3>
        {ext ? (
          <div className="row wrap">
            <B i="Bell" onClick={notify}>
              {state.notifications ? 'Disable desktop alerts' : 'Enable desktop alerts'}
            </B>
            <small>Across all profiles. Chrome must run for timely delivery.</small>
          </div>
        ) : (
          <p>In-app reminders only. Install the extension for Chrome notifications.</p>
        )}
        <h3>Himalayas</h3>
        <p>
          Searches send the role, country, work type and page to Himalayas. No account needed. Use the
          original listing to apply.
        </p>
        <h3>YouTube</h3>
        <p>
          Manual link review is available now. The optional developer connector sends a chosen link or
          search query to a private local server and requests public data from Google. No access to private
          analytics. See the source guide for setup.
        </p>
        <div className="row wrap">
          <Out href="https://www.youtube.com/t/terms">YouTube terms</Out>
          <Out href="https://policies.google.com/privacy">Google privacy</Out>
          <Out href="https://himalayas.app/terms">Himalayas terms</Out>
        </div>
        <small>
          By using YouTube features you agree to the YouTube Terms of Service. Messages use local templates.
          Daily scans and local AI are optional. No automatic sending.
        </small>
      </div>
    </>
  )
}
