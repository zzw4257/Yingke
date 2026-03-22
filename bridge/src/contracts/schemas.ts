import { z } from "zod";

export const memorySourceTypeSchema = z.enum([
  "relationship_memory",
  "user_profile",
  "recent_context",
  "persona_system",
]);

export const retrievalProfileSchema = z.enum(["chat", "simulation"]);

export const healthResponseSchema = z.object({
  bridge: z.enum(["ok"]),
  runtime: z.enum(["configured", "degraded", "unavailable"]),
  provider: z.string(),
  model: z.string(),
  providerAvailable: z.boolean(),
  modelAvailable: z.boolean(),
  ollama: z.enum(["configured", "degraded", "unavailable"]),
});

export const memoryCapsuleDtoSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  dateLabel: z.string().min(1),
  summary: z.string().min(1),
  quote: z.string().default(""),
  emotionTags: z.array(z.string()).default([]),
  location: z.string().default(""),
  recallCue: z.string().default(""),
  mediaLabel: z.string().default(""),
});

export const memoryProjectionInputSchema = z.object({
  memoryId: z.string().min(1),
  relationshipId: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().min(1),
  quote: z.string().default(""),
  recallCue: z.string().default(""),
  tags: z.array(z.string()).default([]),
  occurredAt: z.string().min(1),
});

export const memoryIngestTextRequestSchema = z.object({
  relationshipId: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().min(1),
  quote: z.string().default(""),
  recallCue: z.string().default(""),
  tags: z.array(z.string()).default([]),
  occurredAt: z.string().min(1),
});

export const memoriesIndexRequestSchema = z.object({
  items: z.array(memoryProjectionInputSchema).min(1),
});

export const memorySearchRequestSchema = z.object({
  relationshipId: z.string().min(1),
  query: z.string().min(1),
  limit: z.number().int().positive().max(10).default(5),
});

export const chatTurnRequestSchema = z.object({
  threadId: z.string().min(1),
  relationshipId: z.string().min(1),
  userText: z.string().min(1),
  mode: z.enum(["default", "immersive"]).default("default"),
  insertedMemoryIds: z.array(z.string()).default([]),
});

export const simulationRunRequestSchema = z.object({
  relationshipId: z.string().min(1),
  scenario: z.string().min(1),
  goal: z.string().min(1),
  userDraft: z.string().min(1),
});

export const chatTurnResponseSchema = z.object({
  assistantText: z.string(),
  citedMemoryIds: z.array(z.string()),
  insertedMemories: z.array(memoryCapsuleDtoSchema),
  status: z.enum(["completed"]),
});

export const simulationRunResponseSchema = z.object({
  sceneLabel: z.string(),
  suggestedExpression: z.string(),
  possibleResponse: z.string(),
  adjustmentDirections: z.array(z.string()),
  cautions: z.array(z.string()),
  insertedMemories: z.array(memoryCapsuleDtoSchema),
});

export const memoryIngestPreviewSchema = z.object({
  title: z.string(),
  summary: z.string(),
  recallCue: z.string(),
  sourceKind: z.enum(["text", "image", "document"]),
});

export const memoryIngestResponseSchema = z.object({
  memoryId: z.string(),
  indexed: z.boolean(),
  preview: memoryIngestPreviewSchema,
  projection: memoryCapsuleDtoSchema,
});

export const debugSessionResponseSchema = z.object({
  threadId: z.string(),
  requestId: z.string().optional(),
  sessionId: z.string().optional(),
  providerId: z.string(),
  modelId: z.string(),
  updatedAt: z.string(),
  lastError: z.string().optional(),
});

export const debugPromptResponseSchema = z.object({
  threadId: z.string(),
  requestId: z.string().optional(),
  mode: z.enum(["user", "maintainer"]),
  scene: z.string(),
  taskType: z.string(),
  promptExcerpt: z.string(),
  blockedTerms: z.array(z.string()),
  updatedAt: z.string(),
});

export const debugRetrievalResponseSchema = z.object({
  threadId: z.string(),
  requestId: z.string().optional(),
  profile: retrievalProfileSchema,
  querySummary: z.string(),
  selectedSources: z.array(memorySourceTypeSchema),
  retrievedFiles: z.array(z.string()),
  indexedMemoryIds: z.array(z.string()),
  displayedMemoryIds: z.array(z.string()),
  hiddenContextFiles: z.array(z.string()),
  topMatches: z.array(z.object({
    id: z.string(),
    sourceType: memorySourceTypeSchema,
    score: z.number(),
    displayable: z.boolean(),
    sourceFile: z.string(),
  })),
  updatedAt: z.string(),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
export type MemoryCapsuleDto = z.infer<typeof memoryCapsuleDtoSchema>;
export type MemoryProjectionInput = z.infer<typeof memoryProjectionInputSchema>;
export type MemorySourceType = z.infer<typeof memorySourceTypeSchema>;
export type RetrievalProfile = z.infer<typeof retrievalProfileSchema>;
export type MemoriesIndexRequest = z.infer<typeof memoriesIndexRequestSchema>;
export type MemorySearchRequest = z.infer<typeof memorySearchRequestSchema>;
export type MemoryIngestTextRequest = z.infer<typeof memoryIngestTextRequestSchema>;
export type ChatTurnRequest = z.infer<typeof chatTurnRequestSchema>;
export type SimulationRunRequest = z.infer<typeof simulationRunRequestSchema>;
export type ChatTurnResponse = z.infer<typeof chatTurnResponseSchema>;
export type SimulationRunResponse = z.infer<typeof simulationRunResponseSchema>;
export type MemoryIngestResponse = z.infer<typeof memoryIngestResponseSchema>;
export type DebugSessionResponse = z.infer<typeof debugSessionResponseSchema>;
export type DebugPromptResponse = z.infer<typeof debugPromptResponseSchema>;
export type DebugRetrievalResponse = z.infer<typeof debugRetrievalResponseSchema>;
