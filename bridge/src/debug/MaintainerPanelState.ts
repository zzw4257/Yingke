import type { RuntimeMode } from "../runtime/ModeManager.js";
import type { MemorySourceType, RetrievalProfile } from "../contracts/schemas.js";

export interface HealthSummary {
  bridge: "ok";
  runtime: "configured" | "degraded" | "unavailable";
  provider: string;
  model: string;
  providerAvailable: boolean;
  modelAvailable: boolean;
  ollama: "configured" | "degraded" | "unavailable";
  maintainerEnabled: boolean;
  warnings: string[];
}

export interface PromptSummary {
  threadId: string;
  requestId?: string;
  mode: RuntimeMode;
  scene: string;
  taskType: string;
  promptExcerpt: string;
  blockedTerms: string[];
  updatedAt: string;
}

export interface RetrievalSummary {
  threadId: string;
  requestId?: string;
  profile: RetrievalProfile;
  querySummary: string;
  selectedSources: MemorySourceType[];
  retrievedFiles: string[];
  indexedMemoryIds: string[];
  displayedMemoryIds: string[];
  hiddenContextFiles: string[];
  topMatches: Array<{
    id: string;
    sourceType: MemorySourceType;
    score: number;
    displayable: boolean;
    sourceFile: string;
  }>;
  updatedAt: string;
}

export interface SessionSummary {
  threadId: string;
  requestId?: string;
  sessionId?: string;
  providerId: string;
  modelId: string;
  updatedAt: string;
  lastError?: string;
}

export interface PersonaFileSummary {
  file: string;
  exists: boolean;
  bytes: number;
}

export interface PersonaSummary {
  root: string;
  files: PersonaFileSummary[];
}

export interface MaintainerTrace {
  prompt?: PromptSummary;
  retrieval?: RetrievalSummary;
  session?: SessionSummary;
}
