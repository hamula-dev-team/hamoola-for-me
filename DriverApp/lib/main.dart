import 'package:material_ui/material_ui.dart';
import 'package:hamoola_design_system/hamoola_design_system.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const HamoolaDriverApp());
}

class HamoolaDriverApp extends StatelessWidget {
  const HamoolaDriverApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'حمولة - السائق',
      debugShowCheckedModeBanner: false,
      theme: DriverTheme.lightTheme,
      themeMode: ThemeMode.light,
      home: const Directionality(
        textDirection: TextDirection.rtl,
        child: Scaffold(
          body: SizedBox.shrink(),
        ),
      ),
    );
  }
}
