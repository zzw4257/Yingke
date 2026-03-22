# Phase 4A 采集工具与导入桥接

## 固定角色

- `WeFlow`
  - 作为微信主采集工具
  - Phase 4 优先消费文件导出，而不是实时 HTTP API
  - 导出优先级：`ChatLab JSON/JSONL > WeFlow 原始 JSON > HTML/TXT`
- `qq-chat-exporter`
  - 本阶段不作为 macOS 主路径
  - 只保留 `qce_json / qce_txt / qce_html` 的导入契约与 fixture 验证
- `ChatLab`
  - 只作为导入桥接层和数据处理参考
  - 不替代映刻 evidence schema

## 导入器

- `ChatLabImportAdapter`
  - 处理：`weflow_chatlab_json / weflow_chatlab_jsonl / chatlab_json / chatlab_jsonl`
- `WeFlowRawImportAdapter`
  - 处理：`weflow_raw_json`
- `QceImportAdapter`
  - 处理：`qce_json / qce_txt / qce_html`
- `ManualAssetImportAdapter`
  - 处理手工图片、截图、文本等非结构化资料

## CLI 输出

### 盘点

`npm run phase4:inventory`

新增关注：

- `sourceTool`
- `sourceFormat`
- 当前主机对 `WeFlow / qq-chat-exporter` 的采集探测
- 每条 asset 会走哪个 importer

### 小样本

`npm run phase4:sample`

每个 batch 额外输出：

- `preflight-report.json`
- `format-compatibility.json`
- `batch-metadata.json`

## 原则

- `ChatLab` 只是 source format，不是内部主 schema
- `relationTarget` 继续强制必填
- `sourceTool + sourceFormat + sourceEvidenceIds` 必须可追溯
- QQ 即便本机采集不通，也不能阻塞微信主链

## 协作补充

- macOS 本机优先安装并验证 `WeFlow`
- Windows 侧 QQ 导出协作说明见 `docs/windows-qq-collector-guide.md`
- Windows 侧回传统一使用 `docs/windows-qq-acquisition-report.template.md`
