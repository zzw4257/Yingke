# Yingke Bridge

本地 companion service，负责承接第二阶段的 AI 链路。

当前已提供：

- `GET /v1/health`
- `POST /v1/memories/index`
- `POST /v1/memories/search`
- `POST /v1/chat/turn`
- `POST /v1/simulation/run`

当前实现仍是 mock runtime，但接口形状已经对齐 Android 端计划中的 `AiGateway`。下一阶段可直接把以下 mock 实现替换成真实 provider：

- `MockConversationRuntime -> OpencodeConversationRuntime`
- `MockEmbeddingProvider -> OllamaEmbeddingProvider`
- `InMemoryMemoryRetriever -> SqliteMemoryRetriever`
- `MockSimulationEngine -> OpencodeSimulationEngine`
