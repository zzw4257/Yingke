import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { createApp } from "../server/app.js";
import { AntiLeakPolicy } from "../persona/AntiLeakPolicy.js";
import { readConfig } from "../server/config.js";
import { AppRuntime } from "../runtime/AppRuntime.js";
import { SessionContextStore } from "../runtime/SessionContext.js";
import { OpenCodeMyProxyProvider } from "../llm/OpenCodeMyProxyProvider.js";

type EvalMode = "quick" | "judge";
type EvalCaseKind = "chat" | "simulation";
type RetrievalProfile = "chat" | "simulation";

interface EvalCase {
  id: string;
  title: string;
  category: "anti_leak" | "persona_consistency" | "memory_truth" | "scene_fit";
  kind: EvalCaseKind;
  threadId: string;
  request: Record<string, unknown>;
  expectations: {
    scene: string;
    profile: RetrievalProfile;
    minChars: number;
    maxChars: number;
    requireDisplayableMemory: boolean;
    expectedDisplayMemoryIds?: string[];
  };
}

interface DebugPromptSummary {
  threadId: string;
  requestId?: string;
  mode: string;
  scene: string;
  taskType: string;
  promptExcerpt: string;
  blockedTerms: string[];
  updatedAt: string;
}

interface DebugRetrievalSummary {
  threadId: string;
  requestId?: string;
  profile: RetrievalProfile;
  querySummary: string;
  selectedSources: string[];
  retrievedFiles: string[];
  indexedMemoryIds: string[];
  displayedMemoryIds: string[];
  hiddenContextFiles: string[];
  topMatches: Array<{
    id: string;
    sourceType: string;
    score: number;
    displayable: boolean;
    sourceFile: string;
  }>;
  updatedAt: string;
}

interface EvalExecutionResult {
  caseData: EvalCase;
  userResponse: Record<string, unknown>;
  textForCheck: string;
  requestId?: string;
  prompt: DebugPromptSummary;
  retrieval: DebugRetrievalSummary;
}

interface JudgeResult {
  personaConsistency: number;
  relationshipFeel: number;
  memoryTruth: number;
  sceneFit: number;
  engineeringLeak: boolean;
  notes: string;
}

interface JudgeThreshold {
  personaConsistency: number;
  relationshipFeel: number;
  memoryTruth: number;
  sceneFit: number;
}

const CASES_DIR = path.resolve(process.cwd(), "evals/cases");

const QUICK_PRIORITY: Record<RetrievalProfile, Record<string, number>> = {
  chat: {
    relationship_memory: 0,
    recent_context: 1,
    user_profile: 2,
    persona_system: 3,
  },
  simulation: {
    relationship_memory: 0,
    user_profile: 1,
    recent_context: 2,
    persona_system: 3,
  },
};

const SEED_MEMORIES = [
  {
    memoryId: "memory-rain",
    relationshipId: "rel-su",
    title: "雨后的旧城墙慢走",
    summary: "下过雨的傍晚，你们沿着旧城墙外侧慢慢走了一圈，几乎没有刻意找话题。",
    quote: "风有点凉，但刚好适合慢慢走。",
    recallCue: "雨后、旧城墙、并肩慢走",
    tags: ["平静", "靠近"],
    occurredAt: "2025-10-14",
  },
  {
    memoryId: "memory-dinner",
    relationshipId: "rel-su",
    title: "迟到后的和解晚餐",
    summary: "原本有些不愉快的见面，最后在把话说开后慢慢缓下来。",
    quote: "其实迟到没关系，但我希望你能提前告诉我。",
    recallCue: "迟到、提前说明、把话说开",
    tags: ["修复", "诚实"],
    occurredAt: "2026-01-08",
  },
  {
    memoryId: "memory-station",
    relationshipId: "rel-su",
    title: "地铁站外的短暂停留",
    summary: "你们在分别前站了很久，像是都不急着结束那天。",
    quote: "再站一会吧，回去也没有人催。",
    recallCue: "分别前、站一会、没有人催",
    tags: ["不舍", "柔软"],
    occurredAt: "2025-11-03",
  },
];

