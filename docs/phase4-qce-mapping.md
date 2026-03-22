# qq-chat-exporter 导入映射说明

## 本阶段定位

`qq-chat-exporter` 在 Phase 4A 中只承担：

- 导入契约定义
- fixture 验证
- 辅助环境导出后的回流入口

不承担：

- macOS 本机采集主路径
- 正式产品能力

## 支持的 sourceFormat

- `qce_json`
- `qce_txt`
- `qce_html`

优先级：

1. `qce_json`
2. `qce_txt`
3. `qce_html`

## qce_json 最低映射要求

导入时至少要能提供这些语义字段：

- 消息集合
- 说话人
- 时间戳
- 文本内容
- 消息类型
- 媒体路径
- replyTo
- threadId

在 manifest 中通过 `parser` 字段映射：

- `collectionPath`
- `speakerField`
- `timestampField`
- `textField`
- `typeField`
- `mediaPathField`
- `replyToField`
- `threadIdField`

## qce_txt / qce_html 策略

- 只做低优先级兜底导入
- 结构信息弱，不强求完整 thread linkage
- `qce_html` 先 strip HTML，再落成单事件或弱结构事件
- 推荐始终优先提供 `qce_json`

## 风险

- macOS 本机不作为可用前提
- txt/html 导入会损失说话人和回复结构
- 零散 QQ 资料默认降权，不应与微信主链同权
