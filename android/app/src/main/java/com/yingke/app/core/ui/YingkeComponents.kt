package com.yingke.app.core.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.automirrored.outlined.MenuBook
import androidx.compose.material.icons.automirrored.outlined.Send
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.Bookmarks
import androidx.compose.material.icons.outlined.PeopleAlt
import androidx.compose.material.icons.outlined.PersonOutline
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.yingke.app.core.designsystem.LocalYingkeSpacing
import com.yingke.app.core.designsystem.YingkeColors
import com.yingke.app.core.designsystem.YingkeShape
import com.yingke.app.core.model.ChatMessage
import com.yingke.app.core.model.Insight
import com.yingke.app.core.model.MemoryCapsule
import com.yingke.app.core.model.MemoryCardMode
import com.yingke.app.core.model.MessageRole
import com.yingke.app.core.model.MessageStatus
import com.yingke.app.core.model.PermissionItem
import com.yingke.app.core.model.SimulationScenario
import com.yingke.app.core.navigation.MainDestination

@Composable
fun YingkeMainScaffold(
    selectedDestination: MainDestination,
    onNavigate: (MainDestination) -> Unit,
    title: String,
    subtitle: String? = null,
    modifier: Modifier = Modifier,
    actions: @Composable RowScope.() -> Unit = {},
    floatingActionButton: @Composable (() -> Unit)? = null,
    content: @Composable (PaddingValues) -> Unit,
) {
    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = YingkeColors.BgBase,
        topBar = {
            YingkeTopBar(
                title = title,
                subtitle = subtitle,
                actions = actions,
            )
        },
        bottomBar = {
            YingkeBottomNav(
                selectedDestination = selectedDestination,
                onNavigate = onNavigate,
            )
        },
        floatingActionButton = {
            floatingActionButton?.invoke()
        },
    ) { paddingValues ->
        content(paddingValues)
    }
}

@Composable
fun YingkeDetailScaffold(
    title: String,
    modifier: Modifier = Modifier,
    subtitle: String? = null,
    onBack: () -> Unit,
    actions: @Composable RowScope.() -> Unit = {},
    bottomBar: @Composable (() -> Unit)? = null,
    content: @Composable (PaddingValues) -> Unit,
) {
    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = YingkeColors.BgBase,
        topBar = {
            YingkeTopBar(
                title = title,
                subtitle = subtitle,
                onBack = onBack,
                actions = actions,
            )
        },
        bottomBar = {
            bottomBar?.invoke()
        },
    ) { paddingValues ->
        content(paddingValues)
    }
}

@Composable
fun YingkeFocusScaffold(
    title: String,
    onBack: (() -> Unit)?,
    modifier: Modifier = Modifier,
    fixedBottom: @Composable (() -> Unit),
    content: @Composable (PaddingValues) -> Unit,
) {
    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = YingkeColors.BgBase,
        topBar = {
            YingkeTopBar(
                title = title,
                onBack = onBack,
            )
        },
        bottomBar = fixedBottom,
    ) { paddingValues ->
        content(paddingValues)
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun YingkeTopBar(
    title: String,
    modifier: Modifier = Modifier,
    subtitle: String? = null,
    onBack: (() -> Unit)? = null,
    actions: @Composable RowScope.() -> Unit = {},
) {
    TopAppBar(
        modifier = modifier,
        colors = TopAppBarDefaults.topAppBarColors(
            containerColor = YingkeColors.BgBase,
            titleContentColor = YingkeColors.TextPrimary,
        ),
        navigationIcon = {
            if (onBack != null) {
                IconButton(onClick = onBack) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Outlined.ArrowBack,
                        contentDescription = "返回",
                    )
                }
            }
        },
        title = {
            Column {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleLarge,
                )
                if (subtitle != null) {
                    Text(
                        text = subtitle,
                        style = MaterialTheme.typography.labelMedium,
                        color = YingkeColors.TextSecondary,
                    )
                }
            }
        },
        actions = actions,
    )
}

