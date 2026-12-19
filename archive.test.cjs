'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { audit } = require('./verify.cjs')
const db = require('./cloud.json')

test('only peer rounding may differ across runtimes, never the archive or results', () => {
  const compare = require('./lab/joint-check.cjs')
  const archive = require('node:fs').readFileSync(__dirname+'/lab/joint-results.js','utf8')
  const report = JSON.parse(archive.split('=')[1])
  const values = report.summary.all.candidate
  assert.equal(compare(archive, report), 0)
  values.peer += Number.EPSILON
  assert.equal(compare(archive, report), Number.EPSILON)
  assert.throws(() => compare(archive+' ', report))
  values.gross++
  assert.throws(() => compare(archive, report))
  values.gross--
  values.peer += 1e-10
  assert.throws(() => compare(archive, report))
})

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
