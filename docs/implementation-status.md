# 映刻实现状态

当前仓库已新增两部分内容：

- `android/`：Android 原型工程骨架，优先覆盖 Phase 1 的壳层、导航、共享组件、假数据页面与状态页。
- `bridge/`：本地 companion service 的 TypeScript skeleton，先提供 HTTP 合同、provider abstraction 与 mock 实现，为 Phase 2 的真实 AI 接入做准备。

当前进展已推进到 Phase 4 起始准备：

- Phase 1：Android 壳层、导航、组件、状态页已落地
- Phase 2：`opencode core + myproxy + gpt-5.4 + Ollama` 主链、双模式、反穿帮已接通
- Phase 3：Android 联调、检索优化、eval、素材 ingest、观测已收口
- Phase 4：新增“真实关系证据层”骨架，包括本地证据工作区、manifest 模板、资料盘点 CLI、小样本导出 CLI 与四层 derived 输出约定
- Phase 4A：已固定 `WeFlow -> 微信主采集`、`qq-chat-exporter -> Windows/Linux 辅助导出`、`ChatLab -> 导入桥接层` 的角色，并补齐 Windows 侧 QQ 采集交接文档

当前 Phase 4 还没有导入真实资料；接下来需要先提供身份映射与原始资料 manifest，再跑盘点和小样本验证。