@Composable
fun YingkeBottomNav(
    selectedDestination: MainDestination,
    onNavigate: (MainDestination) -> Unit,
) {
    NavigationBar(
        containerColor = YingkeColors.SurfaceCard,
        tonalElevation = 0.dp,
        windowInsets = WindowInsets.navigationBars,
    ) {
        MainDestination.entries.forEach { destination ->
            NavigationBarItem(
                selected = destination == selectedDestination,
                onClick = { onNavigate(destination) },
                icon = {
                    Icon(
                        imageVector = destination.icon,
                        contentDescription = destination.label,
                    )
                },
                label = {
                    Text(text = destination.label)
                },
            )
        }
    }
}

@Composable
fun MemoryCapsuleCard(
    memory: MemoryCapsule,
    mode: MemoryCardMode,
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
    showAddAffordance: Boolean = false,
) {
    val spacing = LocalYingkeSpacing.current
    val containerColor = when (mode) {
        MemoryCardMode.TIMELINE -> YingkeColors.SurfaceCard
        MemoryCardMode.CHAT_INLINE -> YingkeColors.SurfaceSoft
        MemoryCardMode.DETAIL_PREVIEW -> YingkeColors.SurfaceCard
        MemoryCardMode.SELECTABLE -> YingkeColors.AccentApricotSoft
    }

    Card(
        modifier = modifier
            .fillMaxWidth()
            .then(
                if (onClick != null) {
                    Modifier.clickable { onClick() }
                } else {
                    Modifier
                }
            ),
        shape = YingkeShape.lg,
        colors = CardDefaults.cardColors(containerColor = containerColor),
    ) {
        Column(
            modifier = Modifier.padding(spacing.md.dp),
            verticalArrangement = Arrangement.spacedBy(spacing.xs.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = memory.title,
                        style = MaterialTheme.typography.titleMedium,
                    )
                    Text(
                        text = "${memory.dateLabel} · ${memory.location}",
                        style = MaterialTheme.typography.labelMedium,
                        color = YingkeColors.TextSecondary,
                    )
                }
                if (showAddAffordance) {
                    Surface(
                        shape = CircleShape,
                        color = YingkeColors.BrandInk,
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.Add,
                            contentDescription = "添加",
                            tint = YingkeColors.SurfaceCard,
                            modifier = Modifier.padding(8.dp),
                        )
                    }
                }
            }
            Text(
                text = memory.summary,
                style = MaterialTheme.typography.bodyLarge,
            )
            Text(
                text = memory.quote,
                style = MaterialTheme.typography.bodyMedium,
                color = YingkeColors.TextSecondary,
            )
            Row(
                horizontalArrangement = Arrangement.spacedBy(spacing.xs.dp),
            ) {
                memory.emotionTags.forEach { tag ->
                    YingkeChip(label = tag, selected = mode == MemoryCardMode.SELECTABLE)
                }
            }
            Text(
                text = "唤起线索：${memory.recallCue}",
                style = MaterialTheme.typography.labelMedium,
                color = YingkeColors.TextSecondary,
            )
            Text(
                text = memory.mediaLabel,
                style = MaterialTheme.typography.labelMedium,
                color = YingkeColors.BrandInkSoft,
            )
        }
    }
}

