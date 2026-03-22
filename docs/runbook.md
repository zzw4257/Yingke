# 运行说明

## Android

```bash
cd android
./gradlew :app:assembleDebug
```

当前已验证：

- Gradle wrapper 已生成
- `:app:assembleDebug` 可成功完成
- APK 输出路径：`android/app/build/outputs/apk/debug/app-debug.apk`

## Bridge

```bash
cd bridge
npm install
npm run dev
```

本地默认监听：

- `http://127.0.0.1:8787/v1/health`

已验证接口：

- `GET /v1/health`
- `POST /v1/memories/index`
- `POST /v1/chat/turn`
- `POST /v1/simulation/run`

## Phase 4 资料工作流

### 1. 准备本地证据资料

把真实资料放到：

- `data/evidence/raw/...`

再基于模板创建本地 manifest：

- `data/evidence/manifests/identity-map.json`
- `data/evidence/manifests/raw-assets.json`
- `data/evidence/manifests/sample-batches.json`

### 2. 生成资料盘点报告

```bash
cd bridge
npm run phase4:inventory
```

输出：

- `data/evidence/derived/reports/inventory-report.json`

### 2.5. 先做本机微信资料探测

```bash
cd bridge
npm run phase4:wechat-probe
```

输出：

- `data/evidence/derived/reports/wechat-local-probe.json`
- `data/evidence/derived/reports/wechat-local-probe.md`

用于：

- 识别本机 `xwechat_files` 是否存在
- 枚举账号目录、关键 DB 与 `key_info.db`
- 标记 WeFlow 当前是 `ready` 还是 `blocked`

### 3. 跑小样本标准化与候选导出

```bash
cd bridge
npm run phase4:sample
```

输出：

- `data/evidence/derived/<relationTarget>/<batchId>/standardized-events.json`
- `data/evidence/derived/<relationTarget>/<batchId>/memory-candidates.json`
- `data/evidence/derived/<relationTarget>/<batchId>/retrieval-documents.json`
- `data/evidence/derived/<relationTarget>/<batchId>/memory-projections.json`

## Phase 4A 采集工具与协作

### WeFlow macOS 安装与验证

微信主采集工具固定为 `WeFlow`，本地优先走文件导出：

1. 安装到 `/Applications/WeFlow.app`
2. 首选导出 `ChatLab JSON/JSONL`
3. 次选导出 `WeFlow 原始 JSON`
4. 暂不把 WeFlow HTTP API 当正式采集主链

安装完成后可再次执行：

```bash
cd bridge
npm run phase4:inventory
```

期望在盘点报告的 acquisition probe 中看到：

- `weflow.status = ready`

### Windows 侧 QQ 导出协作

QQ 资料获取当前固定走“Windows/Linux 辅助环境导出，再回流本地 evidence 工作区”的路线。

请先阅读：

- `docs/windows-qq-collector-guide.md`
- `docs/phase4-qce-mapping.md`
- `docs/phase4-import-bridges.md`

Windows 侧默认优先导出：

1. `qce_json`
2. `qce_txt`
3. `qce_html`

导出后：

- 私密原始文件先放本地 `data/evidence/raw/<relationTarget>/qq/...`
- 基于模板补 `data/evidence/manifests/*.json`
- 跑 `npm run phase4:inventory` 与 `npm run phase4:sample`
- 按 `docs/windows-qq-acquisition-report.template.md` 提交一份可追溯报告

## 第二阶段替换点

- Android：在 `core/network/AiGateway.kt` 上把 fake/本地调用替换成真实 `BridgeAiGateway`
- Bridge：把 mock runtime / embedding / simulation engine 替换成真实 `opencode core + OpenAI GPT-5.4 + Ollama`
