import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'app.dart';
import 'core/database/app_database.dart';
import 'core/storage/app_preferences.dart';
import 'features/auth/domain/models/auth_simulation_store.dart';
import 'features/merchant/domain/models/merchant_simulation_store.dart';
import 'features/driver/domain/models/driver_simulation_store.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();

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

  // 3. Initialize SQLite Database & seed pristine demo data if fresh install
  try {
    await AppDatabase.instance.initDatabase();
    await AppDatabase.instance.seedInitialDataIfNeeded();

    // 4. Load persisted SQLite data into reactive state stores
    await AuthSimulationStore.instance.loadFromDatabase();
    await MerchantSimulationStore.instance.loadFromDatabase();
    await DriverSimulationStore.instance.loadFromDatabase();
  } catch (e) {
    debugPrint('Hamoola Database initialization note: $e');
  }

  // 5. Initialize persistent storage & restore existing session
  await AppPreferences.instance.init();

  runApp(const HamulaApp());
}