@Composable
fun ChatMessageBubble(
    message: ChatMessage,
    modifier: Modifier = Modifier,
    attachedMemory: MemoryCapsule? = null,
    onRetry: (() -> Unit)? = null,
    onMemoryClick: ((String) -> Unit)? = null,
) {
    val spacing = LocalYingkeSpacing.current
    val isUser = message.role == MessageRole.USER
    val bubbleColor = if (isUser) YingkeColors.BrandInk else YingkeColors.SurfaceCard
    val textColor = if (isUser) YingkeColors.SurfaceCard else YingkeColors.TextPrimary
    val alignment = if (isUser) Alignment.End else Alignment.Start

    Column(
        modifier = modifier.fillMaxWidth(),
        horizontalAlignment = alignment,
        verticalArrangement = Arrangement.spacedBy(spacing.xs.dp),
    ) {
        Surface(
            color = bubbleColor,
            shape = if (isUser) YingkeShape.xl else YingkeShape.lg,
            tonalElevation = 0.dp,
            shadowElevation = 0.dp,
        ) {
            Column(
                modifier = Modifier
                    .widthIn(max = 320.dp)
                    .padding(horizontal = spacing.md.dp, vertical = spacing.sm.dp),
            ) {
                Text(
                    text = message.text,
                    style = MaterialTheme.typography.bodyLarge,
                    color = textColor,
                )
                Spacer(modifier = Modifier.height(6.dp))
                when (message.status) {
                    MessageStatus.LOADING -> {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(14.dp),
                                strokeWidth = 2.dp,
                                color = textColor,
                            )
                            Text(
                                text = "正在思考更贴近你们的回应",
                                style = MaterialTheme.typography.labelMedium,
                                color = textColor,
                            )
                        }
                    }
                    MessageStatus.FAILED -> {
                        Column {
                            Text(
                                text = "回应暂时失败，可稍后重试。",
                                style = MaterialTheme.typography.labelMedium,
                                color = YingkeColors.StateErrorSoft,
                            )
                            if (onRetry != null) {
                                TextButton(onClick = onRetry) {
                                    Text("重新生成")
                                }
                            }
                        }
                    }
                    MessageStatus.NORMAL -> {
                        Text(
                            text = message.timeLabel,
                            style = MaterialTheme.typography.labelMedium,
                            color = textColor.copy(alpha = 0.7f),
                        )
                    }
                }
            }
        }
        if (attachedMemory != null && onMemoryClick != null) {
            MemoryCapsuleCard(
                memory = attachedMemory,
                mode = MemoryCardMode.CHAT_INLINE,
                modifier = Modifier.widthIn(max = 320.dp),
                onClick = { onMemoryClick(attachedMemory.id) },
            )
        }
    }
}

@Composable
fun InsightCard(
    insight: Insight,
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
) {
    val spacing = LocalYingkeSpacing.current
    Card(
        modifier = modifier
            .fillMaxWidth()
            .then(if (onClick != null) Modifier.clickable { onClick() } else Modifier),
        shape = YingkeShape.lg,
        colors = CardDefaults.cardColors(containerColor = YingkeColors.SurfaceCard),
    ) {
        Column(
            modifier = Modifier.padding(spacing.md.dp),
            verticalArrangement = Arrangement.spacedBy(spacing.xs.dp),
        ) {
            Text(
                text = insight.title,
                style = MaterialTheme.typography.titleMedium,
            )
            Text(
                text = insight.body,
                style = MaterialTheme.typography.bodyLarge,
                color = YingkeColors.TextSecondary,
            )
            if (insight.cta != null) {
                Text(
                    text = insight.cta,
                    style = MaterialTheme.typography.labelLarge,
                    color = YingkeColors.BrandInk,
                )
            }
        }
    }
}

@Composable
fun SimulationScenarioCard(
    scenario: SimulationScenario,
    modifier: Modifier = Modifier,
) {
    val spacing = LocalYingkeSpacing.current
    Card(
        modifier = modifier.fillMaxWidth(),
        shape = YingkeShape.lg,
        colors = CardDefaults.cardColors(containerColor = YingkeColors.SurfaceCard),
    ) {
        Column(
            modifier = Modifier.padding(spacing.md.dp),
            verticalArrangement = Arrangement.spacedBy(spacing.sm.dp),
        ) {
            Text(
                text = scenario.title,
                style = MaterialTheme.typography.titleMedium,
            )
            Text(
                text = scenario.context,
                style = MaterialTheme.typography.bodyLarge,
            )
            Text(
                text = "目标：${scenario.goal}",
                style = MaterialTheme.typography.bodyMedium,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(spacing.xs.dp)) {
                scenario.suggestionTags.forEach {
                    YingkeChip(label = it, selected = false)
                }
            }
        }
    }
}