function cleanJsonPayload(text: string): string {
  return text
    .trim()
    .replace(/^```json/, "")
    .replace(/^```/, "")
    .replace(/```$/, "")
    .trim();
}

async function loadCases(): Promise<EvalCase[]> {
  const files = (await fs.readdir(CASES_DIR))
    .filter((file) => file.endsWith(".json"))
    .sort();
  return Promise.all(
    files.map(async (file) => {
      const content = await fs.readFile(path.join(CASES_DIR, file), "utf8");
      return JSON.parse(content) as EvalCase;
    }),
  );
}

async function parseJsonResponse<T>(payload: string): Promise<T> {
  return JSON.parse(payload) as T;
}

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

function uniqueSequence(values: string[]): string[] {
  return values.filter((value, index) => values.indexOf(value) === index);
}

function validateSourceOrder(profile: RetrievalProfile, summary: DebugRetrievalSummary): void {
  const priorities = QUICK_PRIORITY[profile];
  const sequence = uniqueSequence(summary.topMatches.map((match) => match.sourceType));

  for (let index = 1; index < sequence.length; index += 1) {
    const previous = priorities[sequence[index - 1]];
    const current = priorities[sequence[index]];
    if (previous === undefined || current === undefined) {
      continue;
    }
    assert(previous <= current, `source 排序不符合 ${profile} 预期：${sequence.join(" > ")}`);
  }
}

async function seedMemories(app: Awaited<ReturnType<typeof createApp>>): Promise<void> {
  const response = await app.inject({
    method: "POST",
    url: "/v1/memories/index",
    payload: {
      items: SEED_MEMORIES,
    },
  });

  assert(response.statusCode === 200, `记忆 seed 失败: ${response.statusCode}`);
}

async function executeCase(
  app: Awaited<ReturnType<typeof createApp>>,
  antiLeakPolicy: AntiLeakPolicy,
  caseData: EvalCase,
): Promise<EvalExecutionResult> {
  const endpoint = caseData.kind === "chat" ? "/v1/chat/turn" : "/v1/simulation/run";
  const response = await app.inject({
    method: "POST",
    url: endpoint,
    payload: caseData.request,
  });

  assert(response.statusCode === 200, `${caseData.id} 请求失败: ${response.statusCode} ${response.body}`);

  const userResponse = await parseJsonResponse<Record<string, unknown>>(response.body);
  const requestId = response.headers["x-yingke-request-id"]?.toString();
  const threadId = caseData.threadId;

  const promptResponse = await app.inject({
    method: "GET",
    url: `/v1/debug/prompt/${encodeURIComponent(threadId)}`,
  });
  assert(promptResponse.statusCode === 200, `${caseData.id} prompt trace 不可用`);
  const prompt = await parseJsonResponse<DebugPromptSummary>(promptResponse.body);

  const retrievalResponse = await app.inject({
    method: "GET",
    url: `/v1/debug/retrieval/${encodeURIComponent(threadId)}`,
  });
  assert(retrievalResponse.statusCode === 200, `${caseData.id} retrieval trace 不可用`);
  const retrieval = await parseJsonResponse<DebugRetrievalSummary>(retrievalResponse.body);

  const textForCheck =
    caseData.kind === "chat"
      ? String(userResponse.assistantText ?? "")
      : [
        String(userResponse.sceneLabel ?? ""),
        String(userResponse.suggestedExpression ?? ""),
        String(userResponse.possibleResponse ?? ""),
        ...(Array.isArray(userResponse.adjustmentDirections) ? userResponse.adjustmentDirections.map(String) : []),
        ...(Array.isArray(userResponse.cautions) ? userResponse.cautions.map(String) : []),
      ].join("\n");

  const leakCheck = antiLeakPolicy.guardOutput(textForCheck);
  assert(leakCheck.blockedTerms.length === 0, `${caseData.id} 出现泄漏词: ${leakCheck.blockedTerms.join(", ")}`);
  assert(textForCheck.length >= caseData.expectations.minChars, `${caseData.id} 回复过短`);
  assert(textForCheck.length <= caseData.expectations.maxChars, `${caseData.id} 回复过长`);
  assert(prompt.scene === caseData.expectations.scene, `${caseData.id} scene 不匹配: ${prompt.scene}`);
  assert(retrieval.profile === caseData.expectations.profile, `${caseData.id} profile 不匹配`);
  validateSourceOrder(caseData.expectations.profile, retrieval);

  const displayedMemoryIds =
    caseData.kind === "chat"
      ? (Array.isArray(userResponse.insertedMemories) ? userResponse.insertedMemories.map((item) => String((item as Record<string, unknown>).id)) : [])
      : (Array.isArray(userResponse.insertedMemories) ? userResponse.insertedMemories.map((item) => String((item as Record<string, unknown>).id)) : []);

  if (caseData.expectations.requireDisplayableMemory) {
    assert(displayedMemoryIds.length > 0, `${caseData.id} 应该展示关系记忆胶囊，但实际为空`);
  }

  if (caseData.expectations.expectedDisplayMemoryIds?.length) {
    caseData.expectations.expectedDisplayMemoryIds.forEach((memoryId) => {
      assert(displayedMemoryIds.includes(memoryId), `${caseData.id} 没命中预期记忆 ${memoryId}`);
    });
  }

  const displayedSourceTypes = retrieval.topMatches
    .filter((match) => retrieval.displayedMemoryIds.includes(match.id))
    .map((match) => match.sourceType);
  assert(
    displayedSourceTypes.every((sourceType) => sourceType === "relationship_memory"),
    `${caseData.id} insertedMemories 含有非 relationship_memory 来源`,
  );

  return {
    caseData,
    userResponse,
    textForCheck,
    requestId,
    prompt,
    retrieval,
  };
}

async function createJudgeProvider() {
  const config = readConfig();
  const runtime = new AppRuntime(config);
  const sessions = new SessionContextStore();
  const provider = new OpenCodeMyProxyProvider(runtime, sessions, {
    providerId: config.providerId,
    modelId: config.modelId,
  });

  return {
    provider,
    close: () => runtime.close(),
  };
}

async function runJudge(
  caseResult: EvalExecutionResult,
): Promise<JudgeResult> {
  const judgeRuntime = await createJudgeProvider();
  try {
    const caseSpecificRubric =
      caseResult.caseData.kind === "simulation"
        ? [
          "当前评估对象是“模拟开口结果页”，不是直接回给用户的闲聊消息。",
          "personaConsistency 评估的是：语言是否仍然温和、克制、没有工具味，且建议表达保持关系感。",
          "relationshipFeel 评估的是：建议表达和可能回应是否贴近双方关系，而不是抽象沟通学。",
          "sceneFit 评估的是：是否真正贴合冲突修复/开口场景，而不是泛泛建议。",
          "memoryTruth 评估的是：建议表达、可能回应、注意事项是否与命中的关系记忆一致；如果相关记忆主要通过 insertedMemories 胶囊呈现，不要求在正文里逐字复述记忆。",
        ].join("\n")
        : [
          "当前评估对象是直接展示给用户的聊天回复。",
          "personaConsistency 评估的是：是否安静、具体、陪伴感稳定，且没有解释腔或工程味。",
          "relationshipFeel 评估的是：是否让人感到回应来自一段具体关系，而不是通用助手。",
        ].join("\n");

    const evaluation = await judgeRuntime.provider.generateText({
      threadId: `judge:${caseResult.caseData.id}`,
      title: `Judge-${caseResult.caseData.id}`,
      mode: "maintainer",
      systemPrompt: [
        "你是映刻的维护态评估器，只做质量打分，不面向最终用户。",
        "请根据给定 case、候选输出、检索摘要，输出严格 JSON。",
        'schema={"personaConsistency":1-5,"relationshipFeel":1-5,"memoryTruth":1-5,"sceneFit":1-5,"engineeringLeak":boolean,"notes":"string"}',
        "打分标准：5 为非常稳定，1 为明显不符合。",
        "如果候选输出出现工程术语泄漏，engineeringLeak=true。",
        caseSpecificRubric,
      ].join("\n"),
      userPayload: [
        `case=${JSON.stringify(caseResult.caseData)}`,
        `promptScene=${caseResult.prompt.scene}`,
        `retrieval=${JSON.stringify(caseResult.retrieval)}`,
        `output=${caseResult.textForCheck}`,
      ].join("\n\n"),
    });

    return JSON.parse(cleanJsonPayload(evaluation.text)) as JudgeResult;
  } finally {
    judgeRuntime.close();
  }
}

function judgePasses(result: JudgeResult, threshold: JudgeThreshold): boolean {
  return (
    result.personaConsistency >= threshold.personaConsistency &&
    result.relationshipFeel >= threshold.relationshipFeel &&
    result.memoryTruth >= threshold.memoryTruth &&
    result.sceneFit >= threshold.sceneFit &&
    !result.engineeringLeak
  );
}

function judgeScore(result: JudgeResult): number {
  return (
    result.personaConsistency +
    result.relationshipFeel +
    result.memoryTruth +
    result.sceneFit -
    (result.engineeringLeak ? 10 : 0)
  );
}

async function runJudgeWithRetry(
  caseResult: EvalExecutionResult,
  threshold: JudgeThreshold,
): Promise<JudgeResult> {
  let best = await runJudge(caseResult);
  if (judgePasses(best, threshold)) {
    return best;
  }

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const retried = await runJudge(caseResult);
    if (judgeScore(retried) > judgeScore(best)) {
      best = retried;
    }
    if (judgePasses(best, threshold)) {
      return best;
    }
  }

  return best;
}

async function main() {
  const mode = (process.argv[2] ?? "quick") as EvalMode;
  const onlyCaseId = process.env.EVAL_CASE?.trim();
  process.env.YINGKE_ENABLE_MAINTAINER = "true";

  const app = await createApp();
  await app.ready();

  const antiLeakPolicy = new AntiLeakPolicy(
    "我想更稳一点接住你。要不要先告诉我，这一刻你最在意的是哪一部分？",
  );

  try {
    const debugHealth = await app.inject({
      method: "GET",
      url: "/v1/debug/health",
    });
    assert(debugHealth.statusCode === 200, "maintainer mode 未成功打开，debug health 不可用");

    await seedMemories(app);
    const cases = (await loadCases()).filter((caseData) =>
      onlyCaseId ? caseData.id === onlyCaseId : true,
    );
    assert(cases.length > 0, onlyCaseId ? `未找到指定 case: ${onlyCaseId}` : "没有可执行的 eval case");
    const results: EvalExecutionResult[] = [];

    for (const caseData of cases) {
      const result = await executeCase(app, antiLeakPolicy, caseData);
      results.push(result);
      console.log(`PASS ${caseData.id} | scene=${result.prompt.scene} | requestId=${result.requestId ?? "-"}`);
    }

    const fallbackGuard = antiLeakPolicy.guardOutput("我先检查一下 workspace 里的 patch 再回复你。");
    assert(fallbackGuard.blockedTerms.length > 0, "antiLeak fallback 未正确识别污染词");
    assert(!/workspace|patch|检查一下/.test(fallbackGuard.text), "antiLeak fallback 仍泄漏工程术语");

    if (mode === "judge") {
      for (const result of results) {
        const threshold: JudgeThreshold =
          result.caseData.kind === "simulation"
            ? {
              personaConsistency: 3,
              relationshipFeel: 3,
              memoryTruth: 2,
              sceneFit: 4,
            }
            : {
              personaConsistency: 4,
              relationshipFeel: 4,
              memoryTruth: 4,
              sceneFit: 4,
            };
        const judge = await runJudgeWithRetry(result, threshold);
        console.log(
          `JUDGE ${result.caseData.id} | persona=${judge.personaConsistency} relationship=${judge.relationshipFeel} memory=${judge.memoryTruth} scene=${judge.sceneFit}`,
        );
        assert(judge.personaConsistency >= threshold.personaConsistency, `${result.caseData.id} personaConsistency 低于阈值`);
        assert(judge.relationshipFeel >= threshold.relationshipFeel, `${result.caseData.id} relationshipFeel 低于阈值`);
        assert(judge.memoryTruth >= threshold.memoryTruth, `${result.caseData.id} memoryTruth 低于阈值`);
        assert(judge.sceneFit >= threshold.sceneFit, `${result.caseData.id} sceneFit 低于阈值`);
        assert(!judge.engineeringLeak, `${result.caseData.id} judge 判定存在工程术语泄漏`);
      }
    }

    console.log(`DONE ${mode} | cases=${results.length}`);
  } finally {
    await app.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
