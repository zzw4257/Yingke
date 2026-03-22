import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import type {
  IdentityMap,
  RawEvidenceManifest,
  SampleBatchManifest,
} from "./schemas.js";
import {
  identityMapSchema,
  rawEvidenceManifestSchema,
  sampleBatchManifestSchema,
} from "./schemas.js";

export interface EvidenceWorkspace {
  repoRoot: string;
  evidenceDir: string;
  rawDir: string;
  manifestDir: string;
  derivedDir: string;
  identityMap?: IdentityMap;
  rawManifest?: RawEvidenceManifest;
  sampleBatchManifest?: SampleBatchManifest;
  warnings: string[];
}

async function pathExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function loadManifest<T>(
  filePath: string,
  schema: { parse: (input: unknown) => T },
  warnings: string[],
): Promise<T | undefined> {
  if (!(await pathExists(filePath))) {
    warnings.push(`缺少 manifest: ${path.relative(process.cwd(), filePath)}`);
    return undefined;
  }

  try {
    const raw = await fs.readFile(filePath, "utf8");
    return schema.parse(JSON.parse(raw));
  } catch (error) {
    warnings.push(
      `manifest 解析失败: ${path.relative(process.cwd(), filePath)} ${error instanceof Error ? error.message : String(error)}`,
    );
    return undefined;
  }
}

export async function loadEvidenceWorkspace(input: {
  repoRoot: string;
  evidenceDir: string;
  rawDir: string;
  manifestDir: string;
  derivedDir: string;
}): Promise<EvidenceWorkspace> {
  const warnings: string[] = [];
  const [identityMap, rawManifest, sampleBatchManifest] = await Promise.all([
    loadManifest(path.join(input.manifestDir, "identity-map.json"), identityMapSchema, warnings),
    loadManifest(path.join(input.manifestDir, "raw-assets.json"), rawEvidenceManifestSchema, warnings),
    loadManifest(path.join(input.manifestDir, "sample-batches.json"), sampleBatchManifestSchema, warnings),
  ]);

  return {
    ...input,
    identityMap,
    rawManifest,
    sampleBatchManifest,
    warnings,
  };
}

export function resolveEvidencePath(workspace: EvidenceWorkspace, rawPath: string): string {
  return path.isAbsolute(rawPath)
    ? rawPath
    : path.resolve(workspace.repoRoot, rawPath);
}

export async function computeFileChecksum(filePath: string): Promise<string | undefined> {
  try {
    const content = await fs.readFile(filePath);
    return crypto.createHash("sha256").update(content).digest("hex");
  } catch {
    return undefined;
  }
}

export async function ensureDir(dirPath: string): Promise<void> {
  await fs.mkdir(dirPath, { recursive: true });
}

export async function writeJson(filePath: string, payload: unknown): Promise<void> {
  await ensureDir(path.dirname(filePath));
  await fs.writeFile(filePath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
}
