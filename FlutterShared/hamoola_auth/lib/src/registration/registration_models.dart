import 'package:material_ui/material_ui.dart';

/// Approved PrimaryIntent values per CAND-001 Q2.1.
enum PrimaryIntent {
  driver('Driver'),
  shipper('Shipper'),
  transportPartner('TransportPartner');

  const PrimaryIntent(this.apiValue);
  final String apiValue;
}

/// Visual theme tokens passed by each app's own Design System.
/// Keeps DriverApp and ShipperApp completely isolated.
class RegistrationThemeConfig {
  const RegistrationThemeConfig({
    required this.primaryColor,
    required this.accentColor,
    required this.softSurfaceColor,
    required this.backgroundColor,
    required this.textPrimaryColor,
    required this.textSecondaryColor,
    required this.borderColor,
    required this.errorColor,
    required this.successColor,
    this.fontFamily = 'Cairo',
    this.inputHeight = 48,
    this.buttonHeight = 50,
    this.borderRadius = 12,
  });

  final Color primaryColor;
  final Color accentColor;
  final Color softSurfaceColor;
  final Color backgroundColor;
  final Color textPrimaryColor;
  final Color textSecondaryColor;
  final Color borderColor;
  final Color errorColor;
  final Color successColor;
  final String fontFamily;
  final double inputHeight;
  final double buttonHeight;
  final double borderRadius;
}

/// Validated payload produced by FirstRegistrationScreen.
class FirstRegistrationSubmission {
  const FirstRegistrationSubmission({
    required this.primaryIntent,
    required this.fullName,
    required this.phoneNumber,
    required this.termsAccepted,
    required this.termsVersion,
  });

  final PrimaryIntent primaryIntent;
  final String fullName;
  final String phoneNumber;
  final bool termsAccepted;
  final String termsVersion;
}

typedef FirstRegistrationSubmitCallback =
    Future<void> Function(FirstRegistrationSubmission submission);
