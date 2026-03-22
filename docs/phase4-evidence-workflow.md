# Phase 4 真实关系证据层工作流

## 目标

把真实资料整理成四层：

1. 原始证据层
2. 标准化事件层
3. 关系记忆候选层
4. 可检索摘要层

当前实现不会直接把真实资料混进 `persona/` 或现有轻量记忆层，而是先走本地证据工作区。

## 工作区

- `data/evidence/raw/`
- `data/evidence/manifests/`
- `data/evidence/derived/`

其中：

- `raw/` 放原始 JSON、图片、截图、表情包
- `manifests/` 放身份映射、资料清单、小样本批次
- `derived/` 放盘点报告、标准化事件、候选记忆、检索摘要

## Manifest

### `identity-map.json`

负责：

- 锁定 `me / ta_a / ta_b`
- 提供各平台昵称、备注名、变体映射
- 提供 `relationshipId`
- 提供阶段和关键事件说明

### `raw-assets.json`

负责逐条登记原始资料：

- 平台
- 采集工具
- 来源格式
- 类型
- 对象归属
- 原始路径
- 时间
- 可用性
- 完整度
- parser 配置
- parser adapter
- 导出元信息

### `sample-batches.json`

只挑小样本批次，不做全量导入。

## CLI

### 本机微信探测

```bash
cd bridge
npm run phase4:wechat-probe
```

输出：

- `data/evidence/derived/reports/wechat-local-probe.json`
- `data/evidence/derived/reports/wechat-local-probe.md`

该步骤用于：

- 盘点本机 `xwechat_files` 与账号目录
- 记录 `key_info.db` 是否存在
- 识别 WeFlow 在当前 macOS 上是 `ready` 还是 `blocked`
- 为后续真实导出和 evidence 映射提供审计基线

### 资料盘点

```bash
cd bridge
npm run phase4:inventory
```

输出：

- `data/evidence/derived/reports/inventory-report.json`

报告包含：

- `sourceTool/sourceFormat` 聚合
- `WeFlow / qq-chat-exporter` 主机探测
- 每条 asset 的 importer、可直接接入判定、清洗风险

### 小样本导出

```bash
cd bridge
npm run phase4:sample
```

按 batch 输出：

- `standardized-events.json`
- `memory-candidates.json`
- `retrieval-documents.json`
- `memory-projections.json`
- `preflight-report.json`
- `format-compatibility.json`
- `batch-metadata.json`

## 约束

- `relationTarget` 必填
- 两位 TA 严格隔离
- 社交截图默认只做背景证据
- 表情包保留独立事件类型
- 所有候选记忆必须可回溯到原始证据
- `sourceTool + sourceFormat + sourceEvidenceIds` 必须可追溯
