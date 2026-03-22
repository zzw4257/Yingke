import fs from "node:fs";
import path from "node:path";

export interface BridgeConfig {
  port: number;
  repoRoot: string;
  personaDir: string;
  evidenceDir: string;
  evidenceRawDir: string;
  evidenceManifestDir: string;
  evidenceDerivedDir: string;
  opencodeBaseUrl?: string;
  opencodeHostname: string;
  opencodePort: number;
  opencodeTimeoutMs: number;
  providerId: string;
  modelId: string;
  openAiApiKey?: string;
  openAiBaseUrl?: string;
  ollamaBaseUrl: string;
  ollamaEmbeddingModel: string;
  maintainerEnabled: boolean;
  safeFallbackReply: string;
}

function parseEnvFile(content: string): Record<string, string> {
  const values: Record<string, string> = {};

  content.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      return;
    }

    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex <= 0) {
      return;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    let value = trimmed.slice(separatorIndex + 1).trim();
    if (
      (value.startsWith("\"") && value.endsWith("\"")) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  });

  return values;
}

function findProjectRoot(startDir: string): string {
  let current = startDir;

  while (true) {
    const hasMarkers =
      fs.existsSync(path.join(current, "android")) &&
      fs.existsSync(path.join(current, "bridge")) &&
      fs.existsSync(path.join(current, "prototype"));
    if (hasMarkers) {
      return current;
    }

    const parent = path.dirname(current);
    if (parent === current) {
      return startDir;
    }
    current = parent;
  }
}

export function readConfig(): BridgeConfig {
  const repoRoot = findProjectRoot(process.cwd());
  const envFile = path.join(repoRoot, ".env");
  const fileValues = fs.existsSync(envFile) ? parseEnvFile(fs.readFileSync(envFile, "utf8")) : {};
  const env = {
    ...fileValues,
    ...process.env,
  };

  return {
    port: Number(env.PORT ?? 8787),
    repoRoot,
    personaDir: path.join(repoRoot, "persona"),
    evidenceDir: path.join(repoRoot, "data/evidence"),
    evidenceRawDir: path.join(repoRoot, "data/evidence/raw"),
    evidenceManifestDir: path.join(repoRoot, "data/evidence/manifests"),
    evidenceDerivedDir: path.join(repoRoot, "data/evidence/derived"),
    opencodeBaseUrl: env.OPENCODE_BASE_URL,
    opencodeHostname: env.OPENCODE_HOSTNAME ?? "127.0.0.1",
    opencodePort: Number(env.OPENCODE_PORT ?? 4096),
    opencodeTimeoutMs: Number(env.OPENCODE_TIMEOUT_MS ?? 10_000),
    providerId: env.OPENCODE_PROVIDER_ID ?? "myproxy",
    modelId: env.OPENAI_MODEL_ID ?? env.OPENAI_MODEL_SNAPSHOT ?? "gpt-5.4",
    openAiApiKey: env.OPENAI_API_KEY,
    openAiBaseUrl: env.OPENAI_BASE_URL,
    ollamaBaseUrl: env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434",
    ollamaEmbeddingModel: env.OLLAMA_EMBEDDING_MODEL ?? "qwen3-embedding:0.6b",
    maintainerEnabled: env.YINGKE_ENABLE_MAINTAINER === "true",
    safeFallbackReply:
      env.YINGKE_SAFE_FALLBACK_REPLY ??
      "我想更稳一点接住你。要不要先告诉我，这一刻你最在意的是哪一部分？",
  };
}
