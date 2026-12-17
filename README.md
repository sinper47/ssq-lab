# 双色球预测研究工作台

[当前正式版与自动升级](https://sinper47.github.io/ssq-lab/lab/) · [V14 研究与复算](lab/README.md) · [V13 研究页](https://sinper47.github.io/ssq-lab/v13/) · [V12 研究页](https://sinper47.github.io/ssq-lab/v12/)

自第 2026145 期起，SSQ-A1 为各版分别锁定五注。仅使用开奖前留档进行正式版切换。V13 和 V14 均未在 2,724 期探索回放中超越 V9.5，维持原主方案 V9.4。阶段目标 60%，固定五注无法保证每期中奖。原 F96-1 和 S8.1 分开跟踪。

## V11 历史说明

[原工作台](https://sinper47.github.io/ssq-lab/#pick) · [V11 研究页](https://sinper47.github.io/ssq-lab/v11/) · [研究说明](research/v11/研究说明.md) · [早期样本逐期记录](research/v11/replication.csv)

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
