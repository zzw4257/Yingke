import fs from "node:fs";
import fsPromises from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { readConfig } from "../server/config.js";
import { ensureDir, writeJson } from "./workspace.js";
import { probeAcquisitionTools } from "./probe.js";

interface LocalFileSummary {
  path: string;
  sizeBytes: number;
  modifiedAt: string;
}

interface KeyInfoSummary {
  wxid: string;
  keyInfoPath: string;
  rowCount: number;
  modifiedAt: string;
}

interface WeChatAccountSummary {
  accountDirName: string;
  accountDirPath: string;
  baseWxid: string;
  approxSizeBytes?: number;
  dbStoragePath?: string;
  messageDbFiles: LocalFileSummary[];
  contactDb?: LocalFileSummary;
  sessionDb?: LocalFileSummary;
  snsDb?: LocalFileSummary;
  emoticonDb?: LocalFileSummary;
  keyInfo?: KeyInfoSummary;
}

interface WeFlowLaunchCheck {
  attempted: boolean;
  observed: "launchable" | "quits_immediately" | "blocked" | "unknown" | "not_attempted";
  notes: string[];
}

interface WeChatLocalProbeReport {
  generatedAt: string;
  hostPlatform: string;
  hostArch: string;
  sipStatus: "enabled" | "disabled" | "unknown";
  wechatContainerPath: string;
  xwechatFilesPath: string;
  xwechatFilesPresent: boolean;
  totalXwechatFilesBytes?: number;
  detectedAccounts: WeChatAccountSummary[];
  loginKeyInfos: KeyInfoSummary[];
  acquisitionProbe: ReturnType<typeof probeAcquisitionTools>[number] | undefined;
  weflowLaunchCheck: WeFlowLaunchCheck;
  risks: string[];
  recommendations: string[];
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

function toIso(date: Date): string {
  return date.toISOString();
}

function summarizeFile(filePath: string): LocalFileSummary | undefined {
  try {
    const stat = fs.statSync(filePath);
    return {
      path: filePath,
      sizeBytes: stat.size,
      modifiedAt: toIso(stat.mtime),
    };
  } catch {
    return undefined;
  }
}

function parseBaseWxid(accountDirName: string): string {
  const match = accountDirName.match(/^(wxid_[^_]+)/i);
  return match ? match[1] : accountDirName;
}

function duBytes(targetPath: string): number | undefined {
  const result = runCommand("/usr/bin/du", ["-sk", targetPath]);
  if (!result.ok || !result.output) {
    return undefined;
  }
  const raw = result.output.trim().split(/\s+/)[0];
  const kilobytes = Number(raw);
  return Number.isFinite(kilobytes) ? kilobytes * 1024 : undefined;
}

function readKeyInfoSummary(keyInfoPath: string, wxid: string): KeyInfoSummary | undefined {
  const fileSummary = summarizeFile(keyInfoPath);
  if (!fileSummary) {
    return undefined;
  }

  const query = runCommand("/usr/bin/sqlite3", [
    keyInfoPath,
    "select count(*) from LoginKeyInfoTable;",
  ]);
  const rowCount = Number(query.output.trim());

  return {
    wxid,
    keyInfoPath,
    rowCount: Number.isFinite(rowCount) ? rowCount : -1,
    modifiedAt: fileSummary.modifiedAt,
  };
}

function collectMessageDbs(messageDir: string): LocalFileSummary[] {
  if (!fs.existsSync(messageDir)) {
    return [];
  }

  return fs.readdirSync(messageDir)
    .filter((entry) => /^message_\d+\.db$/i.test(entry))
    .map((entry) => summarizeFile(path.join(messageDir, entry)))
    .filter((item): item is LocalFileSummary => Boolean(item))
    .sort((left, right) => left.path.localeCompare(right.path));
}

function detectSipStatus(): "enabled" | "disabled" | "unknown" {
  const result = runCommand("/usr/bin/csrutil", ["status"]);
  const lower = result.output.toLowerCase();
  if (lower.includes("enabled")) {
    return "enabled";
  }
  if (lower.includes("disabled")) {
    return "disabled";
  }
  return "unknown";
}

async function probeWeFlowLaunch(appPath: string | undefined): Promise<WeFlowLaunchCheck> {
  if (!appPath || !fs.existsSync(appPath) || process.platform !== "darwin") {
    return {
      attempted: false,
      observed: "not_attempted",
      notes: ["当前未执行 WeFlow 启动探测。"],
    };
  }

  runCommand("/usr/bin/open", [appPath]);
  await new Promise((resolve) => setTimeout(resolve, 2500));

  const logResult = runCommand("/usr/bin/log", [
    "show",
    "--last",
    "3m",
    "--style",
    "compact",
    "--predicate",
    "processImagePath CONTAINS[cd] \"WeFlow.app\" OR process == \"WeFlow\" OR eventMessage CONTAINS[cd] \"WeFlow\"",
  ]);
  const lines = logResult.output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const highlights = lines
    .filter((line) =>
      line.includes("WeFlow") ||
      line.includes("AppleMobileFileIntegrityError") ||
      line.includes("adhoc signed") ||
      line.includes("service inactive"),
    )
    .slice(-8);
  const combined = highlights.join("\n");

  if (combined.includes("AppleMobileFileIntegrityError") || combined.includes("adhoc signed")) {
    return {
      attempted: true,
      observed: "blocked",
      notes: highlights.length > 0
        ? highlights
        : ["日志显示 WeFlow 被 AMFI / Gatekeeper 拦截。"],
    };
  }

  if (combined.includes("service inactive: application.com.WeFlow.app")) {
    return {
      attempted: true,
      observed: "quits_immediately",
      notes: highlights.length > 0
        ? highlights
        : ["WeFlow 已尝试启动，但很快退出。"],
    };
  }

  if (
    combined.includes("AppExit") ||
    combined.includes("applicationQuit") ||
    combined.includes("service inactive: application.com.WeFlow.app")
  ) {
    return {
      attempted: true,
      observed: "quits_immediately",
      notes: highlights.length > 0
        ? highlights
        : ["WeFlow 已尝试启动，但在当前主机上会立刻退出。"],
    };
  }

  const processCheck = runCommand("/usr/bin/pgrep", [
    "-fl",
    "/Applications/WeFlow.app/Contents/MacOS/WeFlow",
  ]);
  if (processCheck.ok && processCheck.output.trim()) {
    return {
      attempted: true,
      observed: "launchable",
      notes: ["已观察到 WeFlow 主进程存活。"],
    };
  }

  return {
    attempted: true,
    observed: "unknown",
    notes: highlights.length > 0
      ? highlights
      : ["未从日志中提取到明确的 WeFlow 启动结论。"],
  };
}

function renderMarkdown(report: WeChatLocalProbeReport): string {
  const lines: string[] = [];
  lines.push("# 微信本机采集探测");
  lines.push("");
  lines.push(`- 生成时间：${report.generatedAt}`);
  lines.push(`- 主机：${report.hostPlatform}/${report.hostArch}`);
  lines.push(`- SIP：${report.sipStatus}`);
  lines.push(`- 微信容器：${report.wechatContainerPath}`);
  lines.push(`- xwechat_files：${report.xwechatFilesPresent ? "已发现" : "未发现"}`);
  if (typeof report.totalXwechatFilesBytes === "number") {
    lines.push(`- xwechat_files 近似大小：${report.totalXwechatFilesBytes}`);
  }
  if (report.acquisitionProbe) {
    lines.push(`- WeFlow 探测状态：${report.acquisitionProbe.status}`);
  }
  lines.push("");
  lines.push("## 账号目录");
  lines.push("");

  if (report.detectedAccounts.length === 0) {
    lines.push("- 未发现可用账号目录。");
  } else {
    for (const account of report.detectedAccounts) {
      lines.push(`- ${account.accountDirName}`);
      lines.push(`  - baseWxid: ${account.baseWxid}`);
      lines.push(`  - message db 数量: ${account.messageDbFiles.length}`);
      if (account.contactDb) {
        lines.push(`  - contact.db: ${account.contactDb.path}`);
      }
      if (account.sessionDb) {
        lines.push(`  - session.db: ${account.sessionDb.path}`);
      }
      if (account.snsDb) {
        lines.push(`  - sns.db: ${account.snsDb.path}`);
      }
      if (account.emoticonDb) {
        lines.push(`  - emoticon.db: ${account.emoticonDb.path}`);
      }
      if (account.keyInfo) {
        lines.push(`  - key_info: ${account.keyInfo.keyInfoPath} (rows=${account.keyInfo.rowCount})`);
      }
    }
  }

  lines.push("");
  lines.push("## WeFlow 启动探测");
  lines.push("");
  lines.push(`- 启动观测：${report.weflowLaunchCheck.observed}`);
  for (const note of report.weflowLaunchCheck.notes) {
    lines.push(`- ${note}`);
  }

  lines.push("");
  lines.push("## 风险");
  lines.push("");
  for (const risk of report.risks) {
    lines.push(`- ${risk}`);
  }

  lines.push("");
  lines.push("## 建议");
  lines.push("");
  for (const recommendation of report.recommendations) {
    lines.push(`- ${recommendation}`);
  }

  return `${lines.join("\n")}\n`;
}

async function buildReport(): Promise<WeChatLocalProbeReport> {
  const config = readConfig();
  const wechatContainerPath = path.join(
    os.homedir(),
    "Library/Containers/com.tencent.xWeChat",
  );
  const xwechatFilesPath = path.join(
    wechatContainerPath,
    "Data/Documents/xwechat_files",
  );
  const xwechatFilesPresent = fs.existsSync(xwechatFilesPath);
  const acquisitionProbe = probeAcquisitionTools(config.repoRoot)
    .find((probe) => probe.sourceTool === "weflow");
  const loginKeyInfos: KeyInfoSummary[] = [];
  const detectedAccounts: WeChatAccountSummary[] = [];

  if (xwechatFilesPresent) {
    const loginRoot = path.join(xwechatFilesPath, "all_users/login");
    if (fs.existsSync(loginRoot)) {
      for (const wxid of fs.readdirSync(loginRoot)) {
        const keyInfoPath = path.join(loginRoot, wxid, "key_info.db");
        const keyInfo = readKeyInfoSummary(keyInfoPath, wxid);
        if (keyInfo) {
          loginKeyInfos.push(keyInfo);
        }
      }
    }

    for (const entry of fs.readdirSync(xwechatFilesPath, { withFileTypes: true })) {
      if (!entry.isDirectory() || !entry.name.startsWith("wxid_")) {
        continue;
      }

      const accountDirPath = path.join(xwechatFilesPath, entry.name);
      const dbStoragePath = path.join(accountDirPath, "db_storage");
      const messageDir = path.join(dbStoragePath, "message");
      const baseWxid = parseBaseWxid(entry.name);
      const detected = {
        accountDirName: entry.name,
        accountDirPath,
        baseWxid,
        approxSizeBytes: duBytes(accountDirPath),
        dbStoragePath: fs.existsSync(dbStoragePath) ? dbStoragePath : undefined,
        messageDbFiles: collectMessageDbs(messageDir),
        contactDb: summarizeFile(path.join(dbStoragePath, "contact/contact.db")),
        sessionDb: summarizeFile(path.join(dbStoragePath, "session/session.db")),
        snsDb: summarizeFile(path.join(dbStoragePath, "sns/sns.db")),
        emoticonDb: summarizeFile(path.join(dbStoragePath, "emoticon/emoticon.db")),
        keyInfo: loginKeyInfos.find((item) => item.wxid === baseWxid),
      } satisfies WeChatAccountSummary;

      detectedAccounts.push(detected);
    }
  }

  const weflowLaunchCheck = await probeWeFlowLaunch(acquisitionProbe?.pathHint);
  const risks: string[] = [];
  const recommendations: string[] = [];

  if (!xwechatFilesPresent) {
    risks.push("当前未发现 xwechat_files，无法继续本机微信资料盘点。");
  }
  if (detectedAccounts.length === 0) {
    risks.push("未发现可用的微信账号目录，后续无法映射到导出链。");
  }
  if (loginKeyInfos.length === 0) {
    risks.push("未发现 key_info.db，后续 key 获取与导出会缺少关键索引。");
  }
  if (acquisitionProbe?.status === "blocked") {
    risks.push("WeFlow 已安装但被当前 macOS 运行策略拦截，暂时不能直接作为 GUI 导出入口。");
    recommendations.push("优先保留当前原始库路径和 key_info 线索；后续可改走可运行的 WeFlow 构建或其它同构导出路径。");
  }
  if (weflowLaunchCheck.observed === "blocked" || weflowLaunchCheck.observed === "quits_immediately") {
    risks.push("WeFlow 启动后无法稳定存活，当前机器上不能直接跑微信导出。");
  }
  if (detectSipStatus() === "enabled") {
    recommendations.push("保持 SIP 状态记录；若后续需要验证某些低层 key 获取路径，要单独评估是否值得调整系统策略。");
  }
  if (detectedAccounts.length > 0) {
    recommendations.push("优先以已发现的 wxid 账号目录为准，后续拿到导出文件后再映射到 ta_a / ta_b 的 evidence 池。");
    recommendations.push("真实导出文件建议优先落到 data/evidence/raw/<relationTarget>/wechat/ 下，再补 raw-assets.json 与 sample-batches.json。");
  }

  return {
    generatedAt: new Date().toISOString(),
    hostPlatform: process.platform,
    hostArch: process.arch,
    sipStatus: detectSipStatus(),
    wechatContainerPath,
    xwechatFilesPath,
    xwechatFilesPresent,
    totalXwechatFilesBytes: xwechatFilesPresent ? duBytes(xwechatFilesPath) : undefined,
    detectedAccounts,
    loginKeyInfos,
    acquisitionProbe,
    weflowLaunchCheck,
    risks,
    recommendations,
  };
}

async function main(): Promise<void> {
  const config = readConfig();
  const report = await buildReport();
  const targetDir = path.join(config.evidenceDerivedDir, "reports");
  const jsonPath = path.join(targetDir, "wechat-local-probe.json");
  const markdownPath = path.join(targetDir, "wechat-local-probe.md");

  await ensureDir(targetDir);
  await Promise.all([
    writeJson(jsonPath, report),
    fsPromises.writeFile(markdownPath, renderMarkdown(report), "utf8"),
  ]);

  console.log(`微信账号目录: ${report.detectedAccounts.length}`);
  console.log(`key_info 数量: ${report.loginKeyInfos.length}`);
  console.log(`WeFlow 状态: ${report.acquisitionProbe?.status ?? "unknown"}`);
  console.log(`WeFlow 启动观测: ${report.weflowLaunchCheck.observed}`);
  console.log(`报告已写入: ${jsonPath}`);
  console.log(`摘要已写入: ${markdownPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
