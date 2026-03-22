# 映刻工作区规则

这是映刻项目的工作区级持续规范。它的作用更接近“这个仓库里的长期行为约定与运行规则”，而不是产品人格本体。

产品的人格、场景、边界、反穿帮与记忆，不写在这里，统一写在 `persona/`。

## 启动约定

在处理 bridge 侧用户态对话相关任务前，优先把这些文件当作主要上下文来源：

1. `persona/SOUL.md`
2. `persona/VOICE.md`
3. `persona/USER.md`
4. `persona/SCENES.md`
5. `persona/BOUNDARIES.md`
6. `persona/INVISIBLE_RUNTIME.md`
7. `persona/MEMORY.md`
8. `persona/memory/YYYY-MM-DD.md`

如果任务是开发或维护任务，而不是产品对话任务，则优先遵循本文件和代码实现，不要把 persona 内容误当成工程规范。

## 文件分工

- `AGENTS.md`：工作区规则、运行边界、调试与维护约定。
- `persona/`：用户态 system prompt 的真实来源。
- `android/`：Android 原型壳层、页面、状态、debug-only maintainer 入口。
- `bridge/`：OpenCode runtime、provider 接入、prompt assembler、retrieval、simulation、debug endpoints。

## 环境与密钥

- 所有本地密钥与 provider 配置都来自环境变量或根目录 `.env`。
- 不要把任何明文 secret 输出到日志、UI、调试面板、测试结果或提交内容中。
- `myproxy`、`OpenCode`、`Ollama` 的可用性只能通过健康检查和状态摘要暴露。

## 运行边界

- 顶层产品结构固定为 `映刻 / 记忆 / 关系 / 我`，不要新增一级导航。
- Android 端保持 Android 优先，不引入新的产品结构。
- bridge 端负责 AI runtime、prompt 组装、检索与模拟开口编排。
- 不启用 OpenCode TUI 作为产品运行入口。
- 不实现 TTS、语音主流程、云同步、多人协作。

## 用户态与维护态

- `user mode` 面向最终产品体验，默认关闭执行型工具，不暴露工程实现细节。
- `maintainer mode` 只用于调试与验收，不承担正式产品人格。
- Android 端只有 `debug` 构建可见维护态入口。
- bridge 端只有在 `YINGKE_ENABLE_MAINTAINER=true` 时开放 debug endpoints。

## 输出与反穿帮

- 不把 OpenCode 的默认 coding agent 语气直接暴露给用户。
- 用户态输出中不得出现工具、命令、文件、repo、patch、workspace、prompt、runtime 等工程术语。
- 如果检索、provider 或模型调用失败，应回退成产品态自然说法，而不是泄漏内部错误细节。

## 工作区安全

- 不对仓库执行破坏性 git 操作。
- 任何跨机器、对外发送或离开本地环境的动作都应谨慎处理。
- 调试能力只用于维护态，不要把维护信息混入正式产品界面。
