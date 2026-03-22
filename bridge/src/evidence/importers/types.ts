import type { EvidenceWorkspace } from "../workspace.js";
import type {
  ImportPreflightReport,
  ParserAdapter,
  RawEvidenceAsset,
  SourceFormat,
  SourceTool,
  StandardizedEvidenceEvent,
} from "../schemas.js";

export interface EvidenceImporter {
  readonly name: ParserAdapter;
  canHandle(sourceTool: SourceTool, sourceFormat: SourceFormat, asset: RawEvidenceAsset): boolean;
  preflight(workspace: EvidenceWorkspace, asset: RawEvidenceAsset): Promise<ImportPreflightReport>;
  normalize(workspace: EvidenceWorkspace, asset: RawEvidenceAsset): Promise<StandardizedEvidenceEvent[]>;
}
