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
  normalizeSingleAsset,
  readJsonFile,
  readTextFile,
  stripHtml,
} from "./helpers.js";

export class QceImportAdapter implements EvidenceImporter {
  readonly name = "qce_importer" as const;

  canHandle(
    sourceTool: RawEvidenceAsset["sourceTool"],
    sourceFormat: RawEvidenceAsset["sourceFormat"],
  ): boolean {
    return sourceTool === "qq_chat_exporter" || sourceFormat === "qce_json" || sourceFormat === "qce_txt" || sourceFormat === "qce_html";
  }

  async preflight(workspace: EvidenceWorkspace, asset: RawEvidenceAsset): Promise<ImportPreflightReport> {
    const warnings: string[] = [];
    const missingFields: string[] = [];
    let fileExists = false;

    try {
      if (asset.sourceFormat === "qce_json") {
        const payload = await readJsonFile(workspace, asset);
        fileExists = true;
        const record = payload as Record<string, unknown>;
        if (!asset.parser && !Array.isArray(record.messages) && !Array.isArray(record.items) && !Array.isArray(payload)) {
          missingFields.push("collection(messages|items|array|parser.collectionPath)");
        }
      } else {
        const content = await readTextFile(workspace, asset);
        fileExists = true;
        if (!content.trim()) {
          missingFields.push("non_empty_text");
        }
        if (asset.sourceFormat === "qce_html") {
          warnings.push("qce_html 只做低优先级兜底导入，会先剥离 HTML 再做单事件落地");
        }
        if (asset.sourceFormat === "qce_txt") {
          warnings.push("qce_txt 只做低优先级兜底导入，建议优先提供 qce_json");
        }
      }
    } catch (error) {
      missingFields.push("readable_payload");
      warnings.push(error instanceof Error ? error.message : String(error));
    }

    return buildPreflightReport({
      evidenceId: asset.evidenceId,
      adapter: this.name,
      canImport: fileExists && missingFields.length === 0,
      sourceTool: asset.sourceTool,
      sourceFormat: asset.sourceFormat,
      fileExists,
      requiredFields: asset.sourceFormat === "qce_json" ? ["message collection", "speaker", "timestamp"] : ["text payload"],
      missingFields,
      warnings,
    });
  }

  async normalize(workspace: EvidenceWorkspace, asset: RawEvidenceAsset): Promise<StandardizedEvidenceEvent[]> {
    if (asset.sourceFormat === "qce_json") {
      return normalizeGenericChatJson(asset, {
        workspace,
        relationTarget: asset.relationTarget,
      });
    }

    if (asset.sourceFormat === "qce_html") {
      const content = await readTextFile(workspace, asset);
      const normalizedAsset: RawEvidenceAsset = {
        ...asset,
        sourceType: "text_export",
        description: stripHtml(content) || asset.description,
      };
      return normalizeSingleAsset(normalizedAsset, {
        workspace,
        relationTarget: asset.relationTarget,
      });
    }

    const normalizedAsset: RawEvidenceAsset = {
      ...asset,
      sourceType: "text_export",
    };
    return normalizeSingleAsset(normalizedAsset, {
      workspace,
      relationTarget: asset.relationTarget,
    });
  }
}

export function qceCompatibility(asset: RawEvidenceAsset) {
  return buildFormatCompatibilityReport({
    evidenceId: asset.evidenceId,
    sourceTool: asset.sourceTool,
    sourceFormat: asset.sourceFormat,
    adapter: "qce_importer",
    supported: true,
    requiredFields: asset.sourceFormat === "qce_json" ? ["message collection", "speaker", "timestamp"] : ["text payload"],
    warnings: asset.sourceFormat === "qce_json"
      ? ["建议尽量提供 qce_json，避免 txt/html 丢失结构"]
      : ["当前为低优先级兜底导入，结构信息会弱于 qce_json"],
  });
}
