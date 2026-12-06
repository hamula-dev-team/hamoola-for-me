import 'package:material_ui/material_ui.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const HamoolaDriverApp());
}

class HamoolaDriverApp extends StatelessWidget {
  const HamoolaDriverApp({super.key});

  @override
  Widget build(BuildContext context) {
    return const MaterialApp(
      title: 'حمولة - السائق',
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
