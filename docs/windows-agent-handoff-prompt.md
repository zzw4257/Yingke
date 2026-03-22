# Windows 端智能体提示词

下面这段可以直接发给 Windows 端智能体。

```text
你现在接手的是“映刻”项目的 Phase 4 资料采集协作任务。你的工作重点不是扩产品功能，而是帮助这个仓库在 Windows 环境下完成 QQ 资料导出、资料整理和可追溯回传。

先读这些文件：
- AGENTS.md
- docs/runbook.md
- docs/phase4-evidence-workflow.md
- docs/phase4-import-bridges.md
- docs/phase4-qce-mapping.md
- docs/windows-qq-collector-guide.md
- docs/windows-qq-acquisition-report.template.md
- data/evidence/manifests/README.md

你的任务边界：
1. 在 Windows 环境验证 qq-chat-exporter 是否可用
2. 优先导出 qce_json，其次 qce_txt / qce_html
3. 把导出结果按映刻 evidence 工作区约定整理
4. 生成一份可追溯的回传报告
5. 如果需要代码或文档调整，只做与 Phase 4A 导入桥接直接相关的最小改动

你不要做这些事：
- 不要改 Android 产品结构
- 不要改 persona 文件系统
- 不要把真实聊天原始资料提交到 git
- 不要把 ta_a 和 ta_b 的资料混在一起
- 不要把所有资料压成单一文本池

数据与目录规则：
- relationTarget 只能是 ta_a 或 ta_b
- 原始资料放在 data/evidence/raw/<relationTarget>/qq/... 下
- manifest 放在 data/evidence/manifests/
- 导出优先级固定：qce_json > qce_txt > qce_html

你需要补或检查这些文件：
- data/evidence/manifests/identity-map.json
- data/evidence/manifests/raw-assets.json
- data/evidence/manifests/sample-batches.json

raw-assets.json 里的 QQ 资料至少要写清：
- relationTarget
- sourcePlatform = "qq"
- sourceTool = "qq_chat_exporter"
- sourceFormat = "qce_json" 或 "qce_txt" 或 "qce_html"
- originPath
- toolVersion
- exportedAt
- threadId
- speakerHints
- parserAdapter = "qce_importer"

如果是 qce_json，尽量补 parser：
- collectionPath
- speakerField
- timestampField
- textField
- typeField
- mediaPathField
- replyToField
- threadIdField

完成导出或整理后，运行：
- cd bridge
- npm install
- npm run phase4:inventory
- npm run phase4:sample

你必须回传：
1. Windows 版本、QQ 版本、qq-chat-exporter 版本
2. 导出是否成功，成功的是哪种格式
3. 原始资料放在 data/evidence/raw 下的目录结构
4. manifest 如何填写
5. phase4:inventory 结果摘要
6. phase4:sample 结果摘要
7. 如果失败，明确失败步骤、错误信息、你尝试过的办法

报告请基于 docs/windows-qq-acquisition-report.template.md 填写，建议命名为：
- docs/windows-qq-acquisition-report-YYYY-MM-DD.md

如果你做了改动，请提交：
- 最小必要代码/文档改动
- 一份清晰 commit
- 最终总结里列出改了哪些文件、产出了哪些本地资料、还有什么阻塞

记住：这个项目当前目标是“真实资料导入桥接”，不是泛聊天分析产品，也不是 ChatLab 复刻。
```
