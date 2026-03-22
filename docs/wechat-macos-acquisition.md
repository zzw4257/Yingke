# 微信 macOS 采集说明

## 当前定位

- 微信主资料仍优先走 `WeFlow -> ChatLab JSON/JSONL -> evidence`
- 在导出前，先执行本机探测，确认：
  - `xwechat_files` 是否存在
  - 账号目录和关键 DB 是否可见
  - `key_info.db` 是否存在
  - WeFlow 在当前 macOS 上是 `ready` 还是 `blocked`

## 推荐命令

```bash
cd bridge
npm run phase4:wechat-probe
```

输出：

- `data/evidence/derived/reports/wechat-local-probe.json`
- `data/evidence/derived/reports/wechat-local-probe.md`

## 当前已知判断规则

- `ready`
  - 已发现 WeFlow 安装路径
  - 本机运行策略未明显拒绝这份应用
- `blocked`
  - 已安装，但被当前 macOS 运行策略拦截
  - 常见表现：
    - `spctl` 拒绝执行
    - 日志出现 `AppleMobileFileIntegrityError`
    - WeFlow 刚启动就退出

## 后续接入

真实导出文件拿到后，优先放到：

- `data/evidence/raw/ta_a/wechat/`
- `data/evidence/raw/ta_b/wechat/`

然后补：

- `data/evidence/manifests/raw-assets.json`
- `data/evidence/manifests/sample-batches.json`

再运行：

```bash
cd bridge
npm run phase4:inventory
npm run phase4:sample
```
