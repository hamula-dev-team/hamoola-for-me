import 'package:material_ui/material_ui.dart';
import 'package:hamoola_design_system/hamoola_design_system.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const HamoolaShipperApp());
}

class HamoolaShipperApp extends StatelessWidget {
  const HamoolaShipperApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'حمولة - الشاحن',
      debugShowCheckedModeBanner: false,
      theme: ShipperTheme.lightTheme,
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
