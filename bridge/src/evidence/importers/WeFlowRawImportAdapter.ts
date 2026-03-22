import type { EvidenceImporter } from "./types.js";
import type { EvidenceWorkspace } from "../workspace.js";
import type {
  ImportPreflightReport,
  RawEvidenceAsset,
  StandardizedEvidenceEvent,
} from "../schemas.js";
import {
  buildFormatCompatibilityReport,
  buildPreflightReport,
  normalizeGenericChatJson,
  readJsonFile,
} from "./helpers.js";

export class WeFlowRawImportAdapter implements EvidenceImporter {
  readonly name = "weflow_raw_importer" as const;

  canHandle(
    sourceTool: RawEvidenceAsset["sourceTool"],
    sourceFormat: RawEvidenceAsset["sourceFormat"],
  ): boolean {
    return sourceTool === "weflow" && sourceFormat === "weflow_raw_json";
  }

  async preflight(workspace: EvidenceWorkspace, asset: RawEvidenceAsset): Promise<ImportPreflightReport> {
    const warnings: string[] = [];
    const missingFields: string[] = [];
    let fileExists = false;
    try {
      const payload = await readJsonFile(workspace, asset);
      fileExists = true;
      const record = payload as Record<string, unknown>;
      if (!asset.parser && !Array.isArray(record.messages) && !Array.isArray(record.items) && !Array.isArray(payload)) {
        missingFields.push("collection(messages|items|array|parser.collectionPath)");
      }
      if (!asset.parser?.speakerField) {
        warnings.push("未显式声明 speakerField，将依赖通用字段猜测");
      }
      if (!asset.parser?.timestampField) {
        warnings.push("未显式声明 timestampField，将依赖通用字段猜测");
      }
    } catch (error) {
      missingFields.push("readable_json");
      warnings.push(error instanceof Error ? error.message : String(error));
    }

    return buildPreflightReport({
      evidenceId: asset.evidenceId,
      adapter: this.name,
      canImport: fileExists && missingFields.length === 0,
      sourceTool: asset.sourceTool,
      sourceFormat: asset.sourceFormat,
      fileExists,
      requiredFields: ["message collection", "speaker", "timestamp"],
      missingFields,
      warnings,
    });
  }

  async normalize(workspace: EvidenceWorkspace, asset: RawEvidenceAsset): Promise<StandardizedEvidenceEvent[]> {
    return normalizeGenericChatJson(asset, {
      workspace,
      relationTarget: asset.relationTarget,
    });
  }
}

export function weFlowRawCompatibility(asset: RawEvidenceAsset) {
  return buildFormatCompatibilityReport({
    evidenceId: asset.evidenceId,
    sourceTool: asset.sourceTool,
    sourceFormat: asset.sourceFormat,
    adapter: "weflow_raw_importer",
    supported: true,
    requiredFields: ["message collection", "speaker", "timestamp"],
    warnings: asset.parser ? [] : ["推荐在 manifest 中补 parser 字段映射"],
  });
}
