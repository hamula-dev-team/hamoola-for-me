import 'package:flutter/widgets.dart';
import 'package:hamoola_core/hamoola_core.dart';

/// Shared language switcher widget bound directly to [LocaleController].
/// Independent of [hamoola_auth] and holds no separate language state.
class LanguageSwitcher extends StatelessWidget {
  const LanguageSwitcher({
    super.key,
    required this.controller,
  });

  final LocaleController controller;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: controller,
      builder: (BuildContext context, _) {
        return DecoratedBox(
          decoration: BoxDecoration(
            color: const Color(0xFFFFFFFF),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: const Color(0xFFE2E8F0)),
          ),
          child: Padding(
            padding: const EdgeInsets.all(4),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                _LanguageOptionButton(
                  label: 'العربية',
                  isSelected: controller.isArabic,
                  onTap: () => controller.setLanguageCode(HamoolaLocaleCodes.arabic),
                ),
                const SizedBox(width: 4),
                _LanguageOptionButton(
                  label: 'English',
                  isSelected: controller.isEnglish,
                  onTap: () => controller.setLanguageCode(HamoolaLocaleCodes.english),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}

class _LanguageOptionButton extends StatelessWidget {
  const _LanguageOptionButton({
    required this.label,
    required this.isSelected,
    required this.onTap,
  });

  final String label;
  final bool isSelected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      selected: isSelected,
      label: label,
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          decoration: BoxDecoration(
            color: isSelected ? const Color(0xFF0B1120) : const Color(0x00000000),
            borderRadius: BorderRadius.circular(8),
          ),
          child: Text(
            label,
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: isSelected ? const Color(0xFFFFFFFF) : const Color(0xFF475569),
            ),
          ),
        ),
      ),
    );
  }
}
