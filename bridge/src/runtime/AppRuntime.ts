import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createOpencodeClient } from "@opencode-ai/sdk";
import type { OpencodeClient } from "@opencode-ai/sdk";
import type { BridgeConfig } from "../server/config.js";

export interface ProviderInspection {
  providers: string[];
  providerAvailable: boolean;
  modelAvailable: boolean;
}

export class AppRuntime {
  private client?: OpencodeClient;
  private clientPromise?: Promise<OpencodeClient>;
  private localServer?: ChildProcessWithoutNullStreams;
  private baseUrl?: string;
  private baseUrlPromise?: Promise<string>;

  constructor(private readonly config: BridgeConfig) {}

  async getClient(): Promise<OpencodeClient> {
    if (this.client) {
      return this.client;
    }

    if (this.clientPromise) {
      return this.clientPromise;
    }

    this.clientPromise = (async () => {
      const baseUrl = await this.ensureBaseUrl();
      this.baseUrl = baseUrl;
      const client = createOpencodeClient({
        baseUrl,
        responseStyle: "data",
        throwOnError: true,
      });
      this.client = client;
      return client;
    })();

    try {
      return await this.clientPromise;
    } catch (error) {
      this.clientPromise = undefined;
      throw error;
    }
  }

  async inspectProvider(): Promise<ProviderInspection> {
    const client = await this.getClient();
    const response = await client.config.providers({
      responseStyle: "data",
      throwOnError: true,
    });
    const payload = "data" in response ? response.data : response;
    const providers = payload.providers.map((provider) => provider.id);
    const provider = payload.providers.find((item) => item.id === this.config.providerId);

    return {
      providers,
      providerAvailable: Boolean(provider),
      modelAvailable: Boolean(provider?.models[this.config.modelId]),
    };
  }

  getBaseUrl(): string | undefined {
    return this.baseUrl ?? this.config.opencodeBaseUrl;
  }

  close(): void {
    this.localServer?.kill();
  }

  private async ensureBaseUrl(): Promise<string> {
    if (this.config.opencodeBaseUrl) {
      return this.config.opencodeBaseUrl;
    }

    if (this.baseUrl) {
      return this.baseUrl;
    }

    if (this.baseUrlPromise) {
      return this.baseUrlPromise;
    }

    this.baseUrlPromise = this.resolveBaseUrl();
    try {
      const resolved = await this.baseUrlPromise;
      this.baseUrl = resolved;
      return resolved;
    } finally {
      this.baseUrlPromise = undefined;
    }
  }

  private async resolveBaseUrl(): Promise<string> {
    const candidateBaseUrl = `http://${this.config.opencodeHostname}:${this.config.opencodePort}`;
    if (await this.canReach(candidateBaseUrl)) {
      return candidateBaseUrl;
    }

    const proc = spawn(
      "opencode",
      [
        "serve",
        `--hostname=${this.config.opencodeHostname}`,
        `--port=${this.config.opencodePort}`,
      ],
      {
        cwd: this.config.repoRoot,
      },
    );

    this.localServer = proc;

    const url = await new Promise<string>((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error(`Timeout waiting for opencode server after ${this.config.opencodeTimeoutMs}ms`));
      }, this.config.opencodeTimeoutMs);

      let output = "";
      const onChunk = (chunk: Buffer) => {
        output += chunk.toString();
        const lines = output.split("\n");
        for (const line of lines) {
          if (line.startsWith("opencode server listening")) {
            const match = line.match(/on\s+(https?:\/\/[^\s]+)/);
            if (match) {
              clearTimeout(timeout);
              resolve(match[1]);
              return;
            }
          }
        }
      };

      proc.stdout.on("data", onChunk);
      proc.stderr.on("data", onChunk);
      proc.once("error", (error) => {
        clearTimeout(timeout);
        reject(error);
      });
      proc.once("exit", (code) => {
        clearTimeout(timeout);
        reject(new Error(`opencode serve exited with code ${code}`));
      });
    });

    return url;
  }

  private async canReach(baseUrl: string): Promise<boolean> {
    try {
      const client = createOpencodeClient({
        baseUrl,
        responseStyle: "data",
        throwOnError: true,
      });
      await client.app.get({
        responseStyle: "data",
        throwOnError: true,
      });
      return true;
    } catch {
      return false;
    }
  }
}
