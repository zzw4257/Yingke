import type { RuntimeMode } from "../runtime/ModeManager.js";

export interface GenerateTextInput {
  threadId: string;
  title: string;
  systemPrompt: string;
  userPayload: string;
  mode: RuntimeMode;
}

export interface GenerateTextResult {
  text: string;
  sessionId: string;
  providerId: string;
  modelId: string;
}

export interface LLMProvider {
  generateText(input: GenerateTextInput): Promise<GenerateTextResult>;
}
