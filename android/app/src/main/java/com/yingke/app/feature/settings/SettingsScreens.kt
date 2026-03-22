package com.yingke.app.feature.settings

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.yingke.app.core.model.YingkeSnapshot
import com.yingke.app.core.ui.AppListItem
import com.yingke.app.core.ui.PermissionPromptPanel
import com.yingke.app.core.ui.SectionTitle
import com.yingke.app.core.ui.YingkeDetailScaffold

@Composable
fun SettingsScreen(
    snapshot: YingkeSnapshot,
    onBack: () -> Unit,
    onOpenDataPermissions: () -> Unit,
    onOpenAbout: () -> Unit,
    onOpenStates: () -> Unit,
    onOpenMaintainer: () -> Unit,
) {
    YingkeDetailScaffold(
        title = "设置",
        onBack = onBack,
    ) { paddingValues ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
                .padding(horizontal = 16.dp),
            contentPadding = PaddingValues(vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            items(snapshot.settingsSections.flatMap { it.items }) { item ->
                AppListItem(
                    title = item.title,
                    subtitle = item.subtitle,
                    onClick = {
                        when (item.title) {
                            "数据与权限管理" -> onOpenDataPermissions()
                            "关于模型与数据说明" -> onOpenAbout()
                            "原型状态页" -> onOpenStates()
                        }
                    },
                )
            }
            if (com.yingke.app.BuildConfig.ENABLE_MAINTAINER_PANEL) {
                item {
                    AppListItem(
                        title = "维护态面板",
                        subtitle = "查看当前 prompt 摘要、场景判定、记忆命中和 provider 状态",
                        onClick = onOpenMaintainer,
                    )
                }
            }
        }
    }
}

@Composable
fun DataPermissionsScreen(
    snapshot: YingkeSnapshot,
    onBack: () -> Unit,
) {
    YingkeDetailScaffold(
        title = "数据与权限管理",
        onBack = onBack,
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
                PermissionPromptPanel(
                    title = "权限与导出",
                    body = "原型阶段默认以本地存储为主。照片、录音、文本都只作为记忆素材，不会被包装成实时语音人格主流程。",
                    items = snapshot.permissionItems,
                    primaryLabel = "导出所有数据",
                    onPrimaryClick = {},
                )
            }
        }
    }
}

@Composable
fun AboutModelDataScreen(
    onBack: () -> Unit,
) {
    YingkeDetailScaffold(
        title = "关于模型与数据说明",
        onBack = onBack,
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
                SectionTitle(title = "关于映刻")
                Text("主模型使用 GPT-5.4 进行文本回复；图片、文本、录音可作为记忆素材输入；暂不提供 AI 语音回应主流程。")
            }
            item {
                SectionTitle(title = "记忆素材如何工作")
                Text("照片、聊天片段、录音与文字被整理成“记忆胶囊”，在对话、关系洞察与修复工具中按情境被唤起。")
            }
            item {
                SectionTitle(title = "数据边界")
                Text("原型阶段以本地存储为主，嵌入模型使用本地向量检索。这里不会生成“语音人格陪伴”，录音只作为记忆内容的一种素材形态。")
            }
        }
    }
}
