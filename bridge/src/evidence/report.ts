import fs from "node:fs/promises";
import path from "node:path";
import type { EvidenceWorkspace } from "./workspace.js";
import { computeFileChecksum, resolveEvidencePath } from "./workspace.js";
import type {
  AcquisitionProbeResult,
  ParserAdapter,
  RawEvidenceAsset,
  RelationTarget,
  SourceFormat,
  SourcePlatform,
  SourceTool,
  SourceType,
} from "./schemas.js";
import { buildCompatibilityReport, resolveImporter, runPreflight } from "./importers/index.js";
import { probeAcquisitionTools } from "./probe.js";

export interface AssetInspection {
  evidenceId: string;
  relationTarget: RelationTarget;
  sourcePlatform: SourcePlatform;
  sourceTool: SourceTool;
  sourceFormat: SourceFormat;
  sourceType: SourceType;
  importer: ParserAdapter;
  resolvedPath: string;
  fileExists: boolean;
  fileSizeBytes?: number;
  checksum?: string;
  timestamp: string;
  timestampGranularity: string;
  timestampSource: string;
  completeness: string;
  availability: string;
  directIngestReady: boolean;
  needsCleaning: boolean;
  notRecommended: boolean;
  riskNotes: string[];
}

export interface EvidenceInventoryReport {
  generatedAt: string;
  workspace: {
    evidenceDir: string;
    rawDir: string;
    manifestDir: string;
    derivedDir: string;
  };
  acquisitionProbes: AcquisitionProbeResult[];
  manifestStatus: {
    identityMapPresent: boolean;
    rawManifestPresent: boolean;
    sampleBatchManifestPresent: boolean;
    warnings: string[];
  };
  totals: {
    assets: number;
    directIngestReady: number;
    needsCleaning: number;
    notRecommended: number;
    missingFiles: number;
  };
  byTarget: Record<RelationTarget, {
    assets: number;
    byPlatform: Partial<Record<SourcePlatform, number>>;
    bySourceType: Partial<Record<SourceType, number>>;
  }>;
  bySourceTool: Partial<Record<SourceTool, number>>;
  bySourceFormat: Partial<Record<SourceFormat, number>>;
  inspections: AssetInspection[];
  missingDeliverables: string[];
  riskList: string[];
}

async function inspectAsset(workspace: EvidenceWorkspace, asset: RawEvidenceAsset): Promise<AssetInspection> {
  const resolvedPath = resolveEvidencePath(workspace, asset.copiedPath ?? asset.originPath);
  const importer = resolveImporter(asset);
  const preflight = await runPreflight(workspace, asset);
  const compatibility = buildCompatibilityReport(asset);
  const riskNotes: string[] = [];
  let fileExists = false;
  let fileSizeBytes: number | undefined;
  let checksum = asset.checksum;

  try {
    const stat = await fs.stat(resolvedPath);
    fileExists = true;
    fileSizeBytes = stat.size;
  } catch {
    riskNotes.push("原始文件缺失或路径不可访问");
  }

  if (!asset.timestamp) {
    riskNotes.push("缺少显式时间信息");
  }
  if (asset.timestampGranularity === "unknown") {
    riskNotes.push("时间粒度未明确");
  }
  const parserRequiredFormats = new Set(["weflow_raw_json", "qce_json"]);
  if (asset.sourceType === "chat_json" && parserRequiredFormats.has(asset.sourceFormat) && !asset.parser) {
    riskNotes.push("chat_json 缺少 parser 字段映射");
  }
  if (asset.sourceType === "chat_json" && parserRequiredFormats.has(asset.sourceFormat) && asset.speakerHints.length === 0) {
    riskNotes.push("聊天资料未附说话人提示");
  }
  if (asset.availability === "missing") {
    riskNotes.push("媒体标记为 missing");
  }
  if (asset.sourcePlatform === "qq" && asset.completeness !== "continuous") {
    riskNotes.push("QQ 资料零散，默认降权使用");
  }
  if (asset.sourceType === "social_screenshot") {
    riskNotes.push("社交截图只能作为背景证据，不能直接等同共同记忆");
  }

  if (!checksum && fileExists) {
    checksum = await computeFileChecksum(resolvedPath);
  }

  const directIngestReady =
    preflight.canImport &&
    fileExists &&
    Boolean(asset.timestamp) &&
    asset.timestampGranularity !== "unknown" &&
    asset.sourceFormat !== "qce_txt" &&
    asset.sourceFormat !== "qce_html";
  const notRecommended = !fileExists || asset.availability === "missing";
  const needsCleaning = !notRecommended && !directIngestReady;
  riskNotes.push(...preflight.warnings, ...compatibility.warnings);

  return {
    evidenceId: asset.evidenceId,
    relationTarget: asset.relationTarget,
    sourcePlatform: asset.sourcePlatform,
    sourceTool: asset.sourceTool,
    sourceFormat: asset.sourceFormat,
    sourceType: asset.sourceType,
    importer: importer.name,
    resolvedPath,
    fileExists,
    fileSizeBytes,
    checksum,
    timestamp: asset.timestamp ?? "",
    timestampGranularity: asset.timestampGranularity,
    timestampSource: asset.timestampSource,
    completeness: asset.completeness,
    availability: asset.availability,
    directIngestReady,
    needsCleaning,
    notRecommended,
    riskNotes,
  };
}

