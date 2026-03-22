import type { ChatTurnRequest, ChatTurnResponse } from "../contracts/schemas.js";
import type { RuntimeMode } from "../runtime/ModeManager.js";
import type { ConversationOrchestrator } from "./ConversationOrchestrator.js";

export class ChatService {
  constructor(private readonly orchestrator: ConversationOrchestrator) {}

  async run(input: ChatTurnRequest, mode: RuntimeMode, requestId?: string): Promise<ChatTurnResponse> {
    return this.orchestrator.handleTurn(input, mode, requestId);
  }
}
