package com.yingke.app.core.navigation

import com.yingke.app.BuildConfig
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.yingke.app.core.data.YingkeRepository
import com.yingke.app.core.model.MemoryCapsule
import com.yingke.app.core.model.YingkeSnapshot
import com.yingke.app.feature.me.MeScreen
import com.yingke.app.feature.memory.MemoryDetailScreen
import com.yingke.app.feature.memory.MemoryTimelineScreen
import com.yingke.app.feature.memory.MemoryWriterScreen
import com.yingke.app.feature.onboarding.OnboardingScreen
import com.yingke.app.feature.debug.MaintainerPanelScreen
import com.yingke.app.feature.relationship.RelationshipScreen
import com.yingke.app.feature.relationship.SimulationResultScreen
import com.yingke.app.feature.relationship.SimulationScreen
import com.yingke.app.feature.settings.AboutModelDataScreen
import com.yingke.app.feature.settings.DataPermissionsScreen
import com.yingke.app.feature.settings.SettingsScreen
import com.yingke.app.feature.states.StatesGalleryScreen
import com.yingke.app.feature.yingke.ImmersiveScreen
import com.yingke.app.feature.yingke.YingkeScreen
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

object YingkeRoutes {
    const val Onboarding = "onboarding/connect"
    const val MainYingke = "main/yingke"
    const val MainMemory = "main/memory"
    const val MainRelationship = "main/relationship"
    const val MainMe = "main/me"
    const val Immersive = "yingke/immersive"
    const val MemoryNew = "memory/new"
    const val Simulation = "relationship/simulation"
    const val Settings = "settings/home"
    const val DataPermissions = "settings/data-permissions"
    const val AboutModelData = "settings/about-model-data"
    const val States = "states/gallery"
    const val DebugMaintainer = "debug/maintainer"
    const val MemoryDetail = "memory/detail/{memoryId}"
    const val MemoryEdit = "memory/edit/{memoryId}"
    const val SimulationResult = "relationship/simulation/result/{draftId}"

    fun memoryDetail(memoryId: String) = "memory/detail/$memoryId"
    fun memoryEdit(memoryId: String) = "memory/edit/$memoryId"
    fun simulationResult(draftId: String) = "relationship/simulation/result/$draftId"
}

@HiltViewModel
class YingkeAppViewModel @Inject constructor(
    private val repository: YingkeRepository,
) : ViewModel() {
    val snapshot: StateFlow<YingkeSnapshot> = repository.snapshot.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = repository.snapshot.value,
    )

    fun memory(memoryId: String): MemoryCapsule? = repository.memoryById(memoryId)

    fun insertMemoryIntoDraft(memoryId: String) {
        repository.insertMemoryIntoDraft(memoryId)
    }

    suspend fun saveTextMemory(
        existingMemoryId: String? = null,
        title: String,
        summary: String,
        recallCue: String,
    ) = repository.saveTextMemory(
        existingMemoryId = existingMemoryId,
        title = title,
        summary = summary,
        recallCue = recallCue,
    )

    suspend fun ingestImageMemory(
        fileName: String,
        mimeType: String,
        bytes: ByteArray,
        note: String,
    ) = repository.ingestImageMemory(
        fileName = fileName,
        mimeType = mimeType,
        bytes = bytes,
        note = note,
    )

    suspend fun ingestDocumentMemory(
        fileName: String,
        mimeType: String,
        bytes: ByteArray,
        note: String,
    ) = repository.ingestDocumentMemory(
        fileName = fileName,
        mimeType = mimeType,
        bytes = bytes,
        note = note,
    )

    fun sendChatTurn(text: String, mode: String = "default") {
        viewModelScope.launch {
            repository.sendChatTurn(text = text, mode = mode)
        }
    }

    fun retryLastChatTurn() {
        viewModelScope.launch {
            repository.retryLastChatTurn()
        }
    }

    fun updateSimulationDraft(draft: String) {
        repository.updateSimulationDraft(draft)
    }

    fun runSimulation() {
        viewModelScope.launch {
            repository.runSimulation()
        }
    }
}

