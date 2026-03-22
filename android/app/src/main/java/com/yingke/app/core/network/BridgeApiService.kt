package com.yingke.app.core.network

import okhttp3.MultipartBody
import okhttp3.RequestBody
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.Multipart
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Part

data class IndexMemoriesRequest(
    val items: List<MemoryProjectionInput>,
)

data class IndexMemoriesResponse(
    val indexed: Int,
    val memoryIds: List<String>,
)

data class SearchMemoriesResponse(
    val items: List<MemorySearchMatch>,
)

interface BridgeApiService {
    @GET("v1/health")
    suspend fun health(): HealthStatus

    @POST("v1/memories/index")
    suspend fun indexMemories(@Body request: IndexMemoriesRequest): IndexMemoriesResponse

    @POST("v1/memories/ingest/text")
    suspend fun ingestTextMemory(@Body request: MemoryIngestTextRequest): Response<MemoryIngestResult>

    @Multipart
    @POST("v1/memories/ingest/image")
    suspend fun ingestImageMemory(
        @Part file: MultipartBody.Part,
        @Part("relationshipId") relationshipId: RequestBody,
        @Part("occurredAt") occurredAt: RequestBody,
        @Part("tags") tags: RequestBody,
        @Part("note") note: RequestBody,
    ): Response<MemoryIngestResult>

    @Multipart
    @POST("v1/memories/ingest/document")
    suspend fun ingestDocumentMemory(
        @Part file: MultipartBody.Part,
        @Part("relationshipId") relationshipId: RequestBody,
        @Part("occurredAt") occurredAt: RequestBody,
        @Part("tags") tags: RequestBody,
        @Part("note") note: RequestBody,
    ): Response<MemoryIngestResult>

    @POST("v1/memories/search")
    suspend fun searchMemories(
        @Body request: MemorySearchRequestBody,
    ): SearchMemoriesResponse

    @POST("v1/chat/turn")
    suspend fun chatTurn(@Body request: ChatTurnRequest): Response<ChatTurnResult>

    @POST("v1/simulation/run")
    suspend fun runSimulation(@Body request: SimulationRunRequest): Response<SimulationRunResult>

    @GET("v1/debug/health")
    suspend fun debugHealth(): DebugHealthStatus

    @GET("v1/debug/session/{threadId}")
    suspend fun debugSession(@Path("threadId") threadId: String): DebugSessionSummary

    @GET("v1/debug/prompt/{threadId}")
    suspend fun debugPrompt(@Path("threadId") threadId: String): DebugPromptSummary

    @GET("v1/debug/retrieval/{threadId}")
    suspend fun debugRetrieval(@Path("threadId") threadId: String): DebugRetrievalSummary

    @GET("v1/debug/persona")
    suspend fun debugPersona(): PersonaDebugSummary
}

data class MemorySearchRequestBody(
    val relationshipId: String,
    val query: String,
    val limit: Int = 5,
)
