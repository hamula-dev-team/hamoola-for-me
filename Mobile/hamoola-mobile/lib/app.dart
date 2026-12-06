import 'package:cupertino_ui/cupertino_ui.dart' show GlobalCupertinoLocalizations;
import 'package:flutter_localizations/flutter_localizations.dart'
    show GlobalWidgetsLocalizations;
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'core/localization/l10n_extension.dart';
import 'core/router/app_router.dart';
import 'core/storage/app_preferences.dart';
import 'core/theme/app_colors.dart';
import 'core/theme/app_theme.dart';
import 'l10n/app_localizations.dart';

/// Root Application Widget for Hamoola with lifecycle management
class HamulaApp extends StatefulWidget {
  const HamulaApp({super.key});

  @override
  State<HamulaApp> createState() => _HamulaAppState();
}

class _HamulaAppState extends State<HamulaApp> with WidgetsBindingObserver {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    AppPreferences.instance.addListener(_handlePreferencesChanged);
    _applySystemUiStyle();
  }

  void _handlePreferencesChanged() {
    if (!mounted) return;
    setState(() {});
    _applySystemUiStyle();
  }

  Brightness get _effectiveBrightness {
    final mode = AppPreferences.instance.themeMode;
    if (mode == ThemeMode.dark) return Brightness.dark;
    if (mode == ThemeMode.light) return Brightness.light;
    return WidgetsBinding.instance.platformDispatcher.platformBrightness;
  }

  void _applySystemUiStyle() {
    final isDark = _effectiveBrightness == Brightness.dark;
    SystemChrome.setSystemUIOverlayStyle(
      SystemUiOverlayStyle(
        statusBarColor: Colors.transparent,
        statusBarIconBrightness: isDark ? Brightness.light : Brightness.dark,
        statusBarBrightness: isDark ? Brightness.dark : Brightness.light,
        systemNavigationBarColor: isDark
            ? AppColors.backgroundDark
            : AppColors.surfaceLight,
        systemNavigationBarIconBrightness: isDark
            ? Brightness.light
            : Brightness.dark,
        systemNavigationBarDividerColor: isDark
            ? AppColors.borderDark
            : AppColors.borderLight,
      ),
    );
  }

  @override
  void dispose() {
    AppPreferences.instance.removeListener(_handlePreferencesChanged);
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Preserves app state when moving to background or foreground
    if (state == AppLifecycleState.resumed) {
      // Returned from background: do NOT reset navigation or push splash!
      debugPrint(
        'HamulaApp resumed from background - preserving current screen state',
      );
    }
  }

  @override
  void didChangePlatformBrightness() {
    if (AppPreferences.instance.themeMode == ThemeMode.system) {
      if (mounted) setState(() {});
      _applySystemUiStyle();
    }
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      onGenerateTitle: (context) => context.l10n.appTitle,
      debugShowCheckedModeBanner: false,

      // Routing via go_router with persisted route restoration
      routerConfig: appRouter,

      // Design System Themes
      theme: AppTheme.lightTheme,
      darkTheme: AppTheme.darkTheme,
      themeMode: AppPreferences.instance.themeMode,

      // Native RTL Arabic Configuration (default and currently supported locale)
      locale: const Locale('ar'),
      supportedLocales: AppLocalizations.supportedLocales,
      localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
        AppLocalizations.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ],
    );
  }
}
