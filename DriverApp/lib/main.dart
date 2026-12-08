import 'package:flutter/material.dart';

void main() {
  runApp(const HamoolaDriverApp());
}

class HamoolaDriverApp extends StatelessWidget {
  const HamoolaDriverApp({super.key});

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
