'use strict'
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')

// The original report stays byte-for-byte fixed. Math.log in the peer model
// can round differently across V8 builds. Only its mean can use a tolerance.
module.exports = function compareReport(archive, replay) {
  assert.equal(createHash('sha256').update(archive).digest('hex'),
    '32a4e6f064705232bde7e3a89d12d48dc362f5a57f9bb2e47083cc61be19218e', 'J3 archive modified')
  const prefix = 'const STUDY_J3='
  const expected = JSON.parse(archive.slice(prefix.length))
  const actual = structuredClone(replay)
  let maxError = 0
  for (const [period, stats] of Object.entries(expected.summary)) {
    for (const arm of ['candidate', 'r1', 'formal', 'b1']) {
      const row = actual.summary[period][arm]
      assert.ok(Number.isFinite(row.peer))
      const error = Math.abs(row.peer - stats[arm].peer)
      assert.ok(error <= 1e-14, period + '.' + arm + '.peer differs by ' + error)
      maxError = Math.max(maxError, error)
      row.peer = stats[arm].peer
    }
  }
  assert.deepEqual(actual, expected)
  return maxError
}
