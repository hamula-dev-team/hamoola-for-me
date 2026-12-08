import 'package:flutter/material.dart';

void main() {
  runApp(const HamoolaShipperApp());
}

class HamoolaShipperApp extends StatelessWidget {
  const HamoolaShipperApp({super.key});

  @override
  Widget build(BuildContext context) {
    return const MaterialApp(
      debugShowCheckedModeBanner: false,
      home: Scaffold(
        body: SizedBox.expand(),
      ),
    );
  }
}