@Composable
fun YingkeApp(
    viewModel: YingkeAppViewModel = hiltViewModel(),
) {
    val navController = rememberNavController()
    val snapshot by viewModel.snapshot.collectAsStateWithLifecycle()

    NavHost(
        navController = navController,
        startDestination = YingkeRoutes.Onboarding,
    ) {
        composable(YingkeRoutes.Onboarding) {
            OnboardingScreen(
                onStart = {
                    navController.navigate(YingkeRoutes.MainYingke) {
                        popUpTo(YingkeRoutes.Onboarding) { inclusive = true }
                    }
                },
            )
        }
        composable(YingkeRoutes.MainYingke) {
            YingkeScreen(
                navController = navController,
                snapshot = snapshot,
                onSendMessage = viewModel::sendChatTurn,
                onInsertMemory = viewModel::insertMemoryIntoDraft,
                onRetryMessage = viewModel::retryLastChatTurn,
            )
        }
        composable(YingkeRoutes.MainMemory) {
            MemoryTimelineScreen(
                navController = navController,
                snapshot = snapshot,
            )
        }
        composable(YingkeRoutes.MainRelationship) {
            RelationshipScreen(
                navController = navController,
                snapshot = snapshot,
            )
        }
        composable(YingkeRoutes.MainMe) {
            MeScreen(
                navController = navController,
                snapshot = snapshot,
            )
        }
        composable(YingkeRoutes.Immersive) {
            ImmersiveScreen(
                snapshot = snapshot,
                onBack = navController::navigateUp,
                onSendMessage = { viewModel.sendChatTurn(it, "immersive") },
            )
        }
        composable(YingkeRoutes.MemoryDetail) { entry ->
            MemoryDetailScreen(
                memory = viewModel.memory(entry.arguments?.getString("memoryId").orEmpty()),
                onBack = navController::navigateUp,
                onEdit = { memoryId -> navController.navigate(YingkeRoutes.memoryEdit(memoryId)) },
            )
        }
        composable(YingkeRoutes.MemoryNew) {
            MemoryWriterScreen(
                title = "新建记忆",
                initialMemory = null,
                onBack = navController::navigateUp,
                onSave = { title, summary, recallCue ->
                    viewModel.saveTextMemory(
                        title = title,
                        summary = summary,
                        recallCue = recallCue,
                    )
                },
                onImportImage = { fileName, mimeType, bytes, note ->
                    viewModel.ingestImageMemory(
                        fileName = fileName,
                        mimeType = mimeType,
                        bytes = bytes,
                        note = note,
                    )
                },
                onImportDocument = { fileName, mimeType, bytes, note ->
                    viewModel.ingestDocumentMemory(
                        fileName = fileName,
                        mimeType = mimeType,
                        bytes = bytes,
                        note = note,
                    )
                },
                onDone = navController::navigateUp,
            )
        }
        composable(YingkeRoutes.MemoryEdit) { entry ->
            MemoryWriterScreen(
                title = "编辑记忆",
                initialMemory = viewModel.memory(entry.arguments?.getString("memoryId").orEmpty()),
                onBack = navController::navigateUp,
                onSave = { title, summary, recallCue ->
                    viewModel.saveTextMemory(
                        existingMemoryId = entry.arguments?.getString("memoryId")?.takeIf { it.isNotBlank() },
                        title = title,
                        summary = summary,
                        recallCue = recallCue,
                    )
                },
                onImportImage = { fileName, mimeType, bytes, note ->
                    viewModel.ingestImageMemory(
                        fileName = fileName,
                        mimeType = mimeType,
                        bytes = bytes,
                        note = note,
                    )
                },
                onImportDocument = { fileName, mimeType, bytes, note ->
                    viewModel.ingestDocumentMemory(
                        fileName = fileName,
                        mimeType = mimeType,
                        bytes = bytes,
                        note = note,
                    )
                },
                onDone = navController::navigateUp,
            )
        }
        composable(YingkeRoutes.Simulation) {
            SimulationScreen(
                snapshot = snapshot,
                onBack = navController::navigateUp,
                onDraftChange = viewModel::updateSimulationDraft,
                onSubmit = {
                    viewModel.runSimulation()
                    navController.navigate(YingkeRoutes.simulationResult("sim-1"))
                },
            )
        }
        composable(YingkeRoutes.SimulationResult) {
            SimulationResultScreen(
                snapshot = snapshot,
                onBack = navController::navigateUp,
                onRetry = {
                    viewModel.runSimulation()
                },
            )
        }
        composable(YingkeRoutes.Settings) {
            SettingsScreen(
                snapshot = snapshot,
                onBack = navController::navigateUp,
                onOpenDataPermissions = { navController.navigate(YingkeRoutes.DataPermissions) },
                onOpenAbout = { navController.navigate(YingkeRoutes.AboutModelData) },
                onOpenStates = { navController.navigate(YingkeRoutes.States) },
                onOpenMaintainer = { navController.navigate(YingkeRoutes.DebugMaintainer) },
            )
        }
        composable(YingkeRoutes.DataPermissions) {
            DataPermissionsScreen(
                snapshot = snapshot,
                onBack = navController::navigateUp,
            )
        }
        composable(YingkeRoutes.AboutModelData) {
            AboutModelDataScreen(onBack = navController::navigateUp)
        }
        composable(YingkeRoutes.States) {
            StatesGalleryScreen(
                navController = navController,
                snapshot = snapshot,
            )
        }
        if (BuildConfig.ENABLE_MAINTAINER_PANEL) {
            composable(YingkeRoutes.DebugMaintainer) {
                MaintainerPanelScreen(onBack = navController::navigateUp)
            }
        }
    }
}

enum class MainDestination(
    val route: String,
    val label: String,
) {
    YINGKE(YingkeRoutes.MainYingke, "映刻"),
    MEMORY(YingkeRoutes.MainMemory, "记忆"),
    RELATIONSHIP(YingkeRoutes.MainRelationship, "关系"),
    ME(YingkeRoutes.MainMe, "我"),
}

fun NavHostController.navigateToMain(destination: MainDestination) {
    navigate(destination.route) {
        launchSingleTop = true
        restoreState = true
        popUpTo(graph.startDestinationId) {
            saveState = true
        }
    }
}

@Composable
fun currentMainDestination(navController: NavHostController): MainDestination? {
    val backStackEntry by navController.currentBackStackEntryAsState()
    val route = backStackEntry?.destination?.route
    return MainDestination.entries.firstOrNull { it.route == route }
}
