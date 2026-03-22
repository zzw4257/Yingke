import type { ChatTurnRequest, ChatTurnResponse } from "../contracts/schemas.js";
import type { LLMProvider } from "../llm/LLMProvider.js";
import type { RuntimeMode } from "../runtime/ModeManager.js";
import type { PromptAssembler } from "../persona/PromptAssembler.js";
import type { PersonaLoader } from "../persona/PersonaLoader.js";
import type { AntiLeakPolicy } from "../persona/AntiLeakPolicy.js";
import type { PerceptionEngine } from "./PerceptionEngine.js";
import type { DecisionEngine } from "./DecisionEngine.js";
import type { ExpressionComposer } from "./ExpressionComposer.js";
import type { RetrievalProfile } from "../contracts/schemas.js";
import type { RetrievalResult, RetrievalService } from "../memory/RetrievalService.js";
import type { MessageMapper } from "./MessageMapper.js";
import type { TraceLogger } from "../debug/TraceLogger.js";

export class ConversationOrchestrator {
  constructor(
    private readonly llmProvider: LLMProvider,
    private readonly personaLoader: PersonaLoader,
    private readonly promptAssembler: PromptAssembler,
    private readonly antiLeakPolicy: AntiLeakPolicy,
    private readonly perceptionEngine: PerceptionEngine,
    private readonly decisionEngine: DecisionEngine,
    private readonly expressionComposer: ExpressionComposer,
    private readonly retrievalService: RetrievalService,
    private readonly messageMapper: MessageMapper,
    private readonly traceLogger: TraceLogger,
    private readonly providerId: string,
    private readonly modelId: string,
  ) {}

  async handleTurn(
    input: ChatTurnRequest,
    mode: RuntimeMode,
    requestId?: string,
  ): Promise<ChatTurnResponse> {
    const perception = this.perceptionEngine.analyse({
      userText: input.userText,
      source: "chat",
    });
    const decision = this.decisionEngine.decide(perception);

    const documents = await this.personaLoader.loadForScene(perception.scene);
    const retrieval =
      decision.retrievePersonaMemory || decision.retrieveIndexedMemory
        ? await this.safeRetrieve({
          threadId: input.threadId,
          relationshipId: input.relationshipId,
          query: input.userText,
          manualMemoryIds: input.insertedMemoryIds,
          limit: Math.max(4, decision.topK + 2),
          profile: "chat",
          requestId,
        })
        : this.emptyRetrieval("chat", input.userText);
    const visibleMemories = retrieval.displayableMemories.map((memory) =>
      this.messageMapper.toMemoryCapsuleFromProjection(memory),
    );
    const visibleMemorySummaries = retrieval.displayableMemories.map(
      (memory) => `${memory.title}: ${memory.summary}`,
    );

    const prompt = this.promptAssembler.assemble({
      mode,
      taskType: perception.taskType,
      scene: perception.scene,
      responseStrategy: decision.responseStrategy,
      shouldShortReply: decision.shouldShortReply,
      suggestionRatio: perception.suggestionRatio,
      emotionalIntensity: perception.emotionalIntensity,
      visibleMemorySummaries,
      personaMemoryHits: retrieval.hiddenChunks,
      documents,
    });

    const payload = this.expressionComposer.composeChat({
      userText: input.userText,
      perception,
      decision,
      visibleMemorySummaries,
    });

    this.traceLogger.writePrompt({
      threadId: input.threadId,
      requestId,
      mode,
      scene: perception.scene,
      taskType: perception.taskType,
      promptExcerpt: prompt.systemPrompt.slice(0, 1600),
      blockedTerms: [],
      updatedAt: new Date().toISOString(),
    });

    this.traceLogger.writeRetrieval({
      threadId: input.threadId,
      requestId,
      profile: retrieval.profile,
      querySummary: retrieval.querySummary,
      selectedSources: retrieval.selectedSources,
      retrievedFiles: retrieval.retrievedFiles,
      indexedMemoryIds: retrieval.indexedMemoryIds,
      displayedMemoryIds: retrieval.displayedMemoryIds,
      hiddenContextFiles: retrieval.hiddenContextFiles,
      topMatches: retrieval.topMatches,
      updatedAt: new Date().toISOString(),
    });

    try {
      const llmResponse = await this.llmProvider.generateText({
        threadId: input.threadId,
        title: `映刻-${input.relationshipId}`,
        systemPrompt: prompt.systemPrompt,
        userPayload: payload.userPayload,
        mode,
      });

      const guarded = this.antiLeakPolicy.guardOutput(llmResponse.text);
      this.traceLogger.writePrompt({
        threadId: input.threadId,
        requestId,
        mode,
        scene: perception.scene,
        taskType: perception.taskType,
        promptExcerpt: prompt.systemPrompt.slice(0, 1600),
        blockedTerms: guarded.blockedTerms,
        updatedAt: new Date().toISOString(),
      });
      this.traceLogger.writeSession({
        threadId: input.threadId,
        requestId,
        sessionId: llmResponse.sessionId,
        providerId: llmResponse.providerId,
        modelId: llmResponse.modelId,
        updatedAt: new Date().toISOString(),
      });

      return {
        assistantText: guarded.text,
        citedMemoryIds: retrieval.displayedMemoryIds,
        insertedMemories: visibleMemories,
        status: "completed",
      };
    } catch (error) {
      this.traceLogger.noteError(input.threadId, error, this.providerId, this.modelId, requestId);
      throw error;
    }
  }

  private async safeRetrieve(input: {
    threadId: string;
    relationshipId: string;
    query: string;
    manualMemoryIds: string[];
    limit: number;
    profile: RetrievalProfile;
    requestId?: string;
  }): Promise<RetrievalResult> {
    try {
      return await this.retrievalService.retrieve({
        profile: input.profile,
        relationshipId: input.relationshipId,
        query: input.query,
        manualMemoryIds: input.manualMemoryIds,
        limit: input.limit,
      });
    } catch (error) {
      this.traceLogger.writeRetrieval({
        threadId: input.threadId,
        requestId: input.requestId,
        profile: input.profile,
        querySummary: input.query.slice(0, 160),
        selectedSources: [],
        retrievedFiles: [],
        indexedMemoryIds: [],
        displayedMemoryIds: [],
        hiddenContextFiles: [],
        topMatches: [],
        updatedAt: new Date().toISOString(),
      });
      this.traceLogger.noteError(input.threadId, error, this.providerId, this.modelId, input.requestId);
      return this.emptyRetrieval(input.profile, input.query);
    }
  }

  private emptyRetrieval(profile: RetrievalProfile, query: string): RetrievalResult {
    return {
      profile,
      querySummary: query.slice(0, 160),
      selectedSources: [],
      displayableMemories: [],
      hiddenChunks: [],
      retrievedFiles: [],
      indexedMemoryIds: [],
      displayedMemoryIds: [],
      hiddenContextFiles: [],
      topMatches: [],
    };
  }
}
