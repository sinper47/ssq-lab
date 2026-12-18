'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { audit } = require('./verify.cjs')
const db = require('./cloud.json')

test('offline audit uses the recorded clock, keeps data intact and excludes the pending draw', async () => {
  const copy = structuredClone(db)
  const s = await audit(copy)
  assert.deepEqual(copy, db)
  assert.equal(s.through, db.draws.at(-1).code)
  assert.equal(s.tickets, s.next ? 5 : 0)
  assert.ok(!s.next || s.next > s.through)
  assert.equal(s.paired, db.release13.totals.J3.n)
})

test('offline audit rejects stale pair reports, altered prizes and tampered results', async () => {
  for (const change of [
    d => d.forward.n++,
    d => d.frozen.prices['2026145'].p1m++,
    d => d.tracking.series[0].scores[0][0] ^= 1,
    d => d.release13.locks[0].hash = 'invalid'
  ]) {
    const copy = structuredClone(db)
    change(copy)
    await assert.rejects(audit(copy))
  }
})
