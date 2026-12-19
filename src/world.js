import { safe, newLead, blocked, same } from './core.ts'
export const origins = ['https://en.wikipedia.org/*', 'https://www.wikidata.org/*']
const seeds = [
  ['Veritasium', 'Creator', 'Science education video', 'www.veritasium.com/contact'],
  ['MKBHD', 'Creator', 'Tech reviews video', 'mkbhd.com/contact/'],
  ['The Minimalists', 'Creator', 'Lifestyle podcast', 'www.theminimalists.com/contact/'],
  ['Ali Abdaal', 'Creator', 'Productivity business podcast', 'aliabdaal.com/about/'],
  ['Born Social', 'Agency', 'UK social creative marketing', 'people.bornsocial.com/'],
  ['We Are Social', 'Agency', 'UK production digital marketing', 'wearesocial.com/uk/studios/'],
  ['Schbang', 'Agency', 'India creative media marketing', 'www.schbang.com/careers'],
  ['The Viral Fever', 'Agency', 'India video comedy production', 'theviralfever.com/contact-us'],
  ['Think Branded Media', 'Agency', 'USA video production', 'thinkbrandedmedia.com/contact/'],
  ['Linus Media Group', 'Agency', 'Canada technology video production', 'linusmediagroup.com/careers'],
  [
    'Vidico',
    'Agency',
    'Australia social video production',
    'vidico.com/en-au/services/social-media-video-production/',
  ],
  ['Whalar', 'Agency', 'Influencer marketing', 'www.whalar.com/contact'],
  ['Night', 'Agency', 'Creator talent management', 'www.night.co/talent'],
]
export const directory = seeds.map(([name, type, tags, url]) => ({
  name,
  type,
  tags,
  url: 'https://' + url,
  source: 'https://' + url,
}))
export const emailOK = (s) =>
  typeof s === 'string' && s.length < 255 && /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(s)
export const publicInbox = (s) =>
  emailOK(s) &&
  /^(hello|contact|hi|partnerships?|partners|business|inquiries|enquiries|collabs?|media|press|careers|jobs|talent|work|hiring|team|studio|info|production|management|booking|bookings|sponsors?|advertising|sales|collaborations?)@/i.test(
    s,
  )
export function contacts(text) {
  return [
    ...new Set(
      (text.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) || [])
        .map((s) => s.toLowerCase())
        .filter(publicInbox),
    ),
  ].slice(0, 8)
}
export function candidate(item, p) {
  const l = newLead({
    name: item.name,
    url: item.url,
    source: item.source,
    service: p.service,
    tags: item.tags,
    kind: 'Cold email',
    tone: p.tone,
    intent: 'Unknown',
  })
  return blocked(l, p.leads) ||
    p.leads.some((x) => same(l, x) || x.name.toLowerCase() === l.name.toLowerCase())
    ? null
    : l
}
async function query(host, data) {
  const u =
    'https://' + host + '/w/api.php?' + new URLSearchParams({ ...data, format: 'json', origin: '*' })
  const r = await fetch(u, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    headers: { 'Api-User-Agent': 'PitchLens/0.3 (https://github.com/Darkboy010)' },
    signal: AbortSignal.timeout(17000),
  })
  if (!r.ok) throw Error('Source returned ' + r.status)
  const result = await r.json()
  if (result.error) throw Error('Query unavailable. Narrow your search.')
  return result
}
export async function searchWorld(term, region, type, offset = 0) {
  const phrase = [
    term,
    region,
    type === 'Creator' ? 'YouTuber OR podcaster' : '"advertising agency" OR "production company"',
  ].filter(Boolean)
  const suffix = phrase.pop()
  const result = await query('en.wikipedia.org', {
    action: 'query',
    generator: 'search',
    gsrsearch: suffix
      .split(' OR ')
      .map((x) => [...phrase, x].join(' '))
      .join(' OR '),
    gsrnamespace: 0,
    gsrlimit: 10,
    gsroffset: offset,
  })
  const titles = Object.values(result.query?.pages || {})
    .sort((a, b) => a.index - b.index)
    .map((x) => x.title)
    .filter((x) => !/^List of/i.test(x))
  if (!titles.length) return { items: [], more: false }
  const { entities } = await query('www.wikidata.org', {
    action: 'wbgetentities',
    sites: 'enwiki',
    titles: titles.join('|'),
    props: 'claims|labels|descriptions',
    languages: 'en',
  })
  const items = []
  for (const e of Object.values(entities || {})) {
    if (e.claims?.P31?.some((c) => c.mainsnak?.datavalue?.value?.id === 'Q5') && type === 'Agency')
      continue
    const name = e.labels?.en?.value,
      tags = e.descriptions?.en?.value || ''
    if (
      !name ||
      !/^Q\d+$/.test(e.id) ||
      !(
        type === 'Creator'
          ? /youtub|creator|podcast|vlog|streamer|influencer/i
          : /agency|agencies|advertising|production company|marketing|creative studio|media company|design studio/i
      ).test(tags)
    )
      continue
    const field = (k) =>
      e.claims?.[k]?.find((x) => x.rank !== 'deprecated' && x.mainsnak?.datavalue)?.mainsnak.datavalue
        .value
    const source = 'https://www.wikidata.org/wiki/' + e.id
    const yt = field('P2397'),
      site = safe(field('P856'))
    items.push({
      name,
      tags,
      type,
      source,
      url: site || (/^UC[\w-]{22}$/.test(yt) ? 'https://www.youtube.com/channel/' + yt : source),
    })
  }
  return { items, more: !!result.continue }
}
