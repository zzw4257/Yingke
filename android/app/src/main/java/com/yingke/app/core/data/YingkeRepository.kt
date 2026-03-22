package com.yingke.app.core.data

import com.yingke.app.core.model.MemoryCapsule
import com.yingke.app.core.model.YingkeSnapshot
import kotlinx.coroutines.flow.StateFlow

interface YingkeRepository {
    val snapshot: StateFlow<YingkeSnapshot>

    fun memoryById(memoryId: String): MemoryCapsule?
    fun updateSimulationDraft(draft: String)
    fun insertMemoryIntoDraft(memoryId: String)
    suspend fun saveTextMemory(
        existingMemoryId: String? = null,
        title: String,
        summary: String,
        recallCue: String,
    ): MemoryCapsule
    suspend fun ingestImageMemory(
        fileName: String,
        mimeType: String,
        bytes: ByteArray,
        note: String,
    ): MemoryCapsule
    suspend fun ingestDocumentMemory(
        fileName: String,
        mimeType: String,
        bytes: ByteArray,
        note: String,
    ): MemoryCapsule
    suspend fun sendChatTurn(text: String, mode: String = "default")
    suspend fun retryLastChatTurn()
    suspend fun runSimulation()
}
