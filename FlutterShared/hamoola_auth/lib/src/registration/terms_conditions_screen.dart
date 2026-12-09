import 'package:material_ui/material_ui.dart';

import '../../l10n/generated/hamoola_auth_localizations.dart';
import 'registration_models.dart';

/// Empty-content Terms & Conditions screen per CAND-001 G4 decision.
/// Approval is recorded ONLY when the user taps the explicit agree button.
class TermsConditionsScreen extends StatelessWidget {
  const TermsConditionsScreen({
    super.key,
    required this.theme,
    required this.onAgree,
  });

  final RegistrationThemeConfig theme;
  final VoidCallback onAgree;

  @override
  Widget build(BuildContext context) {
    final l10n = HamoolaAuthLocalizations.of(context);

    return Scaffold(
      backgroundColor: theme.backgroundColor,
      appBar: AppBar(
        backgroundColor: theme.backgroundColor,
        foregroundColor: theme.textPrimaryColor,
        elevation: 0,
        leading: IconButton(
          key: const Key('terms_back_button'),
          icon: const Icon(Icons.arrow_back),
          onPressed: () => Navigator.of(context).pop(false),
        ),
        title: Text(
          l10n.regTermsScreenTitle,
          style: TextStyle(
            fontFamily: theme.fontFamily,
            fontSize: 16,
            fontWeight: FontWeight.w700,
            color: theme.textPrimaryColor,
          ),
        ),
      ),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              const Expanded(
                child: SizedBox.expand(),
              ),
              SizedBox(
                height: theme.buttonHeight,
                child: ElevatedButton(
                  key: const Key('terms_agree_button'),
                  onPressed: onAgree,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: theme.primaryColor,
                    foregroundColor: Colors.white,
                    elevation: 0,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(theme.borderRadius),
                    ),
                    textStyle: TextStyle(
                      fontFamily: theme.fontFamily,
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  child: Text(l10n.regTermsAgree),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
