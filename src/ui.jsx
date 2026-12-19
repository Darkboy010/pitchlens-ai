import React, { useState, useEffect, useRef } from 'react'
import icons from './icons.json'
import { roles, safe, uid } from './core.ts'
export function I({ n, s = 18 }) {
  return (
    <svg
      aria-hidden="true"
      width={s}
      height={s}
      stroke="currentColor"
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {(icons[n] || icons.CircleHelp).map(([el, attrs], i) =>
        React.createElement(el, { ...attrs, key: i }),
      )}
    </svg>
  )
}
export function Brand() {
  return (
    <div className="brand row">
      <svg width="35" height="35" viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" rx="11" fill="#2563eb" />
        <g fill="none" stroke="white" strokeWidth="3.3" strokeLinecap="round">
          <circle cx="18.5" cy="18.5" r="10" />
          <path d="M26 26l5 5" />
        </g>
        <path d="M15.5 13.5l8 5-8 5Z" fill="white" />
      </svg>
      PitchLens <b>AI</b>
    </div>
  )
}
export function B({ i, kind = '', children, type = 'button', ...props }) {
  return (
    <button type={type} className={'btn ' + kind} {...props}>
      {i && <I n={i} s={17} />}
      {children}
    </button>
  )
}
export function Out({ href, children, kind = 'link' }) {
  return safe(href) ? (
    <a className={kind} target="_blank" rel="noreferrer noopener" href={safe(href)}>
      {children}
      <I n="ArrowUpRight" s={15} />
    </a>
  ) : null
}
export function Field({ label, v = '', set, options, area = false, hint, ...props }) {
  const T = options ? 'select' : area ? 'textarea' : 'input'
  return (
    <label className="field">
      <span>{label}</span>
      <T value={v ?? ''} onChange={(e) => set(e.target.value)} {...props}>
        {options?.map((o) =>
          Array.isArray(o) ? (
            <option value={o[0]} key={o[0]}>
              {o[1]}
            </option>
          ) : (
            <option key={o}>{o}</option>
          ),
        )}
      </T>
      {hint && <small>{hint}</small>}
    </label>
  )
}
export const bind = (o, set, k) => ({ v: o[k], set: (v) => set({ ...o, [k]: v }) })
export const fmt = (v, time = false) =>
  v && Number.isFinite(Date.parse(v))
    ? new Date(v).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        ...(time ? { hour: '2-digit', minute: '2-digit' } : {}),
      })
    : 'Unknown'
export const localTime = (v) =>
  v && Number.isFinite(Date.parse(v))
    ? new Date(Date.parse(v) - new Date(v).getTimezoneOffset() * 60000).toISOString().slice(0, 16)
    : ''
export const initials = (s) =>
  s
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0])
    .join('')
    .toUpperCase() || '•'
