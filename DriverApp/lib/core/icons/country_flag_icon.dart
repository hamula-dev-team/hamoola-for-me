import 'package:material_ui/material_ui.dart';

/// Renders local vector country flags for all 22 Arab League ISO alpha-2 codes.
class CountryFlagIcon extends StatelessWidget {
  const CountryFlagIcon({
    super.key,
    required this.isoCode,
    this.width = 24,
    this.height = 18,
  });

  final String isoCode;
  final double width;
  final double height;

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(3),
      child: CustomPaint(
        size: Size(width, height),
        painter: _CountryFlagPainter(isoCode.trim().toUpperCase()),
      ),
    );
  }
}

class _CountryFlagPainter extends CustomPainter {
  _CountryFlagPainter(this.code);

  final String code;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final p = Paint()..style = PaintingStyle.fill;

    void threeBands(Color top, Color mid, Color bot) {
      p.color = top;
      canvas.drawRect(Rect.fromLTWH(0, 0, w, h / 3), p);
      p.color = mid;
      canvas.drawRect(Rect.fromLTWH(0, h / 3, w, h / 3), p);
      p.color = bot;
      canvas.drawRect(Rect.fromLTWH(0, h * 2 / 3, w, h / 3), p);
    }

    void triangleHoist(Color color) {
      p.color = color;
      final path = Path()
        ..moveTo(0, 0)
        ..lineTo(w * 0.42, h / 2)
        ..lineTo(0, h)
        ..close();
      canvas.drawPath(path, p);
    }

