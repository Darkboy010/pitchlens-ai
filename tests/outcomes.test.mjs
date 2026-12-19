import test from 'node:test'
import assert from 'node:assert/strict'
import { trainOutcomes } from '../src/outcomes.js'
test('past outcomes use repeated signals, balanced minimums and bounded influence', () => {
  const win = { stage: 'Client won', role: 'Podcast editor', tags: 'Audio' }
  const lost = { stage: 'Client lost', role: 'Gaming editor', tags: 'Speedrun' }
  assert.equal(trainOutcomes([win, lost])(win), 0)
  const score = trainOutcomes([win, win, lost, lost])
  assert.ok(score(win) > 0 && score(win) <= 3)
  assert.ok(score(lost) < 0 && score(lost) >= -3)
  assert.equal(score({ role: 'Editor', tags: 'Travel' }), 0)
})
