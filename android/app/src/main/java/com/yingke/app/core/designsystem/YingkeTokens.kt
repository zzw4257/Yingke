package com.yingke.app.core.designsystem

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Typography
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

object YingkeColors {
    val BgBase = Color(0xFFEFE9DD)
    val BgDeep = Color(0xFFE7E0D4)
    val SurfaceCard = Color(0xFFFBF8F1)
    val SurfaceSoft = Color(0xFFF4EEE4)
    val SurfaceMuted = Color(0xFFECE5D8)
    val SurfaceStrong = Color(0xFFE4DAC9)
    val BrandInk = Color(0xFF203026)
    val BrandInkSoft = Color(0xFF324436)
    val BrandInkMuted = Color(0xFF8DA18F)
    val AccentApricot = Color(0xFFECD0AE)
    val AccentApricotSoft = Color(0xFFF3DFC8)
    val AccentSage = Color(0xFFC8D2C3)
    val TextPrimary = Color(0xFF1F2E24)
    val TextSecondary = Color(0xFF435347)
    val TextTertiary = Color(0xFF65756A)
    val BorderDefault = Color(0x172E352A)
    val BorderStrong = Color(0x2E2E352A)
    val StateError = Color(0xFFCB7A70)
    val StateErrorSoft = Color(0xFFF4D7D1)
}

data class YingkeSpacing(
    val xxs: Int = 4,
    val xs: Int = 8,
    val sm: Int = 12,
    val md: Int = 16,
    val lg: Int = 24,
    val xl: Int = 32,
    val xxl: Int = 40,
)

object YingkeShape {
    val phone = RoundedCornerShape(36.dp)
    val xxl = RoundedCornerShape(32.dp)
    val xl = RoundedCornerShape(28.dp)
    val lg = RoundedCornerShape(24.dp)
    val md = RoundedCornerShape(18.dp)
    val sm = RoundedCornerShape(12.dp)
}

val YingkeTypography = Typography(
    headlineLarge = TextStyle(
        fontSize = 32.sp,
        lineHeight = 40.sp,
        fontWeight = FontWeight.ExtraBold,
        color = YingkeColors.TextPrimary,
    ),
    headlineMedium = TextStyle(
        fontSize = 28.sp,
        lineHeight = 36.sp,
        fontWeight = FontWeight.ExtraBold,
        color = YingkeColors.TextPrimary,
    ),
    titleLarge = TextStyle(
        fontSize = 20.sp,
        lineHeight = 28.sp,
        fontWeight = FontWeight.Bold,
        color = YingkeColors.TextPrimary,
    ),
    titleMedium = TextStyle(
        fontSize = 16.sp,
        lineHeight = 24.sp,
        fontWeight = FontWeight.Bold,
        color = YingkeColors.TextPrimary,
    ),
    bodyLarge = TextStyle(
        fontSize = 16.sp,
        lineHeight = 24.sp,
        fontWeight = FontWeight.Normal,
        color = YingkeColors.TextPrimary,
    ),
    bodyMedium = TextStyle(
        fontSize = 14.sp,
        lineHeight = 20.sp,
        fontWeight = FontWeight.Normal,
        color = YingkeColors.TextSecondary,
    ),
    labelLarge = TextStyle(
        fontSize = 14.sp,
        lineHeight = 20.sp,
        fontWeight = FontWeight.SemiBold,
        color = YingkeColors.TextPrimary,
    ),
    labelMedium = TextStyle(
        fontSize = 12.sp,
        lineHeight = 16.sp,
        fontWeight = FontWeight.Medium,
        color = YingkeColors.TextSecondary,
    ),
)
