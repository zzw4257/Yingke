import Fastify from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import {
  chatTurnRequestSchema,
  memoriesIndexRequestSchema,
  memoryIngestTextRequestSchema,
  memorySearchRequestSchema,
  simulationRunRequestSchema,
  type ChatTurnRequest,
  type MemoryProjectionInput,
  type SimulationRunRequest,
} from "../contracts/schemas.js";
import { InMemoryMemoryRetriever } from "../memory/MemoryRetriever.js";
import { readConfig } from "./config.js";
import { AppRuntime } from "../runtime/AppRuntime.js";
import { ModeManager } from "../runtime/ModeManager.js";
import { SessionContextStore } from "../runtime/SessionContext.js";
import { PersonaTemplateService } from "../persona/PersonaTemplateService.js";
import { PersonaLoader } from "../persona/PersonaLoader.js";
import { AntiLeakPolicy } from "../persona/AntiLeakPolicy.js";
import { PromptAssembler } from "../persona/PromptAssembler.js";
import { SceneResolver } from "../persona/SceneResolver.js";
import { PerceptionEngine } from "../chat/PerceptionEngine.js";
import { DecisionEngine } from "../chat/DecisionEngine.js";
import { ExpressionComposer } from "../chat/ExpressionComposer.js";
import { OllamaEmbeddingProvider } from "../embeddings/OllamaEmbeddingProvider.js";
import { MemoryStore } from "../memory/MemoryStore.js";
import { MemoryIndex } from "../memory/MemoryIndex.js";
import { RetrievalService } from "../memory/RetrievalService.js";
import { MessageMapper } from "../chat/MessageMapper.js";
import { TraceLogger } from "../debug/TraceLogger.js";
import { OpenCodeMyProxyProvider } from "../llm/OpenCodeMyProxyProvider.js";
import { ChatService } from "../chat/ChatService.js";
import { ConversationOrchestrator } from "../chat/ConversationOrchestrator.js";
import { SimulateOpeningService } from "../simulate/SimulateOpeningService.js";
import { MemoryIngestService } from "../ingest/MemoryIngestService.js";

function multipartFieldValue(fields: Record<string, unknown> | undefined, key: string): string | undefined {
  const field = fields?.[key];
  const resolved = Array.isArray(field) ? field[0] : field;
  if (resolved && typeof resolved === "object" && "type" in resolved && resolved.type === "field" && "value" in resolved) {
    return String(resolved.value ?? "").trim();
  }
  return undefined;
}

