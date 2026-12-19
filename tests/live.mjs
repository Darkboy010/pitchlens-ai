// Explicit opt-in smoke checks using generic queries. No emails are sent.
import { listings } from '../src/providers.js'
import { searchWorld } from '../src/world.js'
for (const [label, run] of [
  ['Himalayas', () => listings('video editor', 'IN', 1, '', new AbortController().signal)],
  ['Creator', () => searchWorld('technology', 'India', 'Creator')],
  ['Agency', () => searchWorld('creative', 'London', 'Agency')],
]) {
  try {
    const { items } = await run()
    console.log(
      label,
      items.length,
      'records',
      items.filter((x) => x.url?.startsWith('https://')).length,
      'HTTPS links',
    )
    if (!items.length) process.exitCode = 1
  } catch (e) {
    console.error(label, e.message)
    process.exitCode = 1
  }
}
