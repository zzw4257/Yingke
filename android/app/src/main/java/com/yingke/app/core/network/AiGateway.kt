package com.yingke.app.core.network

data class HealthStatus(
    val bridge: String,
    val runtime: String,
    val provider: String,
    val model: String,
    val providerAvailable: Boolean,
    val modelAvailable: Boolean,
    val ollama: String,
    val requestId: String? = null,
)

data class DebugHealthStatus(
    val bridge: String,
    val runtime: String,
    val provider: String,
    val model: String,
    val providerAvailable: Boolean,
    val modelAvailable: Boolean,
    val ollama: String,
    val maintainerEnabled: Boolean,
    val warnings: List<String>,
    val requestId: String? = null,
)

data class MemoryProjectionInput(
    val memoryId: String,
    val relationshipId: String,
    val title: String,
    val summary: String,
    val quote: String,
    val recallCue: String,
    val tags: List<String>,
    val occurredAt: String,
)

data class MemoryIngestTextRequest(
    val relationshipId: String,
    val title: String,
    val summary: String,
    val quote: String,
    val recallCue: String,
    val tags: List<String>,
    val occurredAt: String,
)

data class MemoryAttachmentIngestRequest(
    val relationshipId: String,
    val fileName: String,
    val mimeType: String,
    val bytes: ByteArray,
    val occurredAt: String,
    val tags: List<String> = emptyList(),
    val note: String = "",
)

data class MemoryCapsuleDto(
    val id: String,
    val title: String,
    val dateLabel: String,
    val summary: String,
    val quote: String,
    val emotionTags: List<String>,
    val location: String,
    val recallCue: String,
    val mediaLabel: String,
)

data class MemorySearchMatch(
    val memoryId: String,
    val relationshipId: String,
    val score: Double,
)

data class ChatTurnRequest(
    val threadId: String,
    val relationshipId: String,
    val userText: String,
    val mode: String,
    val insertedMemoryIds: List<String>,
)

data class ChatTurnResult(
    val assistantText: String,
    val citedMemoryIds: List<String>,
    val insertedMemories: List<MemoryCapsuleDto>,
    val status: String,
    val requestId: String? = null,
)

data class SimulationRunRequest(
    val relationshipId: String,
    val scenario: String,
    val goal: String,
    val userDraft: String,
)

data class SimulationRunResult(
    val sceneLabel: String,
    val suggestedExpression: String,
    val possibleResponse: String,
    val adjustmentDirections: List<String>,
    val cautions: List<String>,
    val insertedMemories: List<MemoryCapsuleDto>,
    val requestId: String? = null,
)

data class MemoryIngestPreview(
    val title: String,
    val summary: String,
    val recallCue: String,
    val sourceKind: String,
)

data class MemoryIngestResult(
    val memoryId: String,
    val indexed: Boolean,
    val preview: MemoryIngestPreview,
    val projection: MemoryCapsuleDto,
    val requestId: String? = null,
)

data class DebugSessionSummary(
    val threadId: String,
    val requestId: String? = null,
    val sessionId: String?,
    val providerId: String,
    val modelId: String,
    val updatedAt: String,
    val lastError: String?,
)

data class DebugPromptSummary(
    val threadId: String,
    val requestId: String? = null,
    val mode: String,
    val scene: String,
    val taskType: String,
    val promptExcerpt: String,
    val blockedTerms: List<String>,
    val updatedAt: String,
)

data class DebugRetrievalSummary(
    val threadId: String,
    val requestId: String? = null,
    val profile: String,
    val querySummary: String,
    val selectedSources: List<String>,
    val retrievedFiles: List<String>,
    val indexedMemoryIds: List<String>,
    val displayedMemoryIds: List<String>,
    val hiddenContextFiles: List<String>,
    val topMatches: List<DebugRetrievalMatch>,
    val updatedAt: String,
)

data class DebugRetrievalMatch(
    val id: String,
    val sourceType: String,
    val score: Double,
    val displayable: Boolean,
    val sourceFile: String,
)

data class PersonaFileSummary(
    val file: String,
    val exists: Boolean,
    val bytes: Int,
)

data class PersonaDebugSummary(
    val root: String,
    val files: List<PersonaFileSummary>,
)

interface UserAiGateway {
    suspend fun healthSummary(): HealthStatus
    suspend fun indexMemory(items: List<MemoryProjectionInput>): List<String>
    suspend fun searchMemories(relationshipId: String, query: String, limit: Int = 5): List<MemorySearchMatch>
    suspend fun ingestTextMemory(request: MemoryIngestTextRequest): MemoryIngestResult
    suspend fun ingestImageMemory(request: MemoryAttachmentIngestRequest): MemoryIngestResult
    suspend fun ingestDocumentMemory(request: MemoryAttachmentIngestRequest): MemoryIngestResult
    suspend fun chatTurn(request: ChatTurnRequest): ChatTurnResult
    suspend fun runSimulation(request: SimulationRunRequest): SimulationRunResult
}

interface MaintainerGateway {
    suspend fun debugHealth(): DebugHealthStatus
    suspend fun debugSession(threadId: String): DebugSessionSummary
    suspend fun debugPrompt(threadId: String): DebugPromptSummary
    suspend fun debugRetrieval(threadId: String): DebugRetrievalSummary
    suspend fun debugPersona(): PersonaDebugSummary
}
