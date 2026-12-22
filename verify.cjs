'use strict'
// Read-only entry point for an offline checkout. No credentials or package installation.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { execFileSync } = require('node:child_process')
const S = require('./records.js')
const M = require('./monitor.cjs')
const read = file => fs.readFileSync(__dirname+'/'+file, 'utf8')

async function audit(db) {
  const draws = S.merge(require('./research/data/draws.json'), require('./research/direction/早期样本.json'), db.draws)
  const prices = await S.prices(read('lab/prices.json'))
  const locks = ['study','c2'].map(f => JSON.parse(read('lab/'+f+'.js').split('=')[1]).lock)
  const state = await S.verify(db, ...locks)
  const {r, checked, current} = state
  assert.equal(draws[0].code, r.through)
  assert.deepEqual(db.forward, S.paired(db, state), '配对成绩与留档不一致')
  const {checkedAt, feeds} = db.tracking.summary
  // Reproduce the published run at its timestamp. Never create a new prediction.
  const replay = M.follow(structuredClone(db), draws.slice().reverse(), new Date(checkedAt),
    {feeds}, () => assert.fail('留档中缺少当期预测'))
  assert.deepEqual(replay, db.tracking, '历史跟踪与重新核奖结果不一致')
  for (const [code, price] of Object.entries(db.frozen.prices)) {
    if (prices.has(code)) assert.deepEqual(price, prices.get(code), code+' 奖金有冲突')
    prices.set(code, price)
  }
  const latest = S.award(checked.get(r.through), draws[0], prices.get(r.through))
  return {
    checkedAt, feeds, draws: draws.length, through: r.through, active: r.active,
    formal: r.formal, latest, next: r.next, status: r.status,
    tickets: current?.tickets.length ?? 0, paired: db.forward.n
  }
}

function run(command, ...args) {
  console.log('▶', command === process.execPath ? 'node' : command, ...args)
  execFileSync(command, args, {cwd: __dirname, stdio: 'inherit'})
}

async function main(args) {
  assert.ok(!args.length || (args.length === 1 && args[0] === '--status'), '用法 node verify.cjs [--status]')
  const s = await audit(require('./cloud.json'))
  console.log('共', s.draws, '期，核至', s.through, '·', s.checkedAt)
  console.log(s.feeds.map(f => f.name+' '+(f.ok ? f.through : '未同步')).join(' / '))
  const f = s.formal, a = s.latest
  console.log('正式', s.active, '· 中奖', f.hit+'/'+f.n, '· 一等奖', f.first, '期 · 二等奖', f.second, '期')
  console.log('最近一期', a ? [(a.labels.join('、') || '未中常规奖'), '模拟奖金', a.amount ?? '待核实', '票面', a.stake].join(' ') : '无开奖前留档')
  console.log('下期', s.next ?? '—', s.status, s.tickets, '注 · J3 和 R1 已配对', s.paired, '期')
  if (args[0] === '--status') return
  run(process.execPath, '--test', ...fs.readdirSync(__dirname).filter(f => f.endsWith('.test.cjs')).sort(), 'lab/blue-budget.test.cjs')
  for (const file of ['v12/test', 'v13/test', 'lab/test', 'lab/joint-build']) run(process.execPath, file+'.cjs')
  for (const arm of ['focus', 'upgrade', 'joint']) run('python3', '-I', 'lab/'+arm+'-verify.py')
  run(process.execPath, 'lab/time-study.cjs')
  // The Python budget verifier first runs lab/time-verify.py.
  run('python3', '-I', 'lab/budget-verify.py')
  run(process.execPath, 'lab/budget-study.cjs')
  run(process.execPath, 'lab/blue-exact.cjs')
  run(process.execPath, 'lab/frontier.cjs')
  run('python3', '-I', 'lab/frontier-verify.py')
  run(process.execPath, 'lab/profit-study.cjs')
  run(process.execPath, 'lab/v94-study.cjs')
  run(process.execPath, 'lab/stable-study.cjs')
  run('python3', '-I', 'lab/stable-verify.py')
  run(process.execPath, 'lab/fusion-study.cjs')
  run('python3', '-I', 'lab/fusion-verify.py')
  run(process.execPath, 'lab/net-review.cjs')
  run('python3', '-I', 'lab/net-verify.py')
  run(process.execPath, 'lab/value-study.cjs')
  run(process.execPath, 'lab/value-prefix.cjs')
  run('python3', '-I', 'lab/value-verify.py')
  run(process.execPath, 'lab/tie-study.cjs')
  run('python3', '-I', 'lab/tie-verify.py')
  run(process.execPath, 'lab/share-study.cjs')
  run('python3', '-I', 'lab/share-verify.py')
  run(process.execPath, 'lab/repack-study.cjs')
  run(process.execPath, 'lab/repack-audit.cjs')
  run('python3', '-I', 'lab/repack-verify.py')
  run(process.execPath, 'lab/margin-study.cjs')
  run(process.execPath, 'lab/margin-shape-study.cjs')
  run('python3', '-I', 'lab/margin-verify.py')
  run(process.execPath, 'lab/top-study.cjs')
  run('python3', '-I', 'lab/top-verify.py')
  run(process.execPath, 'lab/pairs-study.cjs')
  run(process.execPath, 'lab/pairs-gap.cjs')
  run('python3', '-I', 'lab/pairs-verify.py')
  run(process.execPath, 'lab/heat-study.cjs')
  run(process.execPath, 'lab/heat-random.cjs')
  run('python3', '-I', 'lab/heat-verify.py')
  run(process.execPath, 'lab/second-study.cjs')
  run('python3', '-I', 'lab/second-verify.py')
  run(process.execPath, 'lab/demand-publish.cjs')
  console.log('留档、核奖、各版测试与历史复算通过。')
}
if (require.main === module) main(process.argv.slice(2)).catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
module.exports = { audit }
