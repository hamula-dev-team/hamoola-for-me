import 'dart:ui';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'app.dart';
import 'core/database/app_database.dart';
import 'core/storage/app_preferences.dart';
import 'features/auth/data/repositories/auth_repository.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  PaintingBinding.instance.imageCache.maximumSize = 50;
  PaintingBinding.instance.imageCache.maximumSizeBytes = 20 * 1024 * 1024;

  FlutterError.onError = (details) {
    FlutterError.presentError(details);
    debugPrint('Hamoola FlutterError: ${details.exceptionAsString()}');
  };
  PlatformDispatcher.instance.onError = (error, stack) {
    debugPrint('Hamoola UnhandledError: $error\n$stack');
    return true;
  };

  // 1. Lock orientation strictly to portrait across the entire application
  await SystemChrome.setPreferredOrientations([
    DeviceOrientation.portraitUp,
    DeviceOrientation.portraitDown,
  ]);

  // 2. Set the initial system overlay style to match the device appearance.
  final startsDark =
      WidgetsBinding.instance.platformDispatcher.platformBrightness ==
      Brightness.dark;
  SystemChrome.setSystemUIOverlayStyle(
    SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      statusBarIconBrightness: startsDark ? Brightness.light : Brightness.dark,
      statusBarBrightness: startsDark ? Brightness.dark : Brightness.light,
    ),
  );

  // 3. Initialize SQLite without inserting demo accounts or transactions.
  try {
    await AppDatabase.instance.initDatabase();
  } catch (e) {
    debugPrint('Hamoola Database initialization note: $e');
  }

  // 5. Initialize persistent storage & restore existing session
  await AppPreferences.instance.init();

  // 6. Restore active secure session if tokens exist
  try {
    final profile = await AuthRepository.instance.restoreSession();
    if (profile != null) {
      AppPreferences.instance.setAuthenticatedRole(profile.authRole);
    }
  } catch (e) {
    debugPrint('Session restore note: $e');
  }

  runApp(const HamulaApp());
}
