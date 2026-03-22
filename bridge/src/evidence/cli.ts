import path from "node:path";
import process from "node:process";
import { readConfig } from "../server/config.js";
import { buildMemoryProjections, buildRetrievalDocuments, extractMemoryCandidates } from "./candidates.js";
import { normalizeAssets } from "./normalize.js";
import { buildCompatibilityReport, resolveImporter, runPreflight } from "./importers/index.js";
import { generateInventoryReport, inventorySummaryLines } from "./report.js";
import { ensureDir, loadEvidenceWorkspace, writeJson } from "./workspace.js";

function printUsage(): void {
  console.log("Usage: tsx src/evidence/cli.ts <inventory|sample>");
}

async function runInventory(): Promise<void> {
  const config = readConfig();
  const workspace = await loadEvidenceWorkspace({
    repoRoot: config.repoRoot,
    evidenceDir: config.evidenceDir,
    rawDir: config.evidenceRawDir,
    manifestDir: config.evidenceManifestDir,
    derivedDir: config.evidenceDerivedDir,
  });
  const report = await generateInventoryReport(workspace);
  const reportPath = path.join(config.evidenceDerivedDir, "reports", "inventory-report.json");
  await writeJson(reportPath, report);

  inventorySummaryLines(report).forEach((line) => console.log(line));
  console.log(`盘点报告已写入: ${reportPath}`);
  if (report.missingDeliverables.length > 0) {
    console.log(`缺失资料: ${report.missingDeliverables.join(" | ")}`);
  }
}

async function runSample(): Promise<void> {
  const config = readConfig();
  const workspace = await loadEvidenceWorkspace({
    repoRoot: config.repoRoot,
    evidenceDir: config.evidenceDir,
    rawDir: config.evidenceRawDir,
    manifestDir: config.evidenceManifestDir,
    derivedDir: config.evidenceDerivedDir,
  });

  const batches = workspace.sampleBatchManifest?.batches ?? [];
  const assets = workspace.rawManifest?.assets ?? [];
  const assetById = new Map(assets.map((asset) => [asset.evidenceId, asset]));

  if (batches.length === 0) {
    console.log("当前没有 sample-batches.json，可先准备小样本批次后再运行。");
    return;
  }

  for (const batch of batches) {
    const batchAssets = batch.evidenceIds
      .map((evidenceId) => assetById.get(evidenceId))
      .filter((asset): asset is NonNullable<typeof asset> => Boolean(asset));
    const warnings: string[] = [];
    const events: Awaited<ReturnType<typeof normalizeAssets>> = [];
    const preflights = [];
    const compatibilities = [];
    for (const asset of batchAssets) {
      try {
        const preflight = await runPreflight(workspace, asset);
        const compatibility = buildCompatibilityReport(asset);
        preflights.push(preflight);
        compatibilities.push(compatibility);
        const normalized = await normalizeAssets(workspace, [asset]);
        events.push(...normalized);
        warnings.push(...preflight.warnings, ...compatibility.warnings);
      } catch (error) {
        warnings.push(
          `${asset.evidenceId}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
    const candidates = extractMemoryCandidates(events);
    const retrievalDocs = buildRetrievalDocuments(candidates, events);
    const projections = buildMemoryProjections(workspace, candidates);
    const targetDir = path.join(config.evidenceDerivedDir, batch.relationTarget, batch.batchId);

    await ensureDir(targetDir);
    await Promise.all([
      writeJson(path.join(targetDir, "standardized-events.json"), events),
      writeJson(path.join(targetDir, "memory-candidates.json"), candidates),
      writeJson(path.join(targetDir, "retrieval-documents.json"), retrievalDocs),
      writeJson(path.join(targetDir, "memory-projections.json"), projections),
      writeJson(path.join(targetDir, "preflight-report.json"), preflights),
      writeJson(path.join(targetDir, "format-compatibility.json"), compatibilities),
      writeJson(path.join(targetDir, "batch-metadata.json"), {
        batchId: batch.batchId,
        relationTarget: batch.relationTarget,
        label: batch.label,
        evidenceIds: batch.evidenceIds,
        importers: batchAssets.map((asset) => ({
          evidenceId: asset.evidenceId,
          adapter: resolveImporter(asset).name,
          sourceTool: asset.sourceTool,
          sourceFormat: asset.sourceFormat,
        })),
        warnings,
      }),
    ]);

    console.log(
      `batch ${batch.batchId}: events=${events.length} candidates=${candidates.length} projections=${projections.length} warnings=${warnings.length}`,
    );
  }
}

async function main(): Promise<void> {
  const command = process.argv[2];
  if (!command) {
    printUsage();
    process.exitCode = 1;
    return;
  }

  if (command === "inventory") {
    await runInventory();
    return;
  }

  if (command === "sample") {
    await runSample();
    return;
  }

  printUsage();
  process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
