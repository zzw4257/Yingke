# Windows 侧 QQ 资料采集与回交流程

这份文档是给 Windows 侧智能体或协作者的最小交接说明。目标很单一：

- 帮映刻项目获取 `qq-chat-exporter` 导出的 QQ 资料
- 按映刻的 evidence contract 做本地整理
- 回传足够继续联调的结果，而不是在 Windows 端扩产品功能

## 你需要先理解的项目背景

- 映刻不是 ChatLab，也不是泛聊天分析平台。
- 当前 Phase 4A 的核心，是把真实资料导入映刻自己的 evidence schema。
- `ChatLab` 只是导入桥接层。
- `qq-chat-exporter` 只承担 QQ 数据导出，不是产品运行时依赖。
- 两位对象 `ta_a` 与 `ta_b` 必须严格隔离，不能混池。

建议你在动手前先看这几个文件：

- `AGENTS.md`
- `docs/phase4-import-bridges.md`
- `docs/phase4-qce-mapping.md`
- `docs/phase4-evidence-workflow.md`
- `data/evidence/manifests/README.md`

## 你的任务边界

你这轮只需要完成 4 件事：

1. 在 Windows 环境验证 `qq-chat-exporter` 可否工作
2. 导出一批 QQ 样本资料，优先 `qce_json`
3. 按映刻 evidence 目录与 manifest 约定整理
4. 提交一份可追溯的回传报告

不要做这些事：

- 不要改 Android 产品结构
- 不要改 persona 文件系统
- 不要把 QQ 原始资料混进 `persona/`
- 不要把所有资料直接压成一个文本池
- 不要把真实私密原始导出直接提交到 git，除非上游明确允许

## 推荐导出优先级

固定优先级：

1. `qce_json`
2. `qce_txt`
3. `qce_html`

说明：

- `qce_json` 最适合直接进入映刻的 `QceImportAdapter`
- `qce_txt / qce_html` 只能当低优先级兜底，结构信息会更弱

## 建议工作流

### 1. 获取仓库并安装依赖

```bash
git clone <仓库地址>
cd <仓库目录>
cd bridge
npm install
```

### 2. 准备 QQ 导出

请记录这些环境信息：

- Windows 版本
- QQ 版本
- `qq-chat-exporter` 版本
- 使用的是 NapCat 还是其它依赖形态
- 是否需要额外权限或兼容设置

### 3. 导出后按目录放置

本地建议目录：

- `data/evidence/raw/ta_a/qq/...`
- `data/evidence/raw/ta_b/qq/...`

如果本轮只做一个对象，也必须明确标成 `ta_a` 或 `ta_b`，不要写成通用目录。

### 4. 按模板补 manifest

从这些模板复制本地实际文件：

- `data/evidence/manifests/identity-map.template.json`
- `data/evidence/manifests/raw-assets.template.json`
- `data/evidence/manifests/sample-batches.template.json`

生成：

- `data/evidence/manifests/identity-map.json`
- `data/evidence/manifests/raw-assets.json`
- `data/evidence/manifests/sample-batches.json`

QQ 相关 asset 至少要补这些字段：

- `relationTarget`
- `sourcePlatform = "qq"`
- `sourceTool = "qq_chat_exporter"`
- `sourceFormat = "qce_json" | "qce_txt" | "qce_html"`
- `originPath`
- `toolVersion`
- `exportedAt`
- `speakerHints`
- `threadId`
- `parserAdapter = "qce_importer"`

如果是 `qce_json`，请尽量补 parser 映射：

- `collectionPath`
- `speakerField`
- `timestampField`
- `textField`
- `typeField`
- `mediaPathField`
- `replyToField`
- `threadIdField`

### 5. 跑本地盘点与小样本

```bash
cd bridge
npm run phase4:inventory
npm run phase4:sample
```

重点关注：

- `inventory-report.json` 中对 `qq_chat_exporter` 的 probe 与 asset 归类
- `preflight-report.json`
- `format-compatibility.json`
- `batch-metadata.json`
- `standardized-events.json`

### 6. 回传结果

必须提交一份报告，建议命名：

- `docs/windows-qq-acquisition-report-YYYY-MM-DD.md`

请基于：

- `docs/windows-qq-acquisition-report.template.md`

填写。

## 你必须回传的内容

必须回传：

- 环境信息
- 导出工具与版本
- 导出格式与文件清单
- 成功/失败结论
- 遇到的问题与日志摘要
- 你放入 `data/evidence/raw/...` 的目录结构说明
- manifest 的关键字段填写方式
- `phase4:inventory` 与 `phase4:sample` 的结果摘要
- 若失败，失败发生在哪一步

建议回传：

- 一份脱敏后的目录树
- 一份脱敏后的 `raw-assets.json` 样例片段
- 一份脱敏后的错误截图或日志摘录

默认不要直接提交：

- 全量真实私密聊天导出
- 无脱敏的大量截图
- 无必要的大体积媒体文件

如果需要把真实资料交回上游，请先放在被 `.gitignore` 忽略的本地路径，再通过人工方式回传。

## 最小成功标准

这轮不要求你把 QQ 整链全打通，但至少要拿回这些结论之一：

- `qce_json` 成功导出，并能进入映刻 sample pipeline
- `qce_json` 无法导出，但已经明确卡点、依赖和替代路径
- 只能导出 `qce_txt / qce_html`，并说明信息损失点

## 成功后建议附带的提交

如果你在 Windows 端补了这些内容，建议一并提交：

- `docs/windows-qq-acquisition-report-YYYY-MM-DD.md`
- 必要的导入映射文档修正
- 如果确实发现字段差异，补对应 fixture 或文档说明

不要顺手提交与本任务无关的大改动。
