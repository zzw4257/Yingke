export interface SimulationRunInput {
  relationshipId: string;
  scenario: string;
  goal: string;
  userDraft: string;
}

export interface SimulationRunResult {
  suggestedDraft: string;
  warmthScore: number;
  feedbackSummary: string;
  citedMemoryIds: string[];
  traceId: string;
}

export interface SimulationEngine {
  run(input: SimulationRunInput): Promise<SimulationRunResult>;
}

export class MockSimulationEngine implements SimulationEngine {
  async run(input: SimulationRunInput): Promise<SimulationRunResult> {
    return {
      suggestedDraft: `${input.userDraft} 我不是想把气氛弄糟，只是希望下次我们可以更提前地对齐一下。`,
      warmthScore: 78,
      feedbackSummary: "表达已经较为克制，保留了感受与期待，下一步可以再增加一点继续对话的余地。",
      citedMemoryIds: [],
      traceId: `simulation-${Date.now()}`,
    };
  }
}
