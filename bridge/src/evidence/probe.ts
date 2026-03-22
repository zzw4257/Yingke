import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { execFileSync } from "node:child_process";
import type { AcquisitionProbeResult } from "./schemas.js";
import { acquisitionProbeResultSchema } from "./schemas.js";

function firstExisting(paths: string[]): string | undefined {
  return paths.find((candidate) => fs.existsSync(candidate));
}

function runCommand(file: string, args: string[]): {
  ok: boolean;
  output: string;
} {
  try {
    const stdout = execFileSync(file, args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return {
      ok: true,
      output: stdout.trim(),
    };
  } catch (error) {
    if (error instanceof Error && "stdout" in error && "stderr" in error) {
      const stdout = typeof error.stdout === "string" ? error.stdout : "";
      const stderr = typeof error.stderr === "string" ? error.stderr : "";
      return {
        ok: false,
        output: [stdout, stderr].filter(Boolean).join("\n").trim(),
      };
    }

    return {
      ok: false,
      output: error instanceof Error ? error.message : String(error),
    };
  }
}

function assessWeFlowPath(weFlowPath: string, hostPlatform: string): {
  status: "ready" | "blocked";
  notes: string[];
} {
  if (hostPlatform !== "darwin") {
    return {
      status: "ready",
      notes: ["已发现 WeFlow 安装路径，可优先验证 ChatLab JSON/JSONL 导出。"],
    };
  }

  const assessment = runCommand("/usr/sbin/spctl", [
    "--assess",
    "--type",
    "execute",
    "-vv",
    weFlowPath,
  ]);
  const codesign = runCommand("/usr/bin/codesign", [
    "-dv",
    "--verbose=2",
    weFlowPath,
  ]);
  const combined = [assessment.output, codesign.output].filter(Boolean).join("\n");
  const notes: string[] = [];

  if (
    combined.includes("rejected") ||
    combined.includes("adhoc signed") ||
    combined.includes("unknown certificate chain") ||
    combined.includes("no resources but signature indicates they must be present")
  ) {
    notes.push("WeFlow 已安装，但当前 macOS 运行策略会拦截这份应用，暂不适合作为直接导出主链。");
    if (assessment.output) {
      notes.push(`spctl: ${assessment.output.split(/\r?\n/)[0]}`);
    }
    if (codesign.output.includes("Signature=adhoc")) {
      notes.push("codesign: 当前包体为 adhoc 签名。");
    }
    return {
      status: "blocked",
      notes,
    };
  }

  notes.push("已发现 WeFlow 安装路径，可优先验证 ChatLab JSON/JSONL 导出。");
  return {
    status: "ready",
    notes,
  };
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
  const weFlowAssessment = weFlowPath
    ? assessWeFlowPath(weFlowPath, hostPlatform)
    : {
        status: "needs_install" as const,
        notes: ["当前未发现 WeFlow 安装路径；Phase 4 先按文件导出方式规划。"],
      };

  return [
    acquisitionProbeResultSchema.parse({
      sourceTool: "weflow",
      hostPlatform,
      hostArch,
      supportedOnHost: hostPlatform === "darwin" || hostPlatform === "win32" || hostPlatform === "linux",
      installed: Boolean(weFlowPath),
      status: weFlowAssessment.status,
      pathHint: weFlowPath,
      notes: weFlowAssessment.notes,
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