export async function generateInventoryReport(workspace: EvidenceWorkspace): Promise<EvidenceInventoryReport> {
  const assets = workspace.rawManifest?.assets ?? [];
  const inspections = await Promise.all(assets.map((asset) => inspectAsset(workspace, asset)));
  const acquisitionProbes = probeAcquisitionTools(workspace.repoRoot);

  const byTarget: EvidenceInventoryReport["byTarget"] = {
    ta_a: { assets: 0, byPlatform: {}, bySourceType: {} },
    ta_b: { assets: 0, byPlatform: {}, bySourceType: {} },
  };
  const bySourceTool: EvidenceInventoryReport["bySourceTool"] = {};
  const bySourceFormat: EvidenceInventoryReport["bySourceFormat"] = {};

  inspections.forEach((inspection) => {
    const bucket = byTarget[inspection.relationTarget];
    bucket.assets += 1;
    bucket.byPlatform[inspection.sourcePlatform] = (bucket.byPlatform[inspection.sourcePlatform] ?? 0) + 1;
    bucket.bySourceType[inspection.sourceType] = (bucket.bySourceType[inspection.sourceType] ?? 0) + 1;
    bySourceTool[inspection.sourceTool] = (bySourceTool[inspection.sourceTool] ?? 0) + 1;
    bySourceFormat[inspection.sourceFormat] = (bySourceFormat[inspection.sourceFormat] ?? 0) + 1;
  });

  const missingDeliverables: string[] = [];
  if (!workspace.identityMap) {
    missingDeliverables.push("identity-map.json 未提供");
  }
  if (!workspace.rawManifest || assets.length === 0) {
    missingDeliverables.push("raw-assets.json 未提供有效资料清单");
  }
  if (!workspace.sampleBatchManifest || workspace.sampleBatchManifest.batches.length === 0) {
    missingDeliverables.push("sample-batches.json 未提供双对象样本批次");
  }

  const riskSet = new Set<string>(workspace.warnings);
  inspections.forEach((inspection) => {
    inspection.riskNotes.forEach((risk) => riskSet.add(`${inspection.evidenceId}: ${risk}`));
  });

  return {
    generatedAt: new Date().toISOString(),
    workspace: {
      evidenceDir: workspace.evidenceDir,
      rawDir: workspace.rawDir,
      manifestDir: workspace.manifestDir,
      derivedDir: workspace.derivedDir,
    },
    acquisitionProbes,
    manifestStatus: {
      identityMapPresent: Boolean(workspace.identityMap),
      rawManifestPresent: Boolean(workspace.rawManifest),
      sampleBatchManifestPresent: Boolean(workspace.sampleBatchManifest),
      warnings: workspace.warnings,
    },
    totals: {
      assets: inspections.length,
      directIngestReady: inspections.filter((item) => item.directIngestReady).length,
      needsCleaning: inspections.filter((item) => item.needsCleaning).length,
      notRecommended: inspections.filter((item) => item.notRecommended).length,
      missingFiles: inspections.filter((item) => !item.fileExists).length,
    },
    byTarget,
    bySourceTool,
    bySourceFormat,
    inspections,
    missingDeliverables,
    riskList: Array.from(riskSet),
  };
}

export function inventorySummaryLines(report: EvidenceInventoryReport): string[] {
  const probeSummary = report.acquisitionProbes
    .map((probe) => `${probe.sourceTool}:${probe.status}`)
    .join(" | ");
  return [
    `资料总数: ${report.totals.assets}`,
    `可直接接入: ${report.totals.directIngestReady}`,
    `需清洗后接入: ${report.totals.needsCleaning}`,
    `暂不建议接入: ${report.totals.notRecommended}`,
    `缺失文件: ${report.totals.missingFiles}`,
    `TA-A 资料数: ${report.byTarget.ta_a.assets}`,
    `TA-B 资料数: ${report.byTarget.ta_b.assets}`,
    `采集探测: ${probeSummary}`,
  ];
}
