import type { SimulationRunRequest, SimulationRunResponse } from "../contracts/schemas.js";
import type { LLMProvider } from "../llm/LLMProvider.js";
import type { PromptAssembler } from "../persona/PromptAssembler.js";
import type { PersonaLoader } from "../persona/PersonaLoader.js";
import type { AntiLeakPolicy } from "../persona/AntiLeakPolicy.js";
import type { PerceptionEngine } from "../chat/PerceptionEngine.js";
import type { DecisionEngine } from "../chat/DecisionEngine.js";
import type { ExpressionComposer } from "../chat/ExpressionComposer.js";
import type { RetrievalResult, RetrievalService } from "../memory/RetrievalService.js";
import type { MessageMapper } from "../chat/MessageMapper.js";
import type { RuntimeMode } from "../runtime/ModeManager.js";
import type { TraceLogger } from "../debug/TraceLogger.js";

function cleanJsonPayload(text: string): string {
  return text
    .trim()
    .replace(/^```json/, "")
    .replace(/^```/, "")
    .replace(/```$/, "")
    .trim();
}

export class SimulateOpeningService {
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

  async run(
    input: SimulationRunRequest,
    mode: RuntimeMode,
    requestId?: string,
  ): Promise<SimulationRunResponse> {
    const threadId = `simulate:${input.relationshipId}`;
    const retrievalQuery = `${input.scenario}\n${input.goal}\n${input.userDraft}`;
    const perception = this.perceptionEngine.analyse({
      userText: `${input.scenario}\n${input.userDraft}`,
      goal: input.goal,
      source: "simulate",
    });
    const decision = this.decisionEngine.decide(perception);
    const documents = await this.personaLoader.loadForScene(perception.scene);
    const retrieval = await this.safeRetrieve({
      threadId,
      relationshipId: input.relationshipId,
      query: retrievalQuery,
      limit: Math.max(4, decision.topK + 2),
      requestId,
    });
    const visibleMemorySummaries = retrieval.displayableMemories.map(
      (memory) => `${memory.title}: ${memory.summary}`,
    );
    const prompt = this.promptAssembler.assemble({
      mode,
      taskType: "simulate",
      scene: perception.scene,
      responseStrategy: [...decision.responseStrategy, "输出结构化结果"],
      shouldShortReply: false,
      suggestionRatio: "high",
      emotionalIntensity: perception.emotionalIntensity,
      visibleMemorySummaries,
      personaMemoryHits: retrieval.hiddenChunks,
      documents,
    });
    const payload = this.expressionComposer.composeSimulation({
      scenario: input.scenario,
      goal: input.goal,
      userDraft: input.userDraft,
      visibleMemorySummaries,
    });

    this.traceLogger.writePrompt({
      threadId,
      requestId,
      mode,
      scene: perception.scene,
      taskType: "simulate",
      promptExcerpt: prompt.systemPrompt.slice(0, 1600),
      blockedTerms: [],
      updatedAt: new Date().toISOString(),
    });
    this.traceLogger.writeRetrieval({
      threadId,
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
      const response = await this.llmProvider.generateText({
        threadId,
        title: `模拟开口-${input.relationshipId}`,
        systemPrompt: prompt.systemPrompt,
        userPayload: payload.userPayload,
        mode,
      });

      const parsed = JSON.parse(cleanJsonPayload(response.text)) as {
        sceneLabel?: string;
        suggestedExpression?: string;
        possibleResponse?: string;
        adjustmentDirections?: string[];
        cautions?: string[];
      };

      const guardedSuggested = this.antiLeakPolicy.guardOutput(parsed.suggestedExpression ?? input.userDraft);
      const guardedResponse = this.antiLeakPolicy.guardOutput(parsed.possibleResponse ?? "对方可能会先解释自己的处境，也可能先安静一下。");

      this.traceLogger.writeSession({
        threadId,
        requestId,
        sessionId: response.sessionId,
        providerId: response.providerId,
        modelId: response.modelId,
        updatedAt: new Date().toISOString(),
      });

      return {
        sceneLabel: parsed.sceneLabel ?? "关系修复场景",
        suggestedExpression: guardedSuggested.text,
        possibleResponse: guardedResponse.text,
        adjustmentDirections: parsed.adjustmentDirections?.slice(0, 3) ?? ["先说感受，再说期待。"],
        cautions: parsed.cautions?.slice(0, 3) ?? ["不要替对方下结论。"],
        insertedMemories: retrieval.displayableMemories.map((memory) =>
          this.messageMapper.toMemoryCapsuleFromProjection(memory),
        ),
      };
    } catch (error) {
      this.traceLogger.noteError(threadId, error, this.providerId, this.modelId, requestId);
      throw error;
    }
  }

  private async safeRetrieve(input: {
    threadId: string;
    relationshipId: string;
    query: string;
    limit: number;
    requestId?: string;
  }): Promise<RetrievalResult> {
    try {
      return await this.retrievalService.retrieve({
        profile: "simulation",
        relationshipId: input.relationshipId,
        query: input.query,
        limit: input.limit,
      });
    } catch (error) {
      this.traceLogger.writeRetrieval({
        threadId: input.threadId,
        requestId: input.requestId,
        profile: "simulation",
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
      return this.emptyRetrieval(input.query);
    }
  }

  private emptyRetrieval(query: string): RetrievalResult {
    return {
      profile: "simulation",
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