function parseTags(rawValue?: string): string[] {
  return (rawValue ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function toLogError(error: unknown) {
  if (error instanceof Error) {
    return {
      message: error.message,
      stack: error.stack,
    };
  }

  return error;
}

async function buildHealth(
  appRuntime: AppRuntime,
  embeddingProvider: OllamaEmbeddingProvider,
  config: ReturnType<typeof readConfig>,
  modeManager: ModeManager,
) {
  const warnings: string[] = [];
  let runtime: "configured" | "degraded" | "unavailable" = "configured";
  let providerAvailable = false;
  let modelAvailable = false;

  try {
    const inspection = await appRuntime.inspectProvider();
    providerAvailable = inspection.providerAvailable;
    modelAvailable = inspection.modelAvailable;
    if (!providerAvailable || !modelAvailable) {
      runtime = "degraded";
      warnings.push("OpenCode 已连接，但 myproxy provider 或模型快照不可用。");
    }
  } catch (error) {
    runtime = "unavailable";
    warnings.push(error instanceof Error ? error.message : String(error));
  }

  const ollama = (await embeddingProvider.health?.()) ?? "degraded";
  if (ollama !== "configured") {
    warnings.push("Ollama embedding 当前不可用或状态不稳定。");
  }

  return {
    bridge: "ok" as const,
    runtime,
    provider: config.providerId,
    model: config.modelId,
    providerAvailable,
    modelAvailable,
    ollama,
    maintainerEnabled: modeManager.isMaintainerEnabled(),
    warnings,
  };
}

export async function createApp() {
  const config = readConfig();
  const app = Fastify({ logger: true });

  const modeManager = new ModeManager(config.maintainerEnabled);
  const appRuntime = new AppRuntime(config);
  const templateService = new PersonaTemplateService(config.personaDir);
  const personaLoader = new PersonaLoader(config.personaDir, templateService);
  await personaLoader.initialize(config.maintainerEnabled);

  const antiLeakPolicy = new AntiLeakPolicy(config.safeFallbackReply);
  const promptAssembler = new PromptAssembler(antiLeakPolicy);
  const sceneResolver = new SceneResolver();
  const perceptionEngine = new PerceptionEngine(sceneResolver);
  const decisionEngine = new DecisionEngine();
  const expressionComposer = new ExpressionComposer();
  const embeddingProvider = new OllamaEmbeddingProvider(config.ollamaBaseUrl, config.ollamaEmbeddingModel);
  const memoryStore = new MemoryStore(config.personaDir);
  const memoryIndex = new MemoryIndex(embeddingProvider);
  const indexedMemoryRetriever = new InMemoryMemoryRetriever();
  const retrievalService = new RetrievalService(
    memoryStore,
    memoryIndex,
    indexedMemoryRetriever,
    embeddingProvider,
  );
  const sessions = new SessionContextStore();
  const traceLogger = new TraceLogger();
  const messageMapper = new MessageMapper();
  const llmProvider = new OpenCodeMyProxyProvider(appRuntime, sessions, {
    providerId: config.providerId,
    modelId: config.modelId,
  });
  const memoryIngestService = new MemoryIngestService(
    embeddingProvider,
    indexedMemoryRetriever,
    messageMapper,
    config.modelId,
    config.openAiApiKey,
    config.openAiBaseUrl,
  );
  const chatService = new ChatService(
    new ConversationOrchestrator(
      llmProvider,
      personaLoader,
      promptAssembler,
      antiLeakPolicy,
      perceptionEngine,
      decisionEngine,
      expressionComposer,
      retrievalService,
      messageMapper,
      traceLogger,
      config.providerId,
      config.modelId,
    ),
  );
  const simulateOpeningService = new SimulateOpeningService(
    llmProvider,
    personaLoader,
    promptAssembler,
    antiLeakPolicy,
    perceptionEngine,
    decisionEngine,
    expressionComposer,
    retrievalService,
    messageMapper,
    traceLogger,
    config.providerId,
    config.modelId,
  );

  await app.register(cors, {
    origin: true,
  });
  await app.register(multipart, {
    limits: {
      fileSize: 20 * 1024 * 1024,
      files: 1,
    },
  });

  app.addHook("onRequest", async (request, reply) => {
    reply.header("X-Yingke-Request-Id", request.id);
  });

  app.addHook("onClose", async () => {
    appRuntime.close();
  });

  app.get("/v1/health", async () => {
    const health = await buildHealth(appRuntime, embeddingProvider, config, modeManager);
    return {
      bridge: health.bridge,
      runtime: health.runtime,
      provider: health.provider,
      model: health.model,
      providerAvailable: health.providerAvailable,
      modelAvailable: health.modelAvailable,
      ollama: health.ollama,
    };
  });

  app.post("/v1/memories/index", async (request, reply) => {
    const parsed = memoriesIndexRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.flatten() });
    }

    try {
      const projections = await Promise.all(
        parsed.data.items.map(async (item: MemoryProjectionInput) => ({
          ...item,
          embeddingVector: await embeddingProvider.embed(
            [item.title, item.summary, item.quote, item.recallCue, item.tags.join(" ")].join(" "),
          ),
        })),
      );

      await indexedMemoryRetriever.upsert(projections);
      return {
        indexed: projections.length,
        memoryIds: projections.map((item) => item.memoryId),
      };
    } catch (error) {
      app.log.error({ requestId: request.id, error: toLogError(error) }, "memory index failed");
      return reply.status(503).send({
        message: "这批记忆暂时没有完成索引，请稍后再试。",
      });
    }
  });

  app.post("/v1/memories/search", async (request, reply) => {
    const parsed = memorySearchRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.flatten() });
    }

    try {
      const queryVector = await embeddingProvider.embed(parsed.data.query);
      const results = await indexedMemoryRetriever.search({
        relationshipId: parsed.data.relationshipId,
        queryVector,
        limit: parsed.data.limit,
      });

      return {
        items: results,
      };
    } catch (error) {
      app.log.error({ requestId: request.id, error: toLogError(error) }, "memory search failed");
      return reply.status(503).send({
        message: "记忆检索暂时不可用。",
      });
    }
  });

  app.post("/v1/memories/ingest/text", async (request, reply) => {
    const parsed = memoryIngestTextRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.flatten() });
    }

    try {
      const result = await memoryIngestService.ingestText(parsed.data);
      return reply.status(201).send(result);
    } catch (error) {
      app.log.error({ requestId: request.id, error: toLogError(error) }, "text ingest failed");
      return reply.status(503).send({
        message: "这段记忆暂时没有保存成功，请稍后再试。",
      });
    }
  });

  app.post("/v1/memories/ingest/image", async (request, reply) => {
    if (!request.isMultipart()) {
      return reply.status(400).send({ message: "请使用 multipart/form-data 上传图片。" });
    }

    const upload = await request.file();
    if (!upload) {
      return reply.status(400).send({ message: "没有收到图片文件。" });
    }

    const relationshipId = multipartFieldValue(upload.fields as Record<string, unknown>, "relationshipId");
    if (!relationshipId) {
      return reply.status(400).send({ message: "relationshipId 是必填项。" });
    }

    try {
      const result = await memoryIngestService.ingestImage({
        relationshipId,
        fileName: upload.filename,
        mimeType: upload.mimetype,
        bytes: await upload.toBuffer(),
        occurredAt: multipartFieldValue(upload.fields as Record<string, unknown>, "occurredAt"),
        note: multipartFieldValue(upload.fields as Record<string, unknown>, "note"),
        tags: parseTags(multipartFieldValue(upload.fields as Record<string, unknown>, "tags")),
      });
      return reply.status(201).send(result);
    } catch (error) {
      app.log.error({ requestId: request.id, error: toLogError(error) }, "image ingest failed");
      return reply.status(503).send({
        message: "这张图片暂时没有整理成记忆，请稍后再试。",
      });
    }
  });

  app.post("/v1/memories/ingest/document", async (request, reply) => {
    if (!request.isMultipart()) {
      return reply.status(400).send({ message: "请使用 multipart/form-data 上传文档。" });
    }

    const upload = await request.file();
    if (!upload) {
      return reply.status(400).send({ message: "没有收到文档文件。" });
    }

    const relationshipId = multipartFieldValue(upload.fields as Record<string, unknown>, "relationshipId");
    if (!relationshipId) {
      return reply.status(400).send({ message: "relationshipId 是必填项。" });
    }

    try {
      const result = await memoryIngestService.ingestDocument({
        relationshipId,
        fileName: upload.filename,
        mimeType: upload.mimetype,
        bytes: await upload.toBuffer(),
        occurredAt: multipartFieldValue(upload.fields as Record<string, unknown>, "occurredAt"),
        note: multipartFieldValue(upload.fields as Record<string, unknown>, "note"),
        tags: parseTags(multipartFieldValue(upload.fields as Record<string, unknown>, "tags")),
      });
      return reply.status(201).send(result);
    } catch (error) {
      app.log.error({ requestId: request.id, error: toLogError(error) }, "document ingest failed");
      return reply.status(503).send({
        message: "这份文档暂时没有整理成记忆，请稍后再试。",
      });
    }
  });

  app.post("/v1/chat/turn", async (request, reply) => {
    const parsed = chatTurnRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.flatten() });
    }

    try {
      const input: ChatTurnRequest = parsed.data;
      const result = await chatService.run(input, modeManager.user().mode, request.id);
      return result;
    } catch (error) {
      app.log.error({ requestId: request.id, error: toLogError(error) }, "chat turn failed");
      traceLogger.noteError(
        parsed.data.threadId,
        error,
        config.providerId,
        config.modelId,
        request.id,
      );
      return reply.status(503).send({
        message: "这次回应没有顺利生成，你可以稍后重试。",
      });
    }
  });

  app.post("/v1/simulation/run", async (request, reply) => {
    const parsed = simulationRunRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.flatten() });
    }

    try {
      const input: SimulationRunRequest = parsed.data;
      const result = await simulateOpeningService.run(input, modeManager.user().mode, request.id);
      return result;
    } catch (error) {
      app.log.error({ requestId: request.id, error: toLogError(error) }, "simulation failed");
      traceLogger.noteError(
        `simulate:${parsed.data.relationshipId}`,
        error,
        config.providerId,
        config.modelId,
        request.id,
      );
      return reply.status(503).send({
        message: "这次模拟没有顺利完成，请稍后再试。",
      });
    }
  });

  if (modeManager.isMaintainerEnabled()) {
    app.get("/v1/debug/health", async () => {
      return buildHealth(appRuntime, embeddingProvider, config, modeManager);
    });

    app.get("/v1/debug/session/:threadId", async (request, reply) => {
      const params = request.params as { threadId?: string };
      const trace = params.threadId ? traceLogger.get(params.threadId) : undefined;
      if (!trace?.session) {
        return reply.status(404).send({ message: "No session trace found." });
      }
      return trace.session;
    });

    app.get("/v1/debug/prompt/:threadId", async (request, reply) => {
      const params = request.params as { threadId?: string };
      const trace = params.threadId ? traceLogger.get(params.threadId) : undefined;
      if (!trace?.prompt) {
        return reply.status(404).send({ message: "No prompt trace found." });
      }
      return trace.prompt;
    });

    app.get("/v1/debug/retrieval/:threadId", async (request, reply) => {
      const params = request.params as { threadId?: string };
      const trace = params.threadId ? traceLogger.get(params.threadId) : undefined;
      if (!trace?.retrieval) {
        return reply.status(404).send({ message: "No retrieval trace found." });
      }
      return trace.retrieval;
    });

    app.get("/v1/debug/persona", async () => {
      return personaLoader.summary();
    });
  }

  return app;
}
