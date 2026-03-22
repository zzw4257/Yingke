import type { EvidenceWorkspace } from "../workspace.js";
import type {
  FormatCompatibilityReport,
  ImportPreflightReport,
  RawEvidenceAsset,
  StandardizedEvidenceEvent,
} from "../schemas.js";
import { ChatLabImportAdapter, chatLabCompatibility } from "./ChatLabImportAdapter.js";
import { ManualAssetImportAdapter, manualCompatibility } from "./ManualAssetImportAdapter.js";
import { QceImportAdapter, qceCompatibility } from "./QceImportAdapter.js";
import { WeFlowRawImportAdapter, weFlowRawCompatibility } from "./WeFlowRawImportAdapter.js";
import type { EvidenceImporter } from "./types.js";

const importers: EvidenceImporter[] = [
  new ChatLabImportAdapter(),
  new WeFlowRawImportAdapter(),
  new QceImportAdapter(),
  new ManualAssetImportAdapter(),
];

export function resolveImporter(asset: RawEvidenceAsset): EvidenceImporter {
  if (asset.parserAdapter) {
    const explicit = importers.find((importer) => importer.name === asset.parserAdapter);
    if (explicit) {
      return explicit;
    }
  }

  return importers.find((importer) => importer.canHandle(asset.sourceTool, asset.sourceFormat, asset))
    ?? importers[importers.length - 1];
}

export async function runPreflight(
  workspace: EvidenceWorkspace,
  asset: RawEvidenceAsset,
): Promise<ImportPreflightReport> {
  return resolveImporter(asset).preflight(workspace, asset);
}

export async function runNormalize(
  workspace: EvidenceWorkspace,
  asset: RawEvidenceAsset,
): Promise<StandardizedEvidenceEvent[]> {
  return resolveImporter(asset).normalize(workspace, asset);
}

export function buildCompatibilityReport(asset: RawEvidenceAsset): FormatCompatibilityReport {
  const importer = resolveImporter(asset);
  switch (importer.name) {
    case "chatlab_importer":
      return chatLabCompatibility(asset);
    case "weflow_raw_importer":
      return weFlowRawCompatibility(asset);
    case "qce_importer":
      return qceCompatibility(asset);
    default:
      return manualCompatibility(asset);
  }
}
