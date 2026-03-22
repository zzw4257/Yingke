package com.yingke.app.feature.memory

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.FilterList
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import com.yingke.app.core.model.MemoryCardMode
import com.yingke.app.core.model.MemoryCapsule
import com.yingke.app.core.model.YingkeSnapshot
import com.yingke.app.core.navigation.MainDestination
import com.yingke.app.core.navigation.YingkeRoutes
import com.yingke.app.core.navigation.currentMainDestination
import com.yingke.app.core.navigation.navigateToMain
import com.yingke.app.core.ui.FixedPrimaryActionBar
import com.yingke.app.core.ui.MemoryCapsuleCard
import com.yingke.app.core.ui.MemoryFilterSheet
import com.yingke.app.core.ui.SectionTitle
import com.yingke.app.core.ui.YingkeChip
import com.yingke.app.core.ui.YingkeDetailScaffold
import com.yingke.app.core.ui.YingkeMainScaffold
import kotlinx.coroutines.launch

@Composable
fun MemoryTimelineScreen(
    navController: NavHostController,
    snapshot: YingkeSnapshot,
) {
    var showFilterSheet by rememberSaveable { mutableStateOf(false) }
    val selected = currentMainDestination(navController) ?: MainDestination.MEMORY

    YingkeMainScaffold(
        selectedDestination = selected,
        onNavigate = navController::navigateToMain,
        title = "记忆",
        subtitle = "把共同记忆放在时间里重新看见",
        actions = {
            IconButton(onClick = { showFilterSheet = true }) {
                Icon(Icons.Outlined.FilterList, contentDescription = "筛选")
            }
        },
        floatingActionButton = {
            FloatingActionButton(onClick = { navController.navigate(YingkeRoutes.MemoryNew) }) {
                Icon(Icons.Outlined.Add, contentDescription = "新建记忆")
            }
        },
    ) { paddingValues: PaddingValues ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
                .padding(horizontal = 16.dp),
            contentPadding = PaddingValues(vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            item {
                SectionTitle(
                    title = "时间线",
                    subtitle = "共同记忆不只是存档，它们会在聊天、修复和回看关系时被重新唤起。",
                )
            }
            item {
                androidx.compose.foundation.layout.Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    YingkeChip(label = "全部记忆", selected = true)
                    YingkeChip(label = "最近记忆", selected = false)
                    YingkeChip(label = "已唤起", selected = false)
                }
            }
            items(snapshot.memories) { memory ->
                MemoryCapsuleCard(
                    memory = memory,
                    mode = MemoryCardMode.TIMELINE,
                    onClick = { navController.navigate(YingkeRoutes.memoryDetail(memory.id)) },
                )
            }
        }
    }

    if (showFilterSheet) {
        MemoryFilterSheet(onDismiss = { showFilterSheet = false })
    }
}

@Composable
fun MemoryDetailScreen(
    memory: MemoryCapsule?,
    onBack: () -> Unit,
    onEdit: (String) -> Unit,
) {
    YingkeDetailScaffold(
        title = "记忆详情",
        onBack = onBack,
        bottomBar = {
            memory?.let {
                FixedPrimaryActionBar(
                    label = "编辑记忆",
                    onClick = { onEdit(it.id) },
                )
            }
        },
    ) { paddingValues ->
        if (memory == null) {
            com.yingke.app.core.ui.StateCard(
                modifier = Modifier
                    .padding(paddingValues)
                    .padding(16.dp),
                title = "这段记忆暂时不存在",
                body = "当前原型还没有这条数据，或它尚未被保存。",
            )
        } else {
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(paddingValues)
                    .padding(horizontal = 16.dp),
                contentPadding = PaddingValues(vertical = 16.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                item {
                    SectionTitle(title = memory.title, subtitle = "${memory.dateLabel} · ${memory.location}")
                }
                item {
                    MemoryCapsuleCard(
                        memory = memory,
                        mode = MemoryCardMode.DETAIL_PREVIEW,
                    )
                }
                item {
                    Text("唤起线索", style = MaterialTheme.typography.titleMedium)
                    Text(memory.recallCue, style = MaterialTheme.typography.bodyLarge)
                }
                item {
                    Text("素材形态", style = MaterialTheme.typography.titleMedium)
                    Text(memory.mediaLabel, style = MaterialTheme.typography.bodyLarge)
                }
            }
        }
    }
}

