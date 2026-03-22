package com.yingke.app.core.designsystem

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf

private val YingkeColorScheme = lightColorScheme(
    primary = YingkeColors.BrandInk,
    onPrimary = YingkeColors.SurfaceCard,
    secondary = YingkeColors.AccentApricot,
    background = YingkeColors.BgBase,
    onBackground = YingkeColors.TextPrimary,
    surface = YingkeColors.SurfaceCard,
    onSurface = YingkeColors.TextPrimary,
    surfaceVariant = YingkeColors.SurfaceSoft,
    onSurfaceVariant = YingkeColors.TextSecondary,
    outline = YingkeColors.BorderStrong,
    error = YingkeColors.StateError,
    errorContainer = YingkeColors.StateErrorSoft,
)

val LocalYingkeSpacing = staticCompositionLocalOf { YingkeSpacing() }

@Composable
fun YingkeTheme(content: @Composable () -> Unit) {
    CompositionLocalProvider(LocalYingkeSpacing provides YingkeSpacing()) {
        MaterialTheme(
            colorScheme = YingkeColorScheme,
            typography = YingkeTypography,
            content = content,
        )
    }
}