    switch (code) {
      case 'YE':
        threeBands(const Color(0xFFCE1126), Colors.white, Colors.black);
      case 'SA':
        p.color = const Color(0xFF006C35);
        canvas.drawRect(Offset.zero & size, p);
        p.color = Colors.white;
        canvas.drawRRect(
          RRect.fromRectAndRadius(
            Rect.fromLTWH(w * 0.22, h * 0.36, w * 0.56, h * 0.1),
            const Radius.circular(1),
          ),
          p,
        );
        canvas.drawRRect(
          RRect.fromRectAndRadius(
            Rect.fromLTWH(w * 0.28, h * 0.56, w * 0.44, h * 0.08),
            const Radius.circular(1),
          ),
          p,
        );
      case 'AE':
        threeBands(const Color(0xFF00732F), Colors.white, Colors.black);
        p.color = const Color(0xFFFF0000);
        canvas.drawRect(Rect.fromLTWH(0, 0, w * 0.28, h), p);
      case 'OM':
        threeBands(Colors.white, const Color(0xFFDB161B), const Color(0xFF008000));
        p.color = const Color(0xFFDB161B);
        canvas.drawRect(Rect.fromLTWH(0, 0, w * 0.28, h), p);
      case 'KW':
        threeBands(const Color(0xFF007A3D), Colors.white, const Color(0xFFCE1126));
        p.color = Colors.black;
        canvas.drawPath(
          Path()
            ..moveTo(0, 0)
            ..lineTo(w * 0.3, h * 0.3)
            ..lineTo(w * 0.3, h * 0.7)
            ..lineTo(0, h)
            ..close(),
          p,
        );
      case 'QA':
        p.color = const Color(0xFF8D1B3D);
        canvas.drawRect(Offset.zero & size, p);
        p.color = Colors.white;
        canvas.drawRect(Rect.fromLTWH(0, 0, w * 0.32, h), p);
      case 'BH':
        p.color = const Color(0xFFCE1126);
        canvas.drawRect(Offset.zero & size, p);
        p.color = Colors.white;
        canvas.drawRect(Rect.fromLTWH(0, 0, w * 0.32, h), p);
      case 'EG':
        threeBands(const Color(0xFFCE1126), Colors.white, Colors.black);
        p.color = const Color(0xFFC09300);
        canvas.drawCircle(Offset(w / 2, h / 2), h * 0.1, p);
      case 'JO':
        threeBands(Colors.black, Colors.white, const Color(0xFF007A3D));
        triangleHoist(const Color(0xFFCE1126));
      case 'IQ':
        threeBands(const Color(0xFFCE1126), Colors.white, Colors.black);
        p.color = const Color(0xFF007A3D);
        canvas.drawRect(Rect.fromLTWH(w * 0.34, h * 0.46, w * 0.32, h * 0.08), p);
      case 'SY':
        threeBands(const Color(0xFFCE1126), Colors.white, Colors.black);
        p.color = const Color(0xFF007A3D);
        canvas.drawCircle(Offset(w * 0.38, h / 2), h * 0.08, p);
        canvas.drawCircle(Offset(w * 0.62, h / 2), h * 0.08, p);
      case 'LB':
        p.color = const Color(0xFFED1C24);
        canvas.drawRect(Offset.zero & size, p);
        p.color = Colors.white;
        canvas.drawRect(Rect.fromLTWH(0, h * 0.25, w, h * 0.5), p);
        p.color = const Color(0xFF00A651);
        canvas.drawPath(
          Path()
            ..moveTo(w * 0.5, h * 0.3)
            ..lineTo(w * 0.38, h * 0.68)
            ..lineTo(w * 0.62, h * 0.68)
            ..close(),
          p,
        );
      case 'PS':
        threeBands(Colors.black, Colors.white, const Color(0xFF007A3D));
        triangleHoist(const Color(0xFFCE1126));
      case 'SD':
        threeBands(const Color(0xFFD21034), Colors.white, Colors.black);
        triangleHoist(const Color(0xFF007229));
      case 'LY':
        p.color = Colors.black;
        canvas.drawRect(Offset.zero & size, p);
        p.color = const Color(0xFFE70013);
        canvas.drawRect(Rect.fromLTWH(0, 0, w, h * 0.25), p);
        p.color = const Color(0xFF239E46);
        canvas.drawRect(Rect.fromLTWH(0, h * 0.75, w, h * 0.25), p);
        p.color = Colors.white;
        canvas.drawCircle(Offset(w * 0.5, h * 0.5), h * 0.12, p);
      case 'TN':
        p.color = const Color(0xFFE70013);
        canvas.drawRect(Offset.zero & size, p);
        p.color = Colors.white;
        canvas.drawCircle(Offset(w * 0.5, h * 0.5), h * 0.25, p);
        p.color = const Color(0xFFE70013);
        canvas.drawCircle(Offset(w * 0.52, h * 0.5), h * 0.16, p);
      case 'DZ':
        p.color = const Color(0xFF006233);
        canvas.drawRect(Rect.fromLTWH(0, 0, w / 2, h), p);
        p.color = Colors.white;
        canvas.drawRect(Rect.fromLTWH(w / 2, 0, w / 2, h), p);
        p.color = const Color(0xFFD21034);
        canvas.drawCircle(Offset(w * 0.5, h * 0.5), h * 0.18, p);
      case 'MA':
        p.color = const Color(0xFFC1272D);
        canvas.drawRect(Offset.zero & size, p);
        p.color = const Color(0xFF006233);
        canvas.drawCircle(Offset(w * 0.5, h * 0.5), h * 0.14, p);
      case 'MR':
        p.color = const Color(0xFF00A95C);
        canvas.drawRect(Offset.zero & size, p);
        p.color = const Color(0xFFD01C1F);
        canvas.drawRect(Rect.fromLTWH(0, 0, w, h * 0.18), p);
        canvas.drawRect(Rect.fromLTWH(0, h * 0.82, w, h * 0.18), p);
        p.color = const Color(0xFFFFD700);
        canvas.drawCircle(Offset(w * 0.5, h * 0.54), h * 0.16, p);
      case 'SO':
        p.color = const Color(0xFF4189DD);
        canvas.drawRect(Offset.zero & size, p);
        p.color = Colors.white;
        canvas.drawCircle(Offset(w * 0.5, h * 0.5), h * 0.16, p);
      case 'DJ':
        p.color = const Color(0xFF6AB2E7);
        canvas.drawRect(Rect.fromLTWH(0, 0, w, h / 2), p);
        p.color = const Color(0xFF12AD2B);
        canvas.drawRect(Rect.fromLTWH(0, h / 2, w, h / 2), p);
        triangleHoist(Colors.white);
      case 'KM':
        p.color = const Color(0xFFFFC61E);
        canvas.drawRect(Rect.fromLTWH(0, 0, w, h * 0.25), p);
        p.color = Colors.white;
        canvas.drawRect(Rect.fromLTWH(0, h * 0.25, w, h * 0.25), p);
        p.color = const Color(0xFFCE1126);
        canvas.drawRect(Rect.fromLTWH(0, h * 0.5, w, h * 0.25), p);
        p.color = const Color(0xFF3A75C4);
        canvas.drawRect(Rect.fromLTWH(0, h * 0.75, w, h * 0.25), p);
        triangleHoist(const Color(0xFF3D8E33));
      default:
        p.color = const Color(0xFFE2E8F0);
        canvas.drawRect(Offset.zero & size, p);
    }

    final borderPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 0.7
      ..color = const Color(0xFF94A3B8).withValues(alpha: 0.45);
    canvas.drawRRect(
      RRect.fromRectAndRadius(Offset.zero & size, const Radius.circular(3)),
      borderPaint,
    );
  }

  @override
  bool shouldRepaint(covariant _CountryFlagPainter oldDelegate) =>
      oldDelegate.code != code;
}
