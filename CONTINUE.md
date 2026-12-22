# 在另一台设备继续双色球研究

[最新工作台](https://sinper47.github.io/ssq-lab/) · [V16.0 实验](https://sinper47.github.io/ssq-lab/lab/time.html) · [云端验证](https://github.com/sinper47/ssq-lab/actions/workflows/verify.yml) · [开奖同步](https://github.com/sinper47/ssq-lab/actions/workflows/research.yml)

## 在手机或 Codex 中继续

选择 Cloud 下的默认环境，在新任务中粘贴这段话。已有专用环境时也可直接选择它。[Codex 云环境说明](https://learn.chatgpt.com/docs/environments/cloud-environments)

~~~text
打开 GitHub 仓库 sinper47/ssq-lab 的最新 main 分支，阅读 AGENTS.md 和 CONTINUE.md，运行 node verify.cjs --status。
先核对最新期号和 D50 独立实验的开奖状态。若尚未开奖，保留原留档，不追补结果。
沿用每期正式五注，在相同票面下研究中奖率、回本率和一二等奖覆盖。把扩展注数实验单独统计。
有代码改动时运行 node verify.cjs，给出同期开奖对照、验证结果及分支或合并请求链接。
~~~

## 在电脑终端继续

使用 Node.js 22 或 24、Python 3.9 以上与 Git。第一次在新目录运行以下命令。依赖全部来自标准库。

~~~sh
git clone https://github.com/sinper47/ssq-lab.git
cd ssq-lab
node verify.cjs --status
node verify.cjs
~~~

已有副本先用 `git status -sb` 查看分支与未提交改动。在干净的 main 分支运行 `git pull --ff-only origin main`。要接着做尚未合并的实验，直接打开保存改动的远程分支。换设备前将需要保留的改动提交并推送到该分支。

只有浏览器时可打开 [GitHub Codespaces 的项目入口](https://codespaces.new/sinper47/ssq-lab?quickstart=1)，选择恢复或创建环境。使用前查看账户额度。预览工作台可在仓库根目录运行 `python3 -m http.server 8080 --bind 127.0.0.1`。

## V16.18 · 低需求分奖上线

[工作台](https://sinper47.github.io/ssq-lab/#pick) · [双预算比较](https://sinper47.github.io/ssq-lab/#performance) · [发布说明](lab/demand.md)

首页默认低需求 J2 研究组，等权 D 与正式 V9.4 可切换，三套分别核奖。第 2026147 期 J2 初始档在 lab/demand-data.js，后续由 sync.cjs 追加到 cloud.json 的 demand 字段。不追补、不重复封存。运行 `node lab/demand-publish.cjs` 逐期复算和核对。V16.12 至 V16.17 的研究已随此版收录，保留各轮原始输入。

V16.13 分奖、V16.14 排名仍用原规则独立观察 180 期。用 `node lab/pairs-progress.cjs` 在最新 main 检查。不要用新增 J2 票组的纸面奖级代替这两项观察。版本和开奖状态以 `node verify.cjs --status` 及首页版本记录为准。

## V16.17 · 二等奖跨市场持续性与加奖门槛（研究分支）

[报告](lab/second.md) · [约定](lab/second-plan.md) · [分层数据](lab/second-history.csv) · [逐期门槛](lab/second-bonus.csv) · [19 期公告](lab/second-notices.csv)

固定 J2，低需求相对均匀组的二等返还估值在三档销量均为 13/13 段改善，整体仍亏损。18 期特别奖都未达到两段严格转正的门槛。147 期若全合格，仅靠六等每注需另加 18 元，实际规则只另加 5 元。保持 V9.4、线上 D、第 2026147 期档案和零新增投入。无需再次回选特征或购买期号。

独立验证起于 2026147，运行 `git fetch origin main`，再运行 `git show origin/main:cloud.json | node lab/heat-forward.cjs --stdin`。沿用 6e19f01 的原始核验器和两份封存，资料不齐先暂停，不改规则、不补录。满 180 期再报告两项结论。全仓复核用 `node verify.cjs`。

## V16.16 · 一二等分奖稳定性与奖池、派奖择期（研究分支）

[报告](lab/heat.md) · [预案](lab/heat-plan.md) · [逐期数据](lab/heat-history.csv) · [全部对照](lab/heat-results.json) · [随机选日](lab/heat-random.json)

调整时期、上期奖池与制度后，低热度相对高热度的模拟税后中出金额，一等奖高约 34.33 万元、二等奖高约 11.15 万元。高池单独择期没有增益。联合日历每注仅少亏约一分钱，低需求组两档均未回本。保留 V9.4、线上 D 及第 2026147 期原档。

先执行 `git fetch origin main`，再用 `node lab/heat-forward.cjs` 只读检查主分支档案和两份已冻结的 180 期验证。无需合并主分支。若脚本不能启动 Git，可运行 `git show origin/main:cloud.json | node lab/heat-forward.cjs --stdin`。资料不齐暂停，不追补、不重封、不提前计算显著性。旧版 `node lab/pairs-progress.cjs` 只看当前分支。全仓复核用 `node verify.cjs`。

## V16.15 · 低需求与历史高奖金配对（研究分支）

[完整复盘](lab/pairs.md) · [预案](lab/pairs-plan.md) · [逐期估值](lab/pairs-history.csv) · [逐注奖级](lab/pairs-tickets.csv) · [浮动奖缺口](lab/pairs-gap.json)

配对取高分相对低需求组每注仅改善约 0.0047 元，分段检验未通过，模拟税后每注仍约亏 1.02 元。2,340 期没有一期通过两段回本门槛。取低分的 50 注对照因 2013036 模拟二等奖税前为正，扣模拟税后净亏 21,192.60 元。无新增票，保留 V9.4、线上 D 和第 2026147 期原档。

同步 main 经核验的开奖档案后运行 `node lab/pairs-progress.cjs`。它检查从 2026147 起的 V16.13 分奖、V16.14 排名两个观察，沿用各自已封存的资料。资料不全即暂停，不追补、不重新封存、不提前检验。先看二等同中注数、单价与分摊增量，再看绝对净额。180 期对小幅差异辨别力弱，保留原规则。运行 `node verify.cjs` 核验全仓。

## V16.14 · 历史一二等奖组合与盈利复盘（研究分支）

[报告](lab/top.md) · [预案](lab/top-plan.md) · [65 批回放](lab/top-runs.csv) · [高奖记录](lab/top-events.csv) · [公告核对](lab/top-notices.json)

全窗 50 注首次模拟命中 2019026 期一等奖，扣掉该笔奖金净亏 175,260 元。追加 64 批删除各自最高一期后无一盈利。12 项排序检验校正后均未通过。保留正式 V9.4、线上 D 和第 2026147 期原档。旧市场资料中 2019026 误用了 2019025 期的销量和中奖注数，V16.14 通过 lab/top-source.cjs 局部更正。后续非冻结实验沿用公告更正，勿覆盖历史档案。

同步已核验的 main 开奖资料后，运行 `node lab/top-forward.cjs` 和 `node lab/margin-forward.cjs` 分开检查 180 期顺位与分奖观察。只读复算，不重复封存，不追补预测。全仓验证用 `node verify.cjs`，追加 64 轮用 `node lab/top-robust.cjs`。

## V16.13 · 分奖和净额（研究分支）

[复盘和结论](lab/margin.md) · [冻结规则](lab/margin-plan.md) · [分奖观察](lab/margin-forward.json) · [64 次复跑](lab/margin-robust.json)

主检验的低需求组估计每注比均匀抽样少亏 0.0583 元，模拟税后仍亏 1.0236 元。整组八选一保留 D 全部高奖覆盖，64 次追加回放固定净额均未转正。保留线上 D 和正式 V9.4，不改第 2026147 期任何号码。

在研究分支同步最新 main 的已核验开奖档案后，运行 `node lab/margin-forward.cjs` 查看从 2026147 起的 180 期分奖增量。仅做市场观察，不生成票，缺期不跳过。不要再次执行封存命令。运行 `node verify.cjs` 复核历史算法和两轮检验，另用 `node lab/margin-robust.cjs` 全量复核额外的 64 组随机起点。

## V16.12 · 固定红球的分蓝检验（研究分支）

[研究报告](lab/repack.md) · [两轮规则](lab/repack-plan.md) · [回放统计](lab/repack-results.json) · [亏损限制](lab/repack-tail.json)

保持线上 V16.11、正式 V9.4 与第 2026147 期原档。五注 2+2+1 已达常规回本上限。50 注对 240,857 个首蓝组进行穷举，在亏 90 元和亏至少 85 元概率都不升的条件下，严格盈利概率由 6.850454% 提至 6.851842%。固定单价期望不变，历史固定奖反而少 3,045 元，未达升级要求。

运行 `node lab/repack-study.cjs`、`node lab/repack-audit.cjs`、`python3 -I lab/repack-verify.py`。继续核对原方案事前样本、单票资格和实际加奖，别用回放补预测。第 2026147 期封存估值下，50 注全合格情景每注中六等奖需额外至少 16 元才达到模拟税后平均回本，所用活动情景仅额外 5 元。

## V16.11 · 首页与第 2026147 期

[首页五注](https://sinper47.github.io/ssq-lab/?v=16.11#pick) · [绩优策略与 50 注](https://sinper47.github.io/ssq-lab/?v=16.11#performance) · [第 2026147 期研究原档](lab/value-forward.json)

首页默认显示独立研究 D，可切换正式 V9.4。采用 V16.11 同注数四组中扣除一、二等奖后净额最高的方案。五注用原型，50 注用分散两红的实验票。两档固定奖都未回本，50 注全奖历史盈利依赖两次二等奖。V16.9 另测的 50 注原型固定奖净额更高。研究展示不构成正式换版，按原规则满 180 期再评估。

运行 `node lab/performance-publish.cjs` 只读核对页面数据，运行 `node lab/tie-track.cjs` 核对事前留档。首期沿用原档，从下一期起 `sync.cjs` 在正式留档核验后，自动将新的研究记录追加到 `cloud.json` 的 `performance` 字段。仅限开奖日北京时间 19:55 前，不补录，不覆盖。当前期独立留档缺失或核验失败时，首页只显示核验通过的正式五注。

## V16.11 · 红球共识、分奖估值与择期

[研究结论](lab/share.md) · [预案](lab/share-plan.md) · [分组数据](lab/share-strata.csv) · [全部指标](lab/share-results.json)

红球票组去重、分奖校正和两种择期规则均未达到升级要求。低需求组合开出时，二等单价在 13 段中均高于高需求组，仍不足以支持盈利结论。保留原条件估值基准与正式 V9.4。第 2026147 期原始五注和独立记录未修改。继续跟踪时使用下方 V16.10 的纸面工具。后续优先核实新增派奖的时间、资格和分摊，按绝对盈亏平衡缺口做验证。

## V16.10 · 同分排序与盈利稳定性

[评估报告](lab/tie.md) · [冻结方案](lab/tie-plan.md) · [逐期决策](lab/tie-history.csv) · [独立追踪工具](lab/tie-track.cjs)

50 注新结构对红球同分排序敏感，未达到稳定盈利要求。两档动态规则均未胜出，保留原正式五注。运行 `node lab/tie-track.cjs` 复核以第 2026147 期为首期的纸面观察。V16.11 已接入自动留档，无需另行执行 `--seal`。

## V16.9 · 条件收益、动态参与与新票型

[研究结果及压力测试](lab/value.md) · [冻结约定](lab/value-plan.md) · [首期独立记录](lab/value-forward.json) · [V16.8 复盘](lab/net-review.md)

50 注分散两个红号的历史回放因两次二等奖录得正净额，只有 2/13 段盈利，无法通过转正门槛。严格择期无有效样本。保留正式 V9.4 和五注原结构，50 注仅做免费观察。第 2026147 期已有原型和实验票，运行 `node lab/value-forward.cjs` 核对，勿重写。后续期次需另行在截止前留档，不得补入已开奖期。满 180 份合规事前记录再复核。

## V16.7 · 动态融合与累计回本

[线上两档对照](https://sinper47.github.io/ssq-lab/#fusion) · [方法与结论](lab/fusion.md) · [逐期明细](lab/fusion-history.csv)。动态五注与 50 注的单期回本期数均增加，13 个历史区间均未实现累计盈利。保留 V9.4 正式五注。

独立观察从第 2026147 期开始，共 180 期。保留 lab/fusion-lock.json 中的原始状态，不追补预测。运行 `node lab/fusion-study.cjs`、`python3 -I lab/fusion-verify.py` 核对 2,340 期明细与 12 种票型。报告时区分单期回本、全段累计回本和实际已结算期数。

## V16.6 · 五注稳定性

[换号与收益](https://sinper47.github.io/ssq-lab/#steady) · [公开方法、推导及同期比较](lab/stable.md) · [预先固定的规则](lab/stable-plan.md)。首页新增跨期对照，保持 V9.4 正式五注。限换组减少换号，但历史累计净额少 3,110 元。从 2026147 期起独立观察 180 期。

先核对 lab/stable-lock.json，保持首期、规则和签名五注原样。运行 `node lab/stable-study.cjs` 和 `python3 -I lab/stable-verify.py`。对比时同时报告每期更换数量和同额净额。

## V16.5 · V9.4 定版复盘

[首三期逐注复核](https://sinper47.github.io/ssq-lab/#review94) · [算法与验证](lab/v94.md) · [历史明细](lab/v94-history.csv)。正式五注增加独立重算校验，保持已有留档。30 红从 2026147 期起单列 180 期，与正式成绩分开统计。

运行 `node --test v94.test.cjs` 和 `node lab/v94-study.cjs` 复核首四份留档、规则摘要和 2,724 期回放。按 lab/v94-lock.json 跟踪，保留原始首期和规则。

## V16.4 · 分奖估计与盈亏

[分奖估计与盈亏](https://sinper47.github.io/ssq-lab/lab/frontier.html#conditional)展示 1,980 期的历史比较和逐期数据。见 [方法](lab/conditional.md)。候选未接入正式方案。核至 2026146 期时，正式五注未中，D50 中 3 注六等奖共 15 元。2026147 锁定后已核对各组原摘要。后续以核验命令为准。

## V16.3 · 独立模拟

先核对 lab/profit-lock.json 的 180 期独立模拟，按 lab/profit-policy.js 固定规则与零投入对照，不能把零参与称作盈利。前瞻首期 2026146，主指标为累计税前净额。

先看[回本与高奖覆盖](https://sinper47.github.io/ssq-lab/lab/frontier.html)和[推导说明](lab/frontier.md)。五注单期回本率的上限为 14.974227%，已达到。50 注达到 13.440969%，上界约 16.21%，仍有改进空间。新构造同时达到四等及以上覆盖上限，不能保证每期回本。后续优先收紧 50 注上界，并保留相同高奖覆盖和最低返还约束。不得覆盖原有留档。

## V16.2 · 蓝球复核

[收益对比](https://sinper47.github.io/ssq-lab/lab/budget.html) 与 [复核说明](lab/blue-check.md) 记录了全部 370 项收支、固定红球的逐蓝敏感性检验，以及 11 组固定票的独立均匀全量枚举。W5 和 D5 的历史净额差在 16 蓝等权后归零。原 278 项保持逐段一致。下一轮优先检验新增样本与六红覆盖，避免再次按旧回放排名选优。不要改写已锁定的票组。

## V16.1 历史进度

[注数与收益对比](lab/budget.html) 和 [复核说明](lab/budget.md) 覆盖全部 46 档注数。W5 按上一个 180 期区间的同额奖金选方案，历史净额 −8,815 元，六种配蓝策略和两个五注对照均未实现全程盈利。下一次研究建议把新样本与该批旧回放严格分开，继续核对原有正式留档。不要按本次排名更换五注。

## 从哪里继续

2026 年 12 月 19 日的 [V16.0 可复现快照](https://github.com/sinper47/ssq-lab/tree/a500333bda82de66dc35f02ef2bdeab676c49eed) 收录 3,542 期，核至 2026145 期。后续开奖以最新 main 中的 `cloud.json` 和核验输出为准。

- **优先核对第 2026146 期。** [D50 的一期独立留档](lab/width-lock.json) 包含 V9.4 同期正式五注和 45 注扩展模拟。到[独立留档区](https://sinper47.github.io/ssq-lab/lab/time.html#freeze)看逐注奖级与奖金。已开奖时分别记录各档票面、实际常规奖金和差额。单期观察不能代表长期表现。
- **五注研究继续做等预算比较。** 13 段合计 2,340 期，V9.4 命中 789 期，J3 命中 822 期，六档动态选择 T6 命中 767 期。未据此更换正式方案。后续以新一期开奖前留档检验，旧回放已反复使用。[研究计划](lab/time-plan.json) · [逐期奖级](lab/time-ledger.csv) · [J3 与 R1 正式跟踪](https://sinper47.github.io/ssq-lab/#research)
- **注数实验单列。** D50 覆盖所有蓝球，2,340 期均有常规奖，46 期回本。一、二等奖的理论覆盖随不同六红组合数增加，每元覆盖没有提升。请区分中奖、回本、严格盈利与各奖级，保留不同样本期和成本。
- **复算入口。** `node verify.cjs` 会调用 [时间分段研究](lab/time-study.cjs)、[独立复核](lab/time-verify.py) 和 [覆盖枚举](lab/width.cjs)。已有自动任务更新开奖，复算时无需运行写入数据的同步脚本。

仓库只包含公开研究材料。个人浏览记录、待审核评论和后台凭据留在各自服务内。切换终端不需要复制这些资料。
