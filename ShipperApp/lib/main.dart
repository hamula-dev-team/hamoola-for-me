import 'package:material_ui/material_ui.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const HamoolaShipperApp());
}

class HamoolaShipperApp extends StatelessWidget {
  const HamoolaShipperApp({super.key});

  @override
  Widget build(BuildContext context) {
    return const MaterialApp(
      title: 'حمولة - الشاحن',
      debugShowCheckedModeBanner: false,
      home: Directionality(
        textDirection: TextDirection.rtl,
        child: Scaffold(
          body: SizedBox.shrink(),
        ),
      ),
    );
  }
}
