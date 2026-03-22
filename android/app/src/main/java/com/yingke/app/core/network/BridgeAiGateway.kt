package com.yingke.app.core.network

import java.io.IOException
import javax.inject.Inject
import javax.inject.Singleton
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.toRequestBody
import retrofit2.Response

@Singleton
class BridgeAiGateway @Inject constructor(
    private val apiService: BridgeApiService,
) : UserAiGateway, MaintainerGateway {
    override suspend fun healthSummary(): HealthStatus = apiService.health()

    override suspend fun indexMemory(items: List<MemoryProjectionInput>): List<String> {
        return apiService.indexMemories(IndexMemoriesRequest(items)).memoryIds
    }

    override suspend fun ingestTextMemory(request: MemoryIngestTextRequest): MemoryIngestResult {
        val response = apiService.ingestTextMemory(request)
        val body = response.requireBody()
        return body.copy(requestId = response.requestId())
    }

    override suspend fun ingestImageMemory(request: MemoryAttachmentIngestRequest): MemoryIngestResult {
        val response = apiService.ingestImageMemory(
            file = request.toMultipartPart(),
            relationshipId = request.relationshipId.toPart(),
            occurredAt = request.occurredAt.toPart(),
            tags = request.tags.joinToString(",").toPart(),
            note = request.note.toPart(),
        )
        val body = response.requireBody()
        return body.copy(requestId = response.requestId())
    }

    override suspend fun ingestDocumentMemory(request: MemoryAttachmentIngestRequest): MemoryIngestResult {
        val response = apiService.ingestDocumentMemory(
            file = request.toMultipartPart(),
            relationshipId = request.relationshipId.toPart(),
            occurredAt = request.occurredAt.toPart(),
            tags = request.tags.joinToString(",").toPart(),
            note = request.note.toPart(),
        )
        val body = response.requireBody()
        return body.copy(requestId = response.requestId())
    }

    override suspend fun searchMemories(
        relationshipId: String,
        query: String,
        limit: Int,
    ): List<MemorySearchMatch> {
        return apiService.searchMemories(
            request = MemorySearchRequestBody(
                relationshipId = relationshipId,
                query = query,
                limit = limit,
            ),
        ).items
    }

    override suspend fun chatTurn(request: ChatTurnRequest): ChatTurnResult {
        val response = apiService.chatTurn(request)
        val body = response.requireBody()
        return body.copy(requestId = response.requestId())
    }

    override suspend fun runSimulation(request: SimulationRunRequest): SimulationRunResult {
        val response = apiService.runSimulation(request)
        val body = response.requireBody()
        return body.copy(requestId = response.requestId())
    }

    override suspend fun debugHealth(): DebugHealthStatus = apiService.debugHealth()

    override suspend fun debugSession(threadId: String): DebugSessionSummary = apiService.debugSession(threadId)

    override suspend fun debugPrompt(threadId: String): DebugPromptSummary = apiService.debugPrompt(threadId)

    override suspend fun debugRetrieval(threadId: String): DebugRetrievalSummary = apiService.debugRetrieval(threadId)

    override suspend fun debugPersona(): PersonaDebugSummary = apiService.debugPersona()
}

private fun MemoryAttachmentIngestRequest.toMultipartPart(): MultipartBody.Part {
    val mediaType = mimeType.toMediaTypeOrNull() ?: "application/octet-stream".toMediaTypeOrNull()
    val body = bytes.toRequestBody(mediaType)
    return MultipartBody.Part.createFormData("file", fileName, body)
}

private fun String.toPart() = toRequestBody("text/plain".toMediaTypeOrNull())

private fun <T> Response<T>.requireBody(): T {
    if (!isSuccessful) {
        throw IOException("Bridge request failed with ${code()}")
    }
    return body() ?: throw IOException("Bridge response body is empty.")
}

private fun <T> Response<T>.requestId(): String? = headers()["X-Yingke-Request-Id"]
