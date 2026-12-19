import React, { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { Brand, Avatar, B, I, Welcome, Note } from './ui.jsx'
import { newLead, pending, uid } from './core.ts'
import { transaction, listen, restore } from './store.js'
import { Discover, Analyse, Panel } from './discover.jsx'
import { Pipeline, Portfolio, Settings } from './workspace.jsx'
import { Editor } from './editor.jsx'

import { Brief } from './brief.jsx'
import { World } from './world.jsx'
import { Campaign } from './campaign.jsx'
const routes = [
  ['world', 'Globe', 'Worldwide'],
  ['brief', 'Radio', 'Morning shortlist'],
  ['discover', 'Flame', 'Hot leads'],
  ['analyse', 'Scan', 'Creator research'],
  ['pipeline', 'Users', 'Pipeline'],
  ['pitch', 'PenLine', 'Pitch studio'],
  ['campaign', 'Send', 'Campaigns'],
  ['portfolio', 'FolderOpen', 'Portfolio'],
  ['follow', 'CalendarClock', 'Follow-ups'],
  ['settings', 'Settings', 'Settings'],
]
const nav = () => routes.find((r) => r[0] === location.hash.slice(1).split('?')[0]) || routes[0]
const mode = document.body.dataset.mode
function App() {
  const [s, S] = useState(),
    [failure, F] = useState(''),
    [create, C] = useState(false),
    [edit, D] = useState(),
    [menu, M] = useState(false),
    [mobile, H] = useState(false),
    [route, G] = useState(nav),
    [msg, T] = useState(''),
    [time, N] = useState(Date.now())
  const timer = useRef()
  function toast(m) {
    T(m)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => T(''), 3600)
  }
  const p = s?.profiles.find((a) => a.id === s.active)
  async function refresh() {
    try {
      const val = await transaction()
      S(val)
      if (val.profiles.some((x) => x.leads.some((l) => l.provider === 'removed' && !l.purged)))
        await transaction((t) =>
          t.profiles.forEach((x) =>
            x.leads.forEach((l) => {
              if (l.provider === 'removed') l.purged = true
            }),
          ),
        )
    } catch (e) {
      F(e.message)
    }
  }
  async function write(fn) {
    try {
      S(await transaction(fn))
      C(false)
      M(false)
      H(false)
    } catch (e) {
      toast(e.message)
    }
  }
  function goto(a) {
    M(false)
    H(false)
    location.hash = a
    G(nav())
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    const off = listen(refresh),
      hash = () => {
        G(nav())
        M(false)
        H(false)
      },
      tick = () => {
        N(Date.now())
        refresh()
      }
    const warn = (e) => {
      e.preventDefault()
      toast(e.reason?.message || 'Could not complete this action.')
    }
    window.addEventListener('hashchange', hash)
    window.addEventListener('unhandledrejection', warn)
    window.addEventListener('focus', tick)
    refresh()
    const h = setInterval(tick, 30000)
    return () => {
      off()
      clearInterval(h)
      window.removeEventListener('hashchange', hash)
      window.removeEventListener('unhandledrejection', warn)
      window.removeEventListener('focus', tick)
    }
  }, [])
  useEffect(() => {
    D(null)
    M(false)
  }, [p?.id])
  useEffect(() => {
    if (edit?.initial.provider === 'himalayas' && edit.initial.expiry <= time) {
      D(null)
      toast('This listing has expired.')
    }
  }, [time, edit])
  const add = async (v) => {
    await write((state) => {
      state.profiles.push(v)
      state.active = v.id
    })
    goto('discover')
  }
  async function load(e) {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    try {
      if (file.size > 5000000) throw Error('Backup exceeds 5 MB.')
      const v = restore(await file.text())
      await add(v)
      toast('Profile restored as a separate copy')
    } catch (err) {
      toast('Cannot restore. ' + err.message)
    }
  }
  function open(l, tab = 'Details') {
    const item = l || newLead({ service: p.service, tone: p.tone, kind: 'Cold email' })
    D({ initial: item, tab, key: uid(), pid: p.id })
  }
  if (failure)
    return (
      <main className="section">
        <Brand />
        <Note bad>{failure}</Note>
        <B onClick={() => location.reload()}>Retry</B>
      </main>
    )
  if (!s)
    return (
      <div className="loading">
        <Brand />
      </div>
    )
  const props = {
    p,
    open,
    goto,
    toast,
    state: s,
    create: () => {
      C(true)
      M(false)
    },
    restore: load,
    route: route[0],
  }
  const due = p?.leads.filter((l) => pending(l, p) && Date.parse(l.due) <= time).length
  const group = routes.slice(0, 4).includes(route)
    ? 'Discover'
    : route[0] === 'settings'
      ? 'Workspace'
      : 'Manage'
  return (
    <>
      {!p || create ? (
        <Welcome done={add} cancel={p ? () => C(false) : null} restore={p ? null : load} />
      ) : mode === 'panel' ? (
        <Panel {...props} />
      ) : (
        <div className="shell">
          {mobile && <button className="shade" aria-label="Close navigation" onClick={() => H(false)} />}
          <aside className={mobile ? 'shown' : ''}>
            <Brand />
            <nav>
              {routes.map(([a, i, label], idx) => (
                <React.Fragment key={a}>
                  {[0, 4, 9].includes(idx) && (
                    <div className="navSection">
                      {idx === 0 ? 'Discover' : idx === 4 ? 'Manage' : 'Workspace'}
                    </div>
                  )}
                  <a
                    href={'#' + a}
                    aria-current={route[0] === a ? 'page' : undefined}
                    onClick={(e) => {
                      e.preventDefault()
                      goto(a)
                    }}
                  >
                    <I n={i} s={19} />
                    {label}
                    {a === 'follow' && !!due && <b>{due}</b>}
                  </a>
                </React.Fragment>
              ))}
            </nav>
            <div className="sideEnd">
              <div className="row private">
                <I n="ShieldCheck" s={17} />
                Local workspace
              </div>
              {menu && (
                <div className="profileMenu">
                  <small>Switch profile</small>
                  {s.profiles.map((x) => (
                    <button
                      key={x.id}
                      onClick={() => {
                        write((t) => (t.active = x.id))
                        goto('discover')
                      }}
                    >
                      <Avatar s={x.name} />
                      <span>
                        {x.name}
                        <small>{x.role}</small>
                      </span>
                      {p.id === x.id && <I n="Check" />}
                    </button>
                  ))}
                  <button onClick={props.create}>
                    <I n="UserPlus" />
                    New profile
                  </button>
                </div>
              )}
              <button className="account" aria-expanded={menu} onClick={() => M(!menu)}>
                <Avatar s={p.name} />
                <span>
                  {p.name}
                  <small>{p.role}</small>
                </span>
                <I n="ChevronsUpDown" />
              </button>
            </div>
          </aside>
          <div className="workspace">
            <header>
              <div className="row">
                <B kind="icon ghost burger" aria-label="Navigation" onClick={() => H(true)} i="Menu" />
                <span className="crumb">{group}</span>
                <I n="ChevronRight" s={14} />
                <strong>{route[2]}</strong>
              </div>
              <div className="row">
                <span className="today">
                  {new Date(time).toLocaleDateString('en-GB', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                  })}
                </span>
                <B
                  kind="icon ghost bell"
                  aria-label="View reminders"
                  i="Bell"
                  onClick={() => goto('follow')}
                >
                  {!!due && <i />}
                </B>
                <button
                  className="miniUser"
                  aria-label="Choose profile"
                  onClick={() => {
                    M(true)
                    H(true)
                  }}
                >
                  <Avatar s={p.name} />
                </button>
              </div>
            </header>
            <main className="content" key={p.id + route[0]}>
              {route[0] === 'world' ? (
                <World {...props} />
              ) : route[0] === 'campaign' ? (
                <Campaign {...props} />
              ) : route[0] === 'brief' ? (
                <Brief {...props} />
              ) : route[0] === 'discover' ? (
                <Discover {...props} />
              ) : route[0] === 'analyse' ? (
                <Analyse
                  {...props}
                  url={new URLSearchParams(location.hash.split('?')[1]).get('url') || ''}
                />
              ) : route[0] === 'portfolio' ? (
                <Portfolio {...props} />
              ) : route[0] === 'settings' ? (
                <Settings {...props} />
              ) : (
                <Pipeline {...props} />
              )}
            </main>
          </div>
        </div>
      )}
      {edit && p?.id === edit.pid && (
        <Editor
          key={edit.key}
          initial={edit.initial}
          tab={edit.tab}
          p={p}
          close={() => D(null)}
          open={open}
          toast={toast}
        />
      )}
      {msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
