# 双色球研究台

[工作台](https://sinper47.github.io/ssq-lab/#pick) · [开奖记录](https://sinper47.github.io/ssq-lab/#history) · [号码核验](https://sinper47.github.io/ssq-lab/#check) · [研究中心](https://sinper47.github.io/ssq-lab/#research)

**换设备继续研究**　[手机、Codex 与终端接续说明](CONTINUE.md) · [打开 GitHub Codespaces](https://codespaces.new/sinper47/ssq-lab?quickstart=1)

## V16.18 · 低需求分奖策略

[最新五注](https://sinper47.github.io/ssq-lab/#pick) · [五注与 50 注](https://sinper47.github.io/ssq-lab/#performance) · [二等分奖与回本门槛](lab/second.md) · [发布说明](lab/demand.md)

工作台默认展示低需求 J2 研究五注，保留等权 D 和正式 V9.4。三套分别留档和核奖。低需求策略在历史样本中的二等返还估值较均匀抽取高约每注 5.04 分，计入全部奖级和成本仍为负。研究不产生实际投入。

## V16.7 · 动态融合与累计回本

[线上两档对照](https://sinper47.github.io/ssq-lab/#fusion) · [方法与结论](lab/fusion.md) · [逐期明细](lab/fusion-history.csv)。动态五注与 50 注的单期回本期数均增加，13 个历史区间均未实现累计盈利。保留 V9.4 正式五注。

## V16.6 · 五注稳定性

[换号与收益](https://sinper47.github.io/ssq-lab/#steady) · [公开方法、推导及同期比较](lab/stable.md) · [预先固定的规则](lab/stable-plan.md)。首页新增跨期对照，保持 V9.4 正式五注。限换组减少换号，但历史累计净额少 3,110 元。从 2026147 期起独立观察 180 期。

## V16.5 · V9.4 定版复盘

[首三期逐注复核](https://sinper47.github.io/ssq-lab/#review94) · [算法与验证](lab/v94.md) · [历史明细](lab/v94-history.csv)。正式五注增加独立重算校验，保持已有留档。30 红从 2026147 期起单列 180 期，与正式成绩分开统计。

## V16.4 · 分奖估计与盈亏

[线上结果](https://sinper47.github.io/ssq-lab/lab/frontier.html#conditional) · [研究说明](lab/conditional.md) · [逐期 CSV](lab/conditional.csv)。只作历史模拟，保留正式 V9.4 和原有独立跟踪。

## V16.3 · 回本与高等级奖覆盖

[净收益独立跟踪](https://sinper47.github.io/ssq-lab/lab/frontier.html#profit) 从第 2026146 期起按预先固定的规则模拟 180 期，分列零投入、固定、滚动切换、正收益和压力测试。

[五注比较](https://sinper47.github.io/ssq-lab/lab/frontier.html?n=5) · [50 注比较](https://sinper47.github.io/ssq-lab/lab/frontier.html?n=50) · [研究报告和推导](lab/frontier.md)

5 至 50 注没有能每期保本的注数。新实验逐档比较最低返还、回本率上界与高奖覆盖，192 行模拟全部累计亏损。正式方案仍为 V9.4 五注。

## V16.2 · 蓝球复核与单期风险

[线上交互对比](https://sinper47.github.io/ssq-lab/lab/budget.html) · [实验说明](lab/blue-check.md) · [五注与 50 注枚举](https://sinper47.github.io/ssq-lab/lab/budget.html#uniform)

在原有 278 项之外新增 F、G 两种配蓝方式。2,340 期中，370 项均累计亏损。固定当期票组和历史六红、等权代入所有蓝球后，W5 和 D5 的净额均为 −16,927.81 元。配蓝方式能改变同一期的盈亏分布。另对 11 个固定组合逐一枚举全部 17,721,088 种独立均匀开奖。正式五注、D50 留档和评估规则不变。

## V16.1 · 注数与收益对比

[打开对比页](lab/budget.html) · [实验设计与结论](lab/budget.md) · [上一轮配蓝实验](lab/blue-budget.md)

同一批 2,340 期逐档比较 5 至 50 注的六种策略，加上两套五注对照。278 项历史回放全部累计亏损。可按期或按注查看各奖级、比较分段净收益并下载当前区间汇总。正式五注、D50 和 180 期换版规则保持不变。

## V16.0 · 分期研究与 50 注实验

[交互报告](https://sinper47.github.io/ssq-lab/lab/time.html) · [研究计划](lab/time-plan.json) · [逐期奖级与奖金](lab/time-ledger.csv) · [独立模拟留档](lab/width-lock.json)

在 3,542 期中按 4 年分组，分别观察全国中奖注数和每百万注的中奖密度。红蓝球边际频率按相邻的 60、180、360 期扫描，固定随机种子对整期开奖做 1,999 次置换。经两项校正，红球和蓝球的 p 值分别为 0.420 和 0.189。此检验只覆盖所列窗口和统计量，不能证明开奖过程完全平稳。

2,724 期策略回放先留 384 期建立历史，随后按 13 个不重叠的 180 期复核。六档动态选择 T6 在 2,340 期中命中 767 期，V9.4 命中 789 期，J3 命中 822 期。回放已经反复探索，正式方案不变。D50 以同期 V9.4 为前五注，依次扩展至 10、16、25、50 注，保证前 16 注覆盖全部蓝球。50 注每期都有常规奖，其中 46 期回本，合计奖金 55,750 元、票面 234,000 元。第 2026146 期 D50 为单独封存的一期实验，未参加历史比较。

全国一二等奖注数和销量来自 [joint-market.json](lab/joint-market.json)，三至六等奖注数来自 [terry2010 的开奖历史](https://github.com/terry2010/china-lottery-caipiao-data) 的 data/ssq.json。按期号连接，核对全部 3,542 期号码、销售额及前两档注数。派生表 [tier-counts.json](lab/tier-counts.json) 每行依次记录期号、三等奖至六等奖注数。原文件 Git 对象和派生表摘要见研究计划。福运奖仅单列 2026014 至 2026075，不并入常规奖。

在仓库根目录运行 `node lab/time-study.cjs` 和 `python3 -I lab/time-verify.py` 即可只读复算。前者还会穷举 D50 留档的全部开奖结果，后者独立重建 T6 的选择和不同预算的每一注。两项均纳入 `node verify.cjs`。

## 从手机继续研究

在手机端打开 Codex，选择 Cloud 下的默认环境或已绑定此仓库的环境。将下面一段作为新任务发送，可在最后加上具体的系统改动或研究方向。

~~~text
打开 sinper47/ssq-lab 的 main 分支，阅读 AGENTS.md。
核对最新开奖与奖金，保持每期五注，研究一个新候选。
与正式方案、J3 和 R1 同期对比，分列中奖率、一二等奖及奖金。
运行 node verify.cjs，把改动和实测结果放进合并请求，给我链接。
~~~

只查数据可运行 `node verify.cjs --status`。它核验仓库内的数据，不访问外网。要拉取最新开奖，可在 [SSQ research](https://github.com/sinper47/ssq-lab/actions/workflows/research.yml) 选 **Run workflow** 和 **main**。算法和界面更新可在[合并请求](https://github.com/sinper47/ssq-lab/pulls)检查。合并后打开[工作台](https://sinper47.github.io/ssq-lab/)核对左上角版本。

若要固定专用环境，按[官方环境说明](https://learn.chatgpt.com/docs/environments/cloud-environments)从网页版或桌面端创建，选择 `sinper47/ssq-lab`、仅自己可用，检查 Node.js 22 或 24 和 Python 3.9 以上可用。仓库无需第三方依赖。用 `node verify.cjs` 检验后发布，手机端即可选择已发布环境。Codex 环境用于修改和测试，GitHub Pages 托管工作台，GitHub Actions 定时同步开奖。

## 工作台功能

工作台只展示通过核验的当期正式五注。点击最新开奖可以逐注复盘。历史记录支持期号、日期、年份筛选与导出。号码核验支持单注点选与多行粘贴，每行六红一蓝，输入只在本机处理。

开奖记录按当期五注标出一至六等奖和注数，支持按奖级、中奖、未中或无留档筛选。初始展示开奖前留档。历史模拟单独切换，不能作为提前预测的证明。导出记录包含来源和五注各自的奖级。

直接打开公开工作台时，应用不发送访问统计。仅在站主登录私人统计页并主动打开工作台后，嵌入的工作台才向核验过的父窗口发送栏目名称。核奖号码、表单和网址参数不参与统计，仓库不保存访问明细。

新增研究统一登记在[研究中心](https://sinper47.github.io/ssq-lab/#archive)。[历史对比](https://sinper47.github.io/ssq-lab/#compare)与正式跟踪按不同口径显示。原有 /lab/ 链接转到正式跟踪，完整技术报告保存在 [lab/report.html](https://sinper47.github.io/ssq-lab/lab/report.html)。旧版策略、随机摇号和本机留档仍在 [classic.html](https://sinper47.github.io/ssq-lab/classic.html#ledger)。

## V15.0 版本记录与论文

点击左上角版本号即可展开每版改进，平台版本、正式方案与观察方案分别显示。[研究论文](https://sinper47.github.io/ssq-lab/lab/paper.html) 提供 [PDF](lab/paper.pdf)、[Word](lab/paper.docx) 和 [逐期原始结果](lab/joint.csv)。从 V4 起，按可查的仓库提交与合并档案记录，日期表示收录时间。新增版本在 [versions.js](versions.js) 顶部登记，更新 index.html 中的资源版本，并运行 publication.test.cjs。

[论文讨论](https://sinper47.github.io/ssq-lab/lab/paper.html#comments) 允许匿名提交，审核后公开。来源、设备和网络地区分类仅用于站主的评论统计。评论独立于个人浏览记录，不在 GitHub 仓库中保存评论明细或后台凭据。

## 云端持续运行

[GitHub Actions 运行记录](https://github.com/sinper47/ssq-lab/actions/workflows/research.yml) 包含每次同步的执行结果。按北京时间每日 00:23、08:23、14:23、22:23 计划检查。实际执行时间随云端队列而变。任务使用两个开奖数据源交叉核对重叠记录。开奖后核奖、计算奖金并在截止前锁定后续方案。数据冲突或漏期时保留原档，禁止追补预测。

[正式跟踪](https://sinper47.github.io/ssq-lab/#research) 从第 2026146 期单列 J3 与 R1 的配对结果。每次云端同步以开奖前留档重新计算命中、独中、同注至少五红、一等奖、二等奖与奖金，写入 cloud.json 的 forward 字段和运行摘要。平台展示前再次核对。金额未公布时相关合计显示待核实。配对统计只用于观察，自动换版仍按 [固定的 180 期规则](lab/joint.md) 判断。

## 本地运行和测试

在仓库根目录运行下列命令，最后一条启动本地站点。打开 http://127.0.0.1:8080/。正式五注的留档校验需要 HTTPS 或本机回环地址提供的 Web Crypto。

~~~sh
node --test *.test.cjs
node lab/joint-build.cjs
python3 lab/joint-verify.py
node lab/test.cjs
python3 lab/focus-verify.py
node v13/test.cjs
node v12/test.cjs
python3 -m http.server 8080 --bind 127.0.0.1
~~~

首页展示逻辑在 workspace.js 和 workspace.css。records.js 核对摘要链、逐期归属和命中数。sync.cjs 从 classic.html 读取不变的原始开奖种子，自动归档任务继续生成 cloud.json。新增算法需在发布脚本和客户端校验中同步登记，避免增加首页版本菜单。

## 正式跟踪

[研究方法与复算说明](lab/README.md)

自第 2026145 期起，SSQ-A1 为各版分别锁定五注。仅使用开奖前留档进行正式版切换。V13 和 V14 均未在 2,724 期探索回放中超越 V9.5，维持原主方案 V9.4。阶段目标 60%，固定五注无法保证每期中奖。原 F96-1 和 S8.1 分开跟踪。

## V11 历史说明

[旧版工作台](https://sinper47.github.io/ssq-lab/classic.html#pick) · [V11 研究页](https://sinper47.github.io/ssq-lab/v11/) · [研究说明](research/v11/研究说明.md) · [早期样本逐期记录](research/v11/replication.csv)

原站入口、开奖同步程序和 F96-1 留档规则不变。V11 在独立目录内运行，每个方案每期固定五注。研究统计中奖期数，常规奖排除福运奖和临时派奖。

## 两段历史复核

| 区间 | 期数 | V9.5 | 高分切换 X1 | 净增期数 | 12 红 5 蓝完整保留 | 五注一等奖 |
|---|---:|---:|---:|---:|---:|---:|
| 2016147 至 2026144，原探索段 | 1,496 | 522 | 534 | +12 | 3 | 0 |
| 2008147 至 2016146，早期复核段 | 1,228 | 413 | 393 | −20 | 0 | 0 |

两段的中奖差异方向相反。X1 留作观察，不替代原主方案。早期样本参与过旧研究和模型历史积累，复核不具备独立前瞻的效力。完整保留表示 4,620 个候选组合中含有开奖号码。公平独立开奖时，五注不同整注的一等奖概率为 5 / 17,721,088。

## 本地使用

直接打开 `v11/index.html` 可查看快照。在线更新依赖原站的开奖档案。V11 独立封存了第 2026145 期，未修改原站自动任务。

完整复算使用 Node.js 20 以上和 Python 3.9 以上，不依赖额外包。建议完整克隆。仓库根目录运行以下命令。

```bash
node --test monitor.test.cjs study.test.cjs
bash research/v11/reproduce.sh
diff -qr research/v11/dist v11
```

复算脚本核对基线，重放 V10 对照和 V11 实验，验证早期样本，运行 999 次与 9,999 次置换、10 万次模拟和布局枚举，最后构建至 `research/v11/dist/`。若已有根站源码与基线不同，脚本将从本地 Git 历史读取 `9e89cd7`，不会回退工作区。研究使用冻结快照，日常更新的根目录 `cloud.json` 不参与固定历史统计。

- [O1 预设检验](research/v11/plan.json)、[X1 追加探索](research/v11/followup.json)、[C1 小范围筛查](research/v11/compress-plan.json)、[五注布局](research/v11/layout-plan.json)、[R1 早期复核](research/v11/replication-plan.json)
- [标准化出球顺序](research/v11/events.json) 每项依次为期号、六红顺序、蓝球、档案分歧标记。保留核验所需的结构数据和原始文件哈希，不收录第三方网页源码。
- [主段明细](v11/v11.csv)、[布局明细](v11/layout.csv)、[早期分年度汇总](research/v11/replication.json)、[早期复核明细](research/v11/replication.csv)

这些结果用于概率研究。历史命中和前瞻验证分开统计。

## 奖金与单红替换实验

每注按 2 元单倍计算。首页、开奖记录、复盘、号码核验、研究中心和 CSV 均展示税前常规奖，不含临时派奖与福运奖。正式、旧版、模拟与其他候选分别统计。没有留档时不算作未中。缺少浮动单注奖金时单独计数，保留已知部分，合计和差额留待核实。

[规则](https://www.zhcw.com/c/2026-01-29/557266.shtml)规定三至六等奖分别为 3,000、200、10、5 元。一、二等奖使用[各期数据](https://github.com/GuofengZ/lotto-trend/blob/main/data/ssq.json)。lab/prices.json 收录到第 2026145 期，以后由原同步任务保存到 cloud.json。价格档案来源 Git blob 为 2300da12e6d44e2609b70105036682de784901a4。3,542 期均已核验期号和七个开奖号码。两份资料的 2004080、2004113、2004114、2005017、2005064、2006050、2006084 期日期不同，沿用原站日期。无人中出时不把上限当成实际奖金。

[R1 规则](lab/upgrade-plan.json)与[逐期审计](lab/upgrade.csv)从 B1 五注出发，固定五个蓝球，依据 C1、C2 中红球对出现的次数只替换一个红球。2,724 期历史回放中 R1 命中 947 期，B1 命中 945 期，独中与失去分别为 7 和 5 期。常规奖金分别为 12,905 元、12,305 元，每套票面均为 27,240 元。两者均无一、二等奖。前段选择规则后，最后 360 期 R1 命中 121 期，比 B1 少 1 期。历史数据已重复探索，结果不支持断言未来中奖率或大奖概率提高。

从 2026146 期开始为 R1 新增独立的签名摘要链。正式方案与现有实验留档不变，按各自实际期数统计。R1 第一轮样本不足 180 期，不参加首轮升级。之后在共同的 180 期窗口与正式方案、V9.5 和 B1 比较。

~~~sh
node lab/upgrade-study.cjs
node lab/upgrade-replay.cjs --csv
python3 lab/upgrade-verify.py
node lab/price-data.cjs /path/to/ssq.json
~~~

## 整组选号实验 J3

[历史比较与理论覆盖](https://sinper47.github.io/ssq-lab/#compare) · [完整实验、留档和复算方法](lab/joint.md) · [可下载的逐期记录](lab/joint.csv)

固定五注，J3 以整组预测生成 30 个互异红球，使用 B1 的蓝球重新配对。2,724 期回放比 R1 多中 10 期，少 1 期同注至少五红，模拟常规奖金少 2,965 元。没有实中一、二等奖，历史优势尚未证实。自第 2026146 期独立观察，原有正式留档保持不变。