@Composable
fun YingkeInputBar(
    value: String,
    onValueChange: (String) -> Unit,
    onRecallClick: () -> Unit,
    onSendClick: () -> Unit,
    modifier: Modifier = Modifier,
    placeholder: String = "写一点今天想说的话",
) {
    val spacing = LocalYingkeSpacing.current
    Surface(
        modifier = modifier.fillMaxWidth(),
        color = YingkeColors.SurfaceCard,
        shape = YingkeShape.xl,
        shadowElevation = 8.dp,
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = spacing.sm.dp, vertical = spacing.xs.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(spacing.xs.dp),
        ) {
            IconButton(onClick = onRecallClick) {
                Icon(
                    imageVector = Icons.Outlined.Bookmarks,
                    contentDescription = "唤起回忆",
                )
            }
            OutlinedTextField(
                modifier = Modifier.weight(1f),
                value = value,
                onValueChange = onValueChange,
                placeholder = {
                    Text(
                        text = placeholder,
                        style = MaterialTheme.typography.bodyMedium,
                    )
                },
                maxLines = 4,
                shape = YingkeShape.lg,
            )
            IconButton(onClick = onSendClick) {
                Icon(
                    imageVector = Icons.AutoMirrored.Outlined.Send,
                    contentDescription = "发送",
                    tint = YingkeColors.BrandInk,
                )
            }
        }
    }
}

@Composable
fun YingkeChip(
    label: String,
    selected: Boolean,
    modifier: Modifier = Modifier,
) {
    FilterChip(
        modifier = modifier,
        selected = selected,
        onClick = {},
        label = { Text(label) },
        colors = FilterChipDefaults.filterChipColors(
            selectedContainerColor = YingkeColors.BrandInk,
            selectedLabelColor = YingkeColors.SurfaceCard,
            containerColor = YingkeColors.SurfaceSoft,
            labelColor = YingkeColors.TextSecondary,
        ),
    )
}

@Composable
fun StateCard(
    title: String,
    body: String,
    modifier: Modifier = Modifier,
    primaryLabel: String? = null,
    secondaryLabel: String? = null,
    isError: Boolean = false,
    onPrimaryClick: (() -> Unit)? = null,
    onSecondaryClick: (() -> Unit)? = null,
) {
    val spacing = LocalYingkeSpacing.current
    Card(
        modifier = modifier.fillMaxWidth(),
        shape = YingkeShape.lg,
        colors = CardDefaults.cardColors(
            containerColor = if (isError) YingkeColors.StateErrorSoft else YingkeColors.SurfaceCard,
        ),
    ) {
        Column(
            modifier = Modifier.padding(spacing.lg.dp),
            verticalArrangement = Arrangement.spacedBy(spacing.sm.dp),
        ) {
            Text(text = title, style = MaterialTheme.typography.titleLarge)
            Text(
                text = body,
                style = MaterialTheme.typography.bodyLarge,
                color = YingkeColors.TextSecondary,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(spacing.xs.dp)) {
                if (primaryLabel != null && onPrimaryClick != null) {
                    Button(
                        onClick = onPrimaryClick,
                        colors = ButtonDefaults.buttonColors(containerColor = YingkeColors.BrandInk),
                    ) {
                        Text(primaryLabel)
                    }
                }
                if (secondaryLabel != null && onSecondaryClick != null) {
                    OutlinedButton(onClick = onSecondaryClick) {
                        Text(secondaryLabel)
                    }
                }
            }
        }
    }
}