@Composable
fun MemoryWriterScreen(
    title: String,
    initialMemory: MemoryCapsule?,
    onBack: () -> Unit,
    onSave: suspend (title: String, summary: String, recallCue: String) -> Unit,
    onImportImage: suspend (fileName: String, mimeType: String, bytes: ByteArray, note: String) -> Unit,
    onImportDocument: suspend (fileName: String, mimeType: String, bytes: ByteArray, note: String) -> Unit,
    onDone: () -> Unit,
) {
    var topic by rememberSaveable { mutableStateOf(initialMemory?.title.orEmpty()) }
    var summary by rememberSaveable { mutableStateOf(initialMemory?.summary.orEmpty()) }
    var cue by rememberSaveable { mutableStateOf(initialMemory?.recallCue.orEmpty()) }
    var isSubmitting by rememberSaveable { mutableStateOf(false) }
    var feedback by rememberSaveable { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    val note: () -> String = { listOf(summary.trim(), cue.trim()).filter { it.isNotEmpty() }.joinToString("\n") }

    val imagePicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            isSubmitting = true
            feedback = null
            runCatching {
                val file = readPickedFile(context, uri)
                onImportImage(file.name, file.mimeType, file.bytes, note())
            }.onSuccess {
                onDone()
            }.onFailure {
                feedback = it.message ?: "图片导入失败，请稍后再试。"
            }
            isSubmitting = false
        }
    }

    val documentPicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            isSubmitting = true
            feedback = null
            runCatching {
                val file = readPickedFile(context, uri)
                onImportDocument(file.name, file.mimeType, file.bytes, note())
            }.onSuccess {
                onDone()
            }.onFailure {
                feedback = it.message ?: "文档导入失败，请稍后再试。"
            }
            isSubmitting = false
        }
    }

    YingkeDetailScaffold(
        title = title,
        onBack = onBack,
        bottomBar = {
            FixedPrimaryActionBar(
                label = when {
                    isSubmitting -> "正在保存..."
                    initialMemory == null -> "保存记忆"
                    else -> "更新记忆"
                },
                enabled = !isSubmitting,
                onClick = {
                    scope.launch {
                        isSubmitting = true
                        feedback = null
                        runCatching {
                            onSave(topic, summary, cue)
                        }.onSuccess {
                            onDone()
                        }.onFailure {
                            feedback = it.message ?: "保存失败，请稍后再试。"
                        }
                        isSubmitting = false
                    }
                },
            )
        },
    ) { paddingValues ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
                .padding(horizontal = 16.dp),
            contentPadding = PaddingValues(vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            item {
                SectionTitle(
                    title = title,
                    subtitle = "素材录入只服务记忆，不主打语音交互。",
                )
            }
            feedback?.let { message ->
                item {
                    com.yingke.app.core.ui.StateCard(
                        title = "暂时没有完成保存",
                        body = message,
                        isError = true,
                    )
                }
            }
            item {
                OutlinedTextField(
                    modifier = Modifier.fillMaxWidth(),
                    value = topic,
                    onValueChange = { topic = it },
                    label = { Text("记忆主题") },
                )
            }
            item {
                OutlinedTextField(
                    modifier = Modifier.fillMaxWidth(),
                    value = summary,
                    onValueChange = { summary = it },
                    label = { Text("发生了什么") },
                    minLines = 4,
                )
            }
            item {
                OutlinedTextField(
                    modifier = Modifier.fillMaxWidth(),
                    value = cue,
                    onValueChange = { cue = it },
                    label = { Text("唤起线索") },
                    minLines = 3,
                )
            }
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    OutlinedButton(
                        modifier = Modifier.weight(1f),
                        enabled = !isSubmitting,
                        onClick = { imagePicker.launch(arrayOf("image/*")) },
                    ) {
                        Text("导入图片")
                    }
                    OutlinedButton(
                        modifier = Modifier.weight(1f),
                        enabled = !isSubmitting,
                        onClick = {
                            documentPicker.launch(
                                arrayOf(
                                    "application/pdf",
                                    "text/plain",
                                    "text/markdown",
                                    "application/json",
                                ),
                            )
                        },
                    ) {
                        Text("导入文档")
                    }
                }
            }
        }
    }
}

private data class PickedFile(
    val name: String,
    val mimeType: String,
    val bytes: ByteArray,
)

private fun readPickedFile(context: Context, uri: Uri): PickedFile {
    val resolver = context.contentResolver
    val mimeType = resolver.getType(uri) ?: "application/octet-stream"
    val name = resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
        val nameIndex = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
        if (cursor.moveToFirst() && nameIndex >= 0) cursor.getString(nameIndex) else null
    } ?: "memory-${System.currentTimeMillis()}"
    val bytes = resolver.openInputStream(uri)?.use { it.readBytes() }
        ?: error("无法读取所选文件")

    return PickedFile(
        name = name,
        mimeType = mimeType,
        bytes = bytes,
    )
}
