import 'package:material_ui/material_ui.dart';

/// Shared semantic colors for status feedback.
/// These colors describe state, not the brand identity of either application.
@immutable
class AppSemanticColors extends ThemeExtension<AppSemanticColors> {
  final Color success;
  final Color successContainer;
  final Color onSuccessContainer;
  final Color successBorder;

  final Color warning;
  final Color warningContainer;
  final Color onWarningContainer;
  final Color warningBorder;

  final Color error;
  final Color errorContainer;
  final Color onErrorContainer;
  final Color errorBorder;

  final Color info;
  final Color infoContainer;
  final Color onInfoContainer;
  final Color infoBorder;

  final Color neutralContainer;
  final Color onNeutralContainer;
  final Color neutralBorder;

  const AppSemanticColors({
    required this.success,
    required this.successContainer,
    required this.onSuccessContainer,
    required this.successBorder,
    required this.warning,
    required this.warningContainer,
    required this.onWarningContainer,
    required this.warningBorder,
    required this.error,
    required this.errorContainer,
    required this.onErrorContainer,
    required this.errorBorder,
    required this.info,
    required this.infoContainer,
    required this.onInfoContainer,
    required this.infoBorder,
    required this.neutralContainer,
    required this.onNeutralContainer,
    required this.neutralBorder,
  });

  /// Shared status palette already represented in the existing AppColors.
  static const AppSemanticColors standard = AppSemanticColors(
    success: Color(0xFF10B981),
    successContainer: Color(0xFFECFDF5),
    onSuccessContainer: Color(0xFF065F46),
    successBorder: Color(0xFFBBF7D0),
    warning: Color(0xFFD97706),
    warningContainer: Color(0xFFFEF3C7),
    onWarningContainer: Color(0xFF92400E),
    warningBorder: Color(0xFFFDE68A),
    error: Color(0xFFEF4444),
    errorContainer: Color(0xFFFEF2F2),
    onErrorContainer: Color(0xFF991B1B),
    errorBorder: Color(0xFFFECACA),
    info: Color(0xFF3B82F6),
    infoContainer: Color(0xFFEFF6FF),
    onInfoContainer: Color(0xFF1D4ED8),
    infoBorder: Color(0xFFBFDBFE),
    neutralContainer: Color(0xFFF1F5F9),
    onNeutralContainer: Color(0xFF475569),
    neutralBorder: Color(0xFFE2E8F0),
  );

  @override
  AppSemanticColors copyWith({
    Color? success,
    Color? successContainer,
    Color? onSuccessContainer,
    Color? successBorder,
    Color? warning,
    Color? warningContainer,
    Color? onWarningContainer,
    Color? warningBorder,
    Color? error,
    Color? errorContainer,
    Color? onErrorContainer,
    Color? errorBorder,
    Color? info,
    Color? infoContainer,
    Color? onInfoContainer,
    Color? infoBorder,
    Color? neutralContainer,
    Color? onNeutralContainer,
    Color? neutralBorder,
  }) {
    return AppSemanticColors(
      success: success ?? this.success,
      successContainer: successContainer ?? this.successContainer,
      onSuccessContainer: onSuccessContainer ?? this.onSuccessContainer,
      successBorder: successBorder ?? this.successBorder,
      warning: warning ?? this.warning,
      warningContainer: warningContainer ?? this.warningContainer,
      onWarningContainer: onWarningContainer ?? this.onWarningContainer,
      warningBorder: warningBorder ?? this.warningBorder,
      error: error ?? this.error,
      errorContainer: errorContainer ?? this.errorContainer,
      onErrorContainer: onErrorContainer ?? this.onErrorContainer,
      errorBorder: errorBorder ?? this.errorBorder,
      info: info ?? this.info,
      infoContainer: infoContainer ?? this.infoContainer,
      onInfoContainer: onInfoContainer ?? this.onInfoContainer,
      infoBorder: infoBorder ?? this.infoBorder,
      neutralContainer: neutralContainer ?? this.neutralContainer,
      onNeutralContainer: onNeutralContainer ?? this.onNeutralContainer,
      neutralBorder: neutralBorder ?? this.neutralBorder,
    );
  }

  @override
  AppSemanticColors lerp(
    covariant AppSemanticColors? other,
    double t,
  ) {
    if (other == null) return this;
    return AppSemanticColors(
      success: Color.lerp(success, other.success, t)!,
      successContainer: Color.lerp(successContainer, other.successContainer, t)!,
      onSuccessContainer: Color.lerp(onSuccessContainer, other.onSuccessContainer, t)!,
      successBorder: Color.lerp(successBorder, other.successBorder, t)!,
      warning: Color.lerp(warning, other.warning, t)!,
      warningContainer: Color.lerp(warningContainer, other.warningContainer, t)!,
      onWarningContainer: Color.lerp(onWarningContainer, other.onWarningContainer, t)!,
      warningBorder: Color.lerp(warningBorder, other.warningBorder, t)!,
      error: Color.lerp(error, other.error, t)!,
      errorContainer: Color.lerp(errorContainer, other.errorContainer, t)!,
      onErrorContainer: Color.lerp(onErrorContainer, other.onErrorContainer, t)!,
      errorBorder: Color.lerp(errorBorder, other.errorBorder, t)!,
      info: Color.lerp(info, other.info, t)!,
      infoContainer: Color.lerp(infoContainer, other.infoContainer, t)!,
      onInfoContainer: Color.lerp(onInfoContainer, other.onInfoContainer, t)!,
      infoBorder: Color.lerp(infoBorder, other.infoBorder, t)!,
      neutralContainer: Color.lerp(neutralContainer, other.neutralContainer, t)!,
      onNeutralContainer: Color.lerp(onNeutralContainer, other.onNeutralContainer, t)!,
      neutralBorder: Color.lerp(neutralBorder, other.neutralBorder, t)!,
    );
  }
}
