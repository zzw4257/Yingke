import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import type { AcquisitionProbeResult } from "./schemas.js";
import { acquisitionProbeResultSchema } from "./schemas.js";

function firstExisting(paths: string[]): string | undefined {
  return paths.find((candidate) => fs.existsSync(candidate));
}

export function probeAcquisitionTools(repoRoot: string): AcquisitionProbeResult[] {
  const hostPlatform = process.platform;
  const hostArch = process.arch;
  const weFlowPath = firstExisting([
    process.env.WEFLOW_APP_PATH ?? "",
    "/Applications/WeFlow.app",
    path.join(repoRoot, "tools/WeFlow.app"),
  ].filter(Boolean));
  const qcePath = firstExisting([
    process.env.QQ_CHAT_EXPORTER_PATH ?? "",
    path.join(repoRoot, "tools/qq-chat-exporter"),
  ].filter(Boolean));

  return [
    acquisitionProbeResultSchema.parse({
      sourceTool: "weflow",
      hostPlatform,
      hostArch,
      supportedOnHost: hostPlatform === "darwin" || hostPlatform === "win32" || hostPlatform === "linux",
      installed: Boolean(weFlowPath),
      status: weFlowPath ? "ready" : "needs_install",
      pathHint: weFlowPath,
      notes: weFlowPath
        ? ["已发现 WeFlow 安装路径，可优先验证 ChatLab JSON/JSONL 导出。"]
        : ["当前未发现 WeFlow 安装路径；Phase 4 先按文件导出方式规划。"],
    }),
    acquisitionProbeResultSchema.parse({
      sourceTool: "qq_chat_exporter",
      hostPlatform,
      hostArch,
      supportedOnHost: hostPlatform !== "darwin",
      installed: Boolean(qcePath),
      status: hostPlatform === "darwin" ? "unsupported" : qcePath ? "ready" : "needs_install",
      pathHint: qcePath,
      notes: hostPlatform === "darwin"
        ? ["当前默认视为 macOS 不支持，Phase 4 只保留导入契约和 fixture 验证。"]
        : qcePath
          ? ["已发现 qq-chat-exporter 路径，可在辅助环境导出后回流本机 evidence 工作区。"]
          : ["当前未发现 qq-chat-exporter 路径，后续可在 Windows/Linux 辅助环境验证。"],
    }),
  ];
}