@Composable
fun LoadingStateCard(
    title: String,
    body: String,
    modifier: Modifier = Modifier,
) {
    val spacing = LocalYingkeSpacing.current
    Card(
        modifier = modifier.fillMaxWidth(),
        shape = YingkeShape.lg,
        colors = CardDefaults.cardColors(containerColor = YingkeColors.SurfaceCard),
    ) {
        Column(
            modifier = Modifier.padding(spacing.lg.dp),
            verticalArrangement = Arrangement.spacedBy(spacing.sm.dp),
        ) {
            Text(text = title, style = MaterialTheme.typography.titleLarge)
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(spacing.xs.dp),
            ) {
                CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp)
                Text(text = body, style = MaterialTheme.typography.bodyLarge)
            }
            SkeletonPane()
        }
    }
}

@Composable
fun SkeletonPane(modifier: Modifier = Modifier) {
    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        repeat(3) { index ->
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(if (index == 2) 64.dp else 14.dp)
                    .background(YingkeColors.SurfaceMuted, YingkeShape.sm),
            )
        }
    }
}

@Composable
fun PermissionPromptPanel(
    title: String,
    body: String,
    items: List<PermissionItem>,
    modifier: Modifier = Modifier,
    primaryLabel: String,
    onPrimaryClick: () -> Unit,
) {
    val spacing = LocalYingkeSpacing.current
    Card(
        modifier = modifier.fillMaxWidth(),
        shape = YingkeShape.lg,
        colors = CardDefaults.cardColors(containerColor = YingkeColors.SurfaceCard),
    ) {
        Column(
            modifier = Modifier.padding(spacing.lg.dp),
            verticalArrangement = Arrangement.spacedBy(spacing.sm.dp),
        ) {
            Text(text = title, style = MaterialTheme.typography.titleLarge)
            Text(text = body, style = MaterialTheme.typography.bodyLarge)
            items.forEach { item ->
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, YingkeColors.BorderDefault, YingkeShape.md)
                        .padding(spacing.md.dp),
                ) {
                    Text(text = item.title, style = MaterialTheme.typography.titleMedium)
                    Text(
                        text = item.subtitle,
                        style = MaterialTheme.typography.bodyMedium,
                    )
                }
            }
            Button(
                onClick = onPrimaryClick,
                colors = ButtonDefaults.buttonColors(containerColor = YingkeColors.BrandInk),
            ) {
                Text(primaryLabel)
            }
        }
    }
}

@Composable
fun FixedPrimaryActionBar(
    label: String,
    modifier: Modifier = Modifier,
    secondaryLabel: String? = null,
    enabled: Boolean = true,
    onClick: () -> Unit,
    onSecondaryClick: (() -> Unit)? = null,
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        color = YingkeColors.BgBase,
        shadowElevation = 12.dp,
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            if (secondaryLabel != null && onSecondaryClick != null) {
                OutlinedButton(
                    modifier = Modifier.weight(1f),
                    enabled = enabled,
                    onClick = onSecondaryClick,
                ) {
                    Text(secondaryLabel)
                }
            }
            Button(
                modifier = Modifier.weight(1f),
                enabled = enabled,
                onClick = onClick,
                colors = ButtonDefaults.buttonColors(containerColor = YingkeColors.BrandInk),
            ) {
                Text(label)
            }
        }
    }
}

@Composable
fun SectionTitle(
    title: String,
    subtitle: String? = null,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Text(text = title, style = MaterialTheme.typography.titleLarge)
        if (subtitle != null) {
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodyMedium,
                color = YingkeColors.TextSecondary,
            )
        }
    }
}