export function Avatar({ s }) {
  return <span className={'avatar c' + (s.charCodeAt(0) % 5)}>{initials(s)}</span>
}
export function Empty({ icon = 'Inbox', title, desc, children }) {
  return (
    <div className="empty">
      <div className="emptyIcon">
        <I n={icon} s={26} />
      </div>
      <h3>{title}</h3>
      <p>{desc}</p>
      <div className="row wrap center">{children}</div>
    </div>
  )
}
export function Note({ children, bad = false }) {
  return (
    <div className={'note row ' + (bad ? 'bad' : '')}>
      <I n={bad ? 'CircleAlert' : 'Info'} />
      <div>{children}</div>
    </div>
  )
}
export function Modal({ title, close, children, wide = false }) {
  const ref = useRef()
  useEffect(() => {
    let dlg = ref.current
    dlg.showModal()
    return () => dlg.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      className={wide ? 'wide' : ''}
    >
      <div className="between row modalHead">
        <h2>{title}</h2>
        <B kind="icon ghost" i="X" aria-label="Close" onClick={close} />
      </div>
      {children}
    </dialog>
  )
}
const markets = [
  ['', 'Any applicant location'],
  ['IN', 'India'],
  ['US', 'United States'],
  ['GB', 'United Kingdom'],
  ['CA', 'Canada'],
  ['AU', 'Australia'],
  ['PK', 'Pakistan'],
  ['PH', 'Philippines'],
  ['BD', 'Bangladesh'],
  ['BR', 'Brazil'],
  ['DE', 'Germany'],
  ['FR', 'France'],
  ['NG', 'Nigeria'],
  ['ZA', 'South Africa'],
  ['ID', 'Indonesia'],
  ['SG', 'Singapore'],
  ['AE', 'United Arab Emirates'],
  ['OTHER', 'Other country code'],
]
export function Country({ v, set, disabled = false }) {
  const [other, change] = useState(!markets.some((a) => a[0] === v))
  return (
    <>
      <Field
        disabled={disabled}
        label="Applicant location"
        v={other ? 'OTHER' : v}
        set={(a) => {
          change(a === 'OTHER')
          set(a === 'OTHER' ? '' : a)
        }}
        options={markets}
      />
      {other && (
        <Field
          disabled={disabled}
          label="2-letter country code"
          placeholder="ES"
          minLength={2}
          required
          maxLength={2}
          pattern="[A-Z]{2}"
          v={v}
          set={(a) => set(a.toUpperCase())}
        />
      )}
    </>
  )
}
export function ProfileForm({ profile, done, cancel }) {
  const [step, go] = useState(profile ? 1 : 0),
    [v, set] = useState(
      profile || {
        id: uid(),
        name: '',
        role: '',
        skills: '',
        service: '',
        niche: '',
        availability: '',
        rate: '',
        market: '',
        tone: 'Friendly',
        leads: [],
        samples: [],
        maxFollow: 2,
      },
    )
  const attrs = (k) => bind(v, set, k)
  const choose = (r) => {
    set({ ...v, role: r[0], service: r[2] })
    go(1)
  }
  return (
    <form
      className="profileform"
      onSubmit={(e) => {
        e.preventDefault()
        if (v.role && v.service.trim() && v.name.trim())
          done({ ...v, name: v.name.trim(), role: v.role === 'Other' ? v.service : v.role })
      }}
    >
      {!profile && (
        <div className="row steps">
          <b></b>
          <b className={step ? '' : 'pending'}></b>Step {step + 1} of 2
        </div>
      )}
      {step === 0 ? (
        <>
          <h1>What do you do?</h1>
          <p>
            Pick your main role to personalise your searches. You can add more services or profiles later.
          </p>
          <div className="roleGrid">
            {roles.map((r) => (
              <button type="button" className="role" key={r[0]} onClick={() => choose(r)}>
                <span>
                  <I n={r[1]} s={22} />
                </span>
                {r[0] === 'Other' ? 'Other role' : r[0]}
              </button>
            ))}
          </div>
          <div className="row muted small">
            <I n="LockKeyhole" s={15} />
            Your pipeline is saved in this browser.
          </div>
        </>
      ) : (
        <>
          {!profile && (
            <>
              <h1>Make it yours</h1>
              <p>
                Set up your {v.role === 'Other' ? 'custom' : v.role.toLowerCase()} profile. Only name and
                service are required.
              </p>
            </>
          )}
          <div className="two">
            <Field
              label="Your name or studio *"
              required
              pattern=".*\S.*"
              maxLength={80}
              {...attrs('name')}
              placeholder="Name for your drafts"
            />
            <Field
              label="Services *"
              {...attrs('service')}
              placeholder="e.g. Podcast production"
              pattern=".*\S.*"
              maxLength={150}
              required
            />
            {profile && <Field label="Primary role" {...attrs('role')} maxLength={100} required />}
            <Field
              label="Your skills"
              placeholder={roles.find((r) => r[0] === v.role)?.[3] || 'Separate with commas'}
              {...attrs('skills')}
              maxLength={200}
            />
            <Country {...attrs('market')} />
            <Field
              label="Preferred niches"
              {...attrs('niche')}
              placeholder="Tech, fashion, education"
              maxLength={180}
            />
            <Field
              label="Outreach tone"
              options={['Friendly', 'Professional', 'Agency']}
              {...attrs('tone')}
            />
            <Field
              label="Your rate or minimum budget"
              placeholder="Private, e.g. $200 / project"
              {...attrs('rate')}
              maxLength={80}
            />
            <Field
              label="Availability"
              placeholder="Optional, included in drafts"
              {...attrs('availability')}
              maxLength={120}
            />
            {profile && (
              <Field
                label="Max follow-ups per lead"
                type="number"
                min={0}
                max={20}
                required
                v={v.maxFollow}
                set={(x) => set({ ...v, maxFollow: x === '' ? '' : +x })}
              />
            )}
          </div>
          <div className="row between formFoot">
            {profile ? (
              <span />
            ) : (
              <B kind="ghost" i="ArrowLeft" onClick={() => go(0)}>
                Roles
              </B>
            )}
            <B kind="blue" type="submit">
              {profile ? 'Save profile' : 'Open workspace'}
              <I n="ArrowRight" />
            </B>
          </div>
        </>
      )}
      {cancel && !profile && (
        <B kind="ghost" onClick={cancel}>
          Cancel
        </B>
      )}
    </form>
  )
}
export function Welcome({ done, cancel, restore }) {
  return (
    <main className="welcome">
      <div className="welcomeCard">
        <section className="intro">
          <Brand />
          <div>
            <div className="eyebrow">FREELANCER WORKSPACE</div>
            <h1>
              Find your next
              <br />
              <em>client.</em>
            </h1>
            <p>
              From the first search to the next follow-up. Keep your opportunities, samples and pitches
              together.
            </p>
          </div>
          <div className="orbits" aria-hidden="true">
            <div className="ring">
              <div className="ring">
                <div className="focus">
                  <I n="Scan" s={48} />
                  <i />
                </div>
              </div>
            </div>
            {['Clapperboard', 'PenTool', 'CodeXml', 'Megaphone'].map((n, i) => (
              <span key={n} className={'tile t' + i}>
                <I n={n} s={23} />
              </span>
            ))}
          </div>
        </section>
        <section className="setup">
          <ProfileForm done={done} cancel={cancel} />
          {restore && (
            <label className="restore link">
              Restore a profile
              <input
                className="visuallyHidden"
                aria-label="Restore a profile"
                type="file"
                accept=".json"
                onChange={restore}
              />
            </label>
          )}
        </section>
      </div>
    </main>
  )
}
