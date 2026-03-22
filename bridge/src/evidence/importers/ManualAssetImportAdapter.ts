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
  fileExists,
  normalizeSingleAsset,
} from "./helpers.js";
import { resolveEvidencePath } from "../workspace.js";

export class ManualAssetImportAdapter implements EvidenceImporter {
  readonly name = "manual_asset_importer" as const;

  canHandle(): boolean {
    return true;
  }

  async preflight(workspace: EvidenceWorkspace, asset: RawEvidenceAsset): Promise<ImportPreflightReport> {
    const exists = await fileExists(resolveEvidencePath(workspace, asset.copiedPath ?? asset.originPath));
    return buildPreflightReport({
      evidenceId: asset.evidenceId,
      adapter: this.name,
      canImport: exists,
      sourceTool: asset.sourceTool,
      sourceFormat: asset.sourceFormat,
      fileExists: exists,
      requiredFields: ["originPath"],
      missingFields: exists ? [] : ["originPath"],
      warnings: asset.sourceType === "social_screenshot"
        ? ["社交截图默认只作为背景证据，不直接等价成共同记忆"]
        : [],
    });
  }

  async normalize(workspace: EvidenceWorkspace, asset: RawEvidenceAsset): Promise<StandardizedEvidenceEvent[]> {
    return normalizeSingleAsset(asset, {
      workspace,
      relationTarget: asset.relationTarget,
    });
  }
}

export function manualCompatibility(asset: RawEvidenceAsset) {
  return buildFormatCompatibilityReport({
    evidenceId: asset.evidenceId,
    sourceTool: asset.sourceTool,
    sourceFormat: asset.sourceFormat,
    adapter: "manual_asset_importer",
    supported: true,
    requiredFields: ["originPath"],
    warnings: [],
  });
}
