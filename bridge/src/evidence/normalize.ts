import type { EvidenceWorkspace } from "./workspace.js";
import type { RawEvidenceAsset, StandardizedEvidenceEvent } from "./schemas.js";
import { runNormalize } from "./importers/index.js";

export async function normalizeAssets(
  workspace: EvidenceWorkspace,
  assets: RawEvidenceAsset[],
): Promise<StandardizedEvidenceEvent[]> {
  const events = await Promise.all(
    assets.map(async (asset) => runNormalize(workspace, asset)),
  );

  return events
    .flat()
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}