@Composable
fun AppListItem(
    title: String,
    subtitle: String,
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
) {
    Card(
        modifier = modifier
            .fillMaxWidth()
            .then(if (onClick != null) Modifier.clickable { onClick() } else Modifier),
        shape = YingkeShape.md,
        colors = CardDefaults.cardColors(containerColor = YingkeColors.SurfaceCard),
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Text(text = title, style = MaterialTheme.typography.titleMedium)
            Text(text = subtitle, style = MaterialTheme.typography.bodyMedium)
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RecallMemorySheet(
    memories: List<MemoryCapsule>,
    onDismiss: () -> Unit,
    onPickMemory: (MemoryCapsule) -> Unit,
) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = YingkeColors.SurfaceCard,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            SectionTitle(
                title = "唤起回忆",
                subtitle = "选择一段更适合眼下语境的共同记忆插入当前对话。",
            )
            OutlinedTextField(
                modifier = Modifier.fillMaxWidth(),
                value = "",
                onValueChange = {},
                placeholder = { Text("搜索日期、地点或情绪线索") },
                leadingIcon = {
                    Icon(Icons.Outlined.Search, contentDescription = null)
                },
            )
            LazyColumn(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                items(memories) { memory ->
                    MemoryCapsuleCard(
                        memory = memory,
                        mode = MemoryCardMode.SELECTABLE,
                        showAddAffordance = true,
                        onClick = { onPickMemory(memory) },
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MemoryFilterSheet(
    onDismiss: () -> Unit,
) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = YingkeColors.SurfaceCard,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            SectionTitle(
                title = "筛选记忆",
                subtitle = "时间、情绪、素材类型与排序都维持轻量可实现的 Compose 结构。",
            )
            Text(text = "时间", style = MaterialTheme.typography.titleMedium)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                YingkeChip(label = "全部记忆", selected = true)
                YingkeChip(label = "最近三个月", selected = false)
                YingkeChip(label = "去年", selected = false)
            }
            Text(text = "情绪", style = MaterialTheme.typography.titleMedium)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                YingkeChip(label = "平静", selected = false)
                YingkeChip(label = "修复", selected = true)
                YingkeChip(label = "靠近", selected = false)
            }
            Text(text = "素材", style = MaterialTheme.typography.titleMedium)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                YingkeChip(label = "照片", selected = true)
                YingkeChip(label = "文字", selected = true)
                YingkeChip(label = "录音", selected = false)
            }
            FixedPrimaryActionBar(
                label = "应用筛选",
                secondaryLabel = "重置",
                onClick = onDismiss,
                onSecondaryClick = onDismiss,
            )
        }
    }
}

@Composable
fun EmptyColumnNotice(
    title: String,
    body: String,
    modifier: Modifier = Modifier,
    actionLabel: String? = null,
    onActionClick: (() -> Unit)? = null,
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(vertical = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Surface(
            color = YingkeColors.SurfaceSoft,
            shape = CircleShape,
            modifier = Modifier.size(64.dp),
        ) {
            Box(contentAlignment = Alignment.Center) {
                Icon(
                    imageVector = Icons.Outlined.AutoAwesome,
                    contentDescription = null,
                    tint = YingkeColors.BrandInk,
                )
            }
        }
        Text(
            text = title,
            style = MaterialTheme.typography.titleLarge,
            textAlign = TextAlign.Center,
        )
        Text(
            text = body,
            style = MaterialTheme.typography.bodyLarge,
            color = YingkeColors.TextSecondary,
            textAlign = TextAlign.Center,
        )
        if (actionLabel != null && onActionClick != null) {
            Button(
                onClick = onActionClick,
                colors = ButtonDefaults.buttonColors(containerColor = YingkeColors.BrandInk),
            ) {
                Text(actionLabel)
            }
        }
    }
}

val MainDestination.icon: ImageVector
    get() = when (this) {
        MainDestination.YINGKE -> Icons.Outlined.AutoAwesome
        MainDestination.MEMORY -> Icons.AutoMirrored.Outlined.MenuBook
        MainDestination.RELATIONSHIP -> Icons.Outlined.PeopleAlt
        MainDestination.ME -> Icons.Outlined.PersonOutline
    }
