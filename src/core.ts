export const roles = [
  [
    'Video editor',
    'Clapperboard',
    'Video editing',
    'Premiere Pro, After Effects',
    'Podcast editor|Short form video editor|YouTube editor',
  ],
  [
    'Thumbnail designer',
    'Image',
    'Thumbnail design',
    'Photoshop, Typography',
    'YouTube designer|Thumbnail artist|Graphic designer',
  ],
  [
    'Graphic designer',
    'PenTool',
    'Graphic design',
    'Illustrator, Branding',
    'Brand designer|Visual designer|Creative designer',
  ],
  [
    'Motion designer',
    'Layers',
    'Motion graphics',
    'After Effects, Animation',
    'Motion graphics|Animator|3D artist',
  ],
  [
    'Scriptwriter',
    'PenLine',
    'Scriptwriting',
    'Storytelling, Research',
    'YouTube writer|Copywriter|Content writer',
  ],
  [
    'Social media manager',
    'Megaphone',
    'Social media management',
    'Social strategy, Content planning',
    'Social media specialist|Content creator|Community manager',
  ],
  [
    'Web developer',
    'CodeXml',
    'Web development',
    'JavaScript, HTML, CSS',
    'Frontend developer|WordPress developer|Full stack developer',
  ],
  [
    'Marketing agency',
    'Building2',
    'Digital marketing',
    'Campaigns, Analytics',
    'Marketing consultant|Growth marketing|Performance marketing',
  ],
  ['Other', 'BriefcaseBusiness', '', '', ''],
]
// Proposed deliverables are editable. No claims about past results or the prospect.
export const concepts: Record<string, string> = {
  'Video editor':
    'start with a cut plan for the opening, then agree on pacing and caption style before the full edit',
  'Thumbnail designer':
    'start with two thumbnail directions and check both at mobile size before refining the strongest one',
  'Graphic designer':
    'share a visual direction and one draft layout before adapting the design to the remaining formats',
  'Motion designer': 'start with a style frame and a short motion test before animating the full sequence',
  Scriptwriter: 'send two hook directions and a story outline before drafting the full script',
  'Social media manager': 'map out a week of posts around one campaign goal and define what to measure',
  'Web developer': 'outline the user journey and agree on a mobile layout before building the main pages',
  'Marketing agency':
    'map the campaign goal to a target audience, one launch channel and a measurable first test',
}
export const stages = [
  'New',
  'Analysed',
  'Shortlisted',
  'Outreach drafted',
  'Contacted',
  'Follow-up required',
  'Replied',
  'Negotiating',
  'Client won',
  'Client lost',
  'Not interested',
  'Do not contact',
]
export const statuses = ['Unknown', 'Potential opportunity', 'Active listing', 'Expired']
export const factors: [string, number][] = [
  ['Service need', 30],
  ['Recent activity', 15],
  ['Audience fit', 15],
  ['Commercial activity', 15],
  ['Skill match', 15],
  ['Contact route', 10],
]
export const blankLead = {
  id: '',
  name: '',
  role: '',
  url: '',
  service: '',
  contact: '',
  source: '',
  notes: '',
  tags: '',
  stage: 'New',
  intent: 'Unknown',
  evidence: '',
  verified: '',
  deadline: '',
  value: '',
  currency: 'USD',
  due: '',
  zone: '',
  draft: '',
  subject: '',
  sample: '',
  kind: 'Application',
  tone: 'Friendly',
  created: '',
  updated: '',
  provider: 'manual',
  externalId: '',
  expiry: 0,
  location: '',
  pay: '',
  excerpt: '',
  contactObserved: '',
  lastSeen: '',
  ratings: [] as string[],
  history: [] as { at: string; what: string }[],
}
export type Lead = typeof blankLead
export type Sample = { id: string; title: string; url: string; tags: string }
export type Profile = {
  id: string
  name: string
  role: string
  service: string
  skills: string
  market: string
  niche: string
  rate: string
  tone: string
  availability: string
  leads: Lead[]
  samples: Sample[]
  maxFollow: number
}
export const uid = () => crypto.randomUUID()
export const now = () => new Date().toISOString()
export function safe(s: unknown) {
  if (typeof s !== 'string' || s.length > 4096 || /[\u0000-\u001f]/.test(s)) return ''
  try {
    let u = new URL(s.trim())
    return ['http:', 'https:'].includes(u.protocol) && !u.username && !u.password ? u.href : ''
  } catch {
    return ''
  }
}
export function resolveYT(s: string) {
  const raw = s.trim()
  if (/^@[\p{L}\p{M}\d._·-]{1,60}$/u.test(raw)) return { kind: 'handle', value: raw }
  if (/^UC[\w-]{22}$/.test(raw)) return { kind: 'id', value: raw }
  if (!safe(raw)) return
  const url = new URL(raw),
    host = url.hostname.replace(/^(www|m|music)\./, '')
  if (!['youtube.com', 'youtu.be'].includes(host)) return
  let bits = url.pathname.split('/').filter(Boolean)
  let first = ''
  try {
    first = decodeURIComponent(bits[0] || '')
  } catch {
    return
  }
  const video =
    host === 'youtu.be'
      ? first
      : first === 'watch'
        ? url.searchParams.get('v')
        : ['live', 'shorts', 'embed'].includes(first)
          ? bits[1]
          : ''
  if (video && /^[\w-]{11}$/.test(video)) return { kind: 'video', value: video }
  if (host !== 'youtube.com') return
  if (first === 'channel' && /^UC[\w-]{22}$/.test(bits[1])) return { kind: 'id', value: bits[1] }
  if (/^@[\p{L}\p{M}\d._·-]{1,60}$/u.test(first)) return { kind: 'handle', value: first }
  if (first === 'results' && url.searchParams.get('search_query'))
    return { kind: 'query', value: url.searchParams.get('search_query')!.slice(0, 150) }
}
export function ytLink(s: string) {
  const x = resolveYT(s)
  if (!x) return ''
  return (
    'https://www.youtube.com/' +
    ({ video: 'watch?v=', id: 'channel/', handle: '', query: 'results?search_query=' }[x.kind] || '') +
    encodeURIComponent(x.value).replace(/^%40/, '@')
  )
}
const norm = (s: string) => s.toLowerCase().trim().replace(/\s+/g, ' ')
export function canonical(s: string) {
  if (!safe(s)) return ''
  let u = new URL(ytLink(s) || s)
  u.hash = ''
  for (const k of Array.from(u.searchParams.keys()))
    if (/^(utm_|ref$|si$|fbclid|gclid)/i.test(k)) u.searchParams.delete(k)
  u.searchParams.sort()
  return u.hostname.replace(/^www\./, '') + u.pathname.replace(/\/+$/, '') + u.search
}
export function same(a: Lead, b: Lead) {
  return !!(
    (a.externalId && a.externalId === b.externalId && a.provider === b.provider) ||
    (a.url && canonical(a.url) && canonical(a.url) === canonical(b.url)) ||
    (a.name && norm(a.name) === norm(b.name) && norm(a.role) === norm(b.role))
  )
}
export function blocked(l: Lead, list: Lead[]) {
  return (
    l.stage === 'Do not contact' ||
    list.some(
      (b) =>
        b.stage === 'Do not contact' &&
        (same(l, b) ||
          (l.contact && norm(l.contact) === norm(b.contact)) ||
          (l.name && norm(l.name) === norm(b.name))),
    )
  )
}
export function followAllowed(l: Lead, p: Profile) {
  return (
    !blocked(l, p.leads) &&
    !stages.slice(8).includes(l.stage) &&
    l.history.filter((e) => e.what === 'Follow-up sent').length < p.maxFollow
  )
}
export function pending(l: Lead, p: Profile) {
  return !!l.due && followAllowed(l, p) && !expired(l)
}
export function expired(l: Lead, time = Date.now()) {
  return (
    l.intent === 'Expired' ||
    !!(l.expiry && l.expiry <= time) ||
    !!(l.deadline && Date.parse(l.deadline + 'T23:59:59') < time)
  )
}
export function confidence(l: Lead) {
  if (expired(l)) return 'Expired'
  if (
    l.intent === 'Active listing' &&
    (!safe(l.url) ||
      !l.verified ||
      !(Date.parse(l.verified) <= Date.now()) ||
      Date.now() - Date.parse(l.verified) > 86400000)
  )
    return 'Recheck listing'
  return l.intent
}
export function assessment(l: Lead) {
  let coverage = 0,
    points = 0
  factors.forEach(([, weight], i) => {
    let r = l.ratings[i]
    if (['0', '1', '2'].includes(r)) {
      coverage += weight
      points += (weight * Number(r)) / 2
    }
  })
  const low = points,
    high = points + 100 - coverage
  const label =
    coverage < 70 || !l.evidence.trim() || !l.ratings[0]
      ? 'Insufficient evidence'
      : coverage === 100
        ? low >= 85
          ? 'Priority'
          : low >= 70
            ? 'High'
            : low >= 50
              ? 'Moderate'
              : low >= 30
                ? 'Low'
                : 'Low priority'
        : 'Partial evidence'
  return {
    coverage,
    low,
    high,
    label,
    display: label === 'Insufficient evidence' ? '—' : coverage === 100 ? String(low) : low + '–' + high,
  }
}
const words = (s: string) => [
  ...new Set(
    norm(s)
      .split(/[^\p{L}\p{N}+#]+/u)
      .filter(
        (w) =>
          w.length > 1 &&
          !['and', 'the', 'for', 'at', 'to', 'in', 'of', 'or', 'with', 'remote'].includes(w),
      ),
  ),
]
export function matches(a: string, b: string) {
  const w = new Set(words(b))
  return words(a).filter((x) => w.has(x))
}
export function related(l: Lead, p: Profile) {
  return p.leads
    .filter((o) => o.id !== l.id && !blocked(o, p.leads) && o.stage !== 'Client won' && !expired(o))
    .map((o) => ({
      lead: o,
      reasons: matches(l.tags + ' ' + l.role + ' ' + l.service, o.tags + ' ' + o.role + ' ' + o.service),
    }))
    .filter((x) => x.reasons.length)
    .sort((a, b) => b.reasons.length - a.reasons.length)
}
export function rankSamples(l: Lead, p: Profile) {
  return p.samples
    .map((s) => ({ s, why: matches(s.tags + ' ' + s.title, l.tags + ' ' + l.service + ' ' + l.role) }))
    .sort((a, b) => b.why.length - a.why.length)
}
export function compose(l: Lead, p: Profile, short = false) {
  if (blocked(l, p.leads) || expired(l)) throw Error('Outreach unavailable for this record.')
  const s = p.samples.find((x) => x.id === l.sample),
    job = l.role || l.service || p.role
  const service = l.service || p.service,
    formal = l.tone === 'Professional',
    agency = l.tone === 'Agency',
    who = agency ? 'We' : 'I'
  const intro =
    l.kind === 'Follow-up'
      ? who + ' wanted to follow up on ' + job + '. Is this still a priority?'
      : l.kind === 'Application'
        ? who + ' would like to apply for the ' + job + ' role.'
        : who + ' can help with ' + service + '.'
  const proposal = concepts[p.role]
  const body = [
    (formal ? 'Hello ' : 'Hi ') + (l.name ? l.name : 'there') + ',',
    intro,
    l.evidence.trim(),
    !short && proposal && l.kind !== 'Follow-up' ? who + ' could ' + proposal + '.' : '',
    !short && l.kind === 'Application' && service ? 'Service offered — ' + service : '',
    !short && p.skills ? 'Relevant skills — ' + p.skills : '',
    s ? 'Work sample — ' + s.title + ' ' + s.url : '',
    !short && p.availability ? 'Availability — ' + p.availability : '',
    l.kind === 'Follow-up'
      ? 'Happy to adjust the scope if your plans have changed.'
      : l.kind === 'Application'
        ? 'Could you share the next step in your selection process?'
        : 'Would a short outline of the approach and timeline be useful?',
    (formal ? 'Kind regards,' : 'Thanks,') + '\n' + p.name,
    l.kind === 'Cold email' ? 'If you prefer no further emails, please let me know.' : '',
  ]
    .filter(Boolean)
    .join('\n\n')
  return {
    draft: body,
    subject:
      l.kind === 'Direct message'
        ? ''
        : (l.kind === 'Follow-up'
            ? 'Following up on '
            : l.kind === 'Application'
              ? 'Application for '
              : '') +
          job +
          ' — ' +
          p.name,
  }
}
export function money(j: Record<string, unknown>) {
  let a = [j.minSalary, j.maxSalary].filter((x) => typeof x === 'number' && x > 0)
  if (!a.length) return ''
  return [
    j.currency || '',
    a.length === 2 ? [...new Set(a)].join('–') : (j.minSalary ? 'From ' : 'Up to ') + a[0],
    j.salaryPeriod || '',
  ]
    .join(' ')
    .trim()
}
const date = (v: unknown) =>
  typeof v === 'number' && v > 0 && v < 9e10 ? new Date(v * 1000).toISOString() : ''
export function jobRecord(j: Record<string, unknown>, time = Date.now()): Lead | null {
  const url = safe(j.applicationLink),
    stamp = date(j.expiryDate)
  if (
    !url ||
    !/^https:\/\/(?:www\.)?himalayas\.app\//.test(url) ||
    !j.title ||
    !j.companyName ||
    !stamp ||
    Date.parse(stamp) <= time
  )
    return null
  const seen = new Date(time).toISOString()
  return {
    ...blankLead,
    id: uid(),
    name: String(j.companyName).slice(0, 150),
    role: String(j.title).slice(0, 180),
    externalId: String(j.guid || url),
    provider: 'himalayas',
    url,
    intent: 'Active listing',
    verified: seen,
    expiry: Date.parse(stamp),
    lastSeen: date(j.pubDate),
    pay: money(j),
    excerpt: typeof j.excerpt === 'string' ? j.excerpt.trim().slice(0, 480) : '',
    location: Array.isArray(j.locationRestrictions)
      ? j.locationRestrictions.join(', ') || 'Worldwide'
      : 'Check original',
    tags: [j.employmentType, ...(Array.isArray(j.categories) ? j.categories.slice(0, 3) : [])]
      .filter(Boolean)
      .join(', '),
    created: seen,
    updated: seen,
  }
}
export function cleanExpired(p: Profile, time = Date.now()) {
  p.leads = p.leads.map((l) =>
    l.provider === 'himalayas' && expired(l, time)
      ? {
          ...blankLead,
          id: l.id,
          provider: 'removed',
          name: 'Expired listing',
          intent: 'Expired',
          stage: l.stage,
          created: l.created,
          updated: l.updated,
          history: l.history,
          notes: l.notes,
          value: l.value,
          currency: l.currency,
        }
      : l,
  )
  return p
}
export function newLead(data: Partial<Lead> = {}): Lead {
  return { ...blankLead, id: uid(), created: now(), updated: now(), history: [], ratings: [], ...data }
}
export function validate(l: Lead) {
  if (!l.name.trim()) throw Error('Enter a client or company name.')
  if ((l.url && !safe(l.url)) || (l.source && !safe(l.source)))
    throw Error('Use a full http or https link.')
  if (l.contact && !safe(l.source || l.url)) throw Error('Add the public source for this business contact.')
  if (l.intent === 'Active listing' && !safe(l.url))
    throw Error('An active listing needs its original link.')
  if (!stages.includes(l.stage) || !statuses.includes(l.intent))
    throw Error('Invalid stage or hiring status.')
  if (l.value && (!Number.isFinite(Number(l.value)) || Number(l.value) < 0))
    throw Error('Check the deal amount.')
  if (l.due && !Number.isFinite(Date.parse(l.due))) throw Error('Check the reminder date.')
  if (l.deadline && !/^\d{4}-\d\d-\d\d$/.test(l.deadline)) throw Error('Use YYYY-MM-DD for deadlines.')
}
const columns = [
  'name',
  'role',
  'url',
  'contact',
  'source',
  'contactObserved',
  'service',
  'tags',
  'notes',
  'stage',
  'intent',
  'deadline',
  'value',
  'currency',
  'due',
  'zone',
  'evidence',
  'subject',
  'draft',
] as const
function quote(v: string) {
  return '"' + (/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(v) ? "'" : '') + v.replaceAll('"', '""') + '"'
}
export function csv(ls: Lead[]) {
  return [
    columns.join(','),
    ...ls.filter((l) => l.provider === 'manual').map((l) => columns.map((k) => quote(l[k])).join(',')),
  ].join('\r\n')
}
export function importCsv(input: string, existing: Lead[]) {
  if (input.length > 2000000) throw Error('CSV exceeds 2 MB.')
  let rows: string[][] = [],
    row: string[] = [],
    cell = '',
    quoted = false
  const s = input.replace(/^\uFEFF/, '') + '\n'
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (c === '"') {
      if (quoted && s[i + 1] === '"') {
        cell += '"'
        i++
      } else quoted = !quoted
    } else if (!quoted && (c === ',' || c === '\n')) {
      row.push(cell.replace(/\r$/, '').trim())
      cell = ''
      if (c === '\n') {
        if (row.some(Boolean)) rows.push(row)
        row = []
      }
    } else cell += c
    if (row.length > 60 || rows.length > 501 || cell.length > 20000)
      throw Error('Use up to 500 rows, 60 columns and 20,000 characters per cell.')
  }
  if (quoted) throw Error('Unclosed quote in CSV.')
  const head = rows.shift()?.map(norm)
  if (!head?.includes('name')) throw Error('The first row needs a name column.')
  let added: Lead[] = [],
    skipped = 0,
    invalid = 0,
    suppress = new Set<string>()
  for (let r of rows) {
    let l = newLead()
    for (let k of columns) {
      let x = r[head.indexOf(k)]
      if (x) l[k] = x
    }
    try {
      validate(l)
    } catch {
      invalid++
      continue
    }
    if (
      existing.concat(added).some((o) => same(o, l)) ||
      blocked({ ...l, stage: 'New' }, existing.concat(added))
    ) {
      skipped++
      continue
    }
    added.push(l)
  }
  // A later suppression row must also override any matching earlier rows.
  for (const r of rows)
    if (r[head.indexOf('stage')] === 'Do not contact') {
      const name = r[head.indexOf('name')],
        contact = r[head.indexOf('contact')],
        url = r[head.indexOf('url')]
      for (const l of [...existing, ...added])
        if (
          (name && norm(l.name) === norm(name)) ||
          (contact && norm(l.contact) === norm(contact)) ||
          (canonical(url) && canonical(url) === canonical(l.url))
        ) {
          if (existing.includes(l)) {
            suppress.add(l.id)
            continue
          }
          l.stage = 'Do not contact'
          l.due = ''
          l.draft = ''
          l.subject = ''
        }
    }
  return { added, skipped, invalid, suppress: [...suppress] }
}
