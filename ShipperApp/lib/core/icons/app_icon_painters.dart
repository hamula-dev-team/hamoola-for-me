import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon_name.dart';

/// Pure Flutter CustomPainter rendering locally authored vector paths.
class AppVectorIconPainter extends CustomPainter {
  const AppVectorIconPainter({
    required this.name,
    required this.color,
    this.accentColor,
  });

  final AppIconName name;
  final Color color;
  final Color? accentColor;

  @override
  void paint(Canvas canvas, Size size) {
    switch (name) {
      case AppIconName.hamoulaLogo:
        _paintHamoulaLogo(canvas, size);
      case AppIconName.idCard:
        _paintIdCard(canvas, size);
      case AppIconName.chevronDown:
        _paintChevronDown(canvas, size);
      case AppIconName.check:
        _paintCheck(canvas, size);
      case AppIconName.phoneTollFree:
        _paintPhoneTollFree(canvas, size);
      case AppIconName.whatsapp:
        _paintWhatsapp(canvas, size);
      case AppIconName.lock:
        _paintLock(canvas, size);
      case AppIconName.eye:
        _paintEye(canvas, size);
      case AppIconName.eyeOff:
        _paintEyeOff(canvas, size);
      case AppIconName.shieldCheck:
        _paintShieldCheck(canvas, size);
      case AppIconName.lockShield:
        _paintLockShield(canvas, size);
      case AppIconName.bell:
        _paintBell(canvas, size);
      case AppIconName.shieldAlert:
        _paintShieldAlert(canvas, size);
      case AppIconName.packagePlus:
        _paintPackagePlus(canvas, size);
      case AppIconName.emptyBox:
        _paintEmptyBox(canvas, size);
      case AppIconName.homeNav:
        _paintHomeNav(canvas, size);
      case AppIconName.truckNav:
        _paintTruckNav(canvas, size);
      case AppIconName.walletNav:
        _paintWalletNav(canvas, size);
      case AppIconName.accountNav:
        _paintAccountNav(canvas, size);
      case AppIconName.flagYemen:
        _paintFlagYemen(canvas, size);
      case AppIconName.flagSaudi:
        _paintFlagSaudi(canvas, size);
      case AppIconName.flagUae:
        _paintFlagUae(canvas, size);
      case AppIconName.flagOman:
        _paintFlagOman(canvas, size);
      case AppIconName.arrowBack:
        _paintArrowBack(canvas, size);
      case AppIconName.arrowForward:
        _paintArrowForward(canvas, size);
      case AppIconName.chevronEnd:
        _paintChevronEnd(canvas, size);
      case AppIconName.search:
        _paintSearch(canvas, size);
      case AppIconName.sliders:
        _paintSliders(canvas, size);
      case AppIconName.folderDraft:
        _paintFolderDraft(canvas, size);
      case AppIconName.plus:
        _paintPlus(canvas, size);
      case AppIconName.minus:
        _paintMinus(canvas, size);
      case AppIconName.edit:
        _paintEdit(canvas, size);
      case AppIconName.trash:
        _paintTrash(canvas, size);
      case AppIconName.mapPin:
        _paintMapPin(canvas, size);
      case AppIconName.clock:
        _paintClock(canvas, size);
      case AppIconName.calendar:
        _paintCalendar(canvas, size);
      case AppIconName.camera:
        _paintCamera(canvas, size);
      case AppIconName.paperclip:
        _paintPaperclip(canvas, size);
      case AppIconName.crosshair:
        _paintCrosshair(canvas, size);
      case AppIconName.checkCircle:
        _paintCheckCircle(canvas, size);
      case AppIconName.wifiOff:
        _paintWifiOff(canvas, size);
      case AppIconName.refresh:
        _paintRefresh(canvas, size);
      case AppIconName.send:
        _paintSend(canvas, size);
      case AppIconName.warningTriangle:
        _paintWarningTriangle(canvas, size);
      case AppIconName.cloudOff:
        _paintCloudOff(canvas, size);
      case AppIconName.cloudSystem:
        _paintCloudSystem(canvas, size);
      case AppIconName.chevronUp:
        _paintChevronUp(canvas, size);
      case AppIconName.copy:
        _paintCopy(canvas, size);
      case AppIconName.archive:
        _paintArchive(canvas, size);
      case AppIconName.keyRound:
        _paintKeyRound(canvas, size);
      case AppIconName.fingerprint:
        _paintFingerprint(canvas, size);
      case AppIconName.fileText:
        _paintFileText(canvas, size);
      case AppIconName.headphones:
        _paintHeadphones(canvas, size);
      case AppIconName.messageSquare:
        _paintMessageSquare(canvas, size);
      case AppIconName.share:
        _paintShare(canvas, size);
      case AppIconName.phoneCall:
        _paintPhoneCall(canvas, size);
      case AppIconName.palette:
        _paintPalette(canvas, size);
      case AppIconName.logOut:
        _paintLogOut(canvas, size);
    }
  }

  void _paintHamoulaLogo(Canvas canvas, Size size) {
    final sx = size.width / 24.0;
    final sy = size.height / 24.0;
    canvas.save();
    canvas.scale(sx, sy);

    final primaryFill = Paint()
      ..color = color
      ..style = PaintingStyle.fill;
    final accentFill = Paint()
      ..color = accentColor ?? color.withValues(alpha: 0.85)
      ..style = PaintingStyle.fill;
    final strokePaint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.7
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    // Stylized cargo container body
    final cargoRect = RRect.fromRectAndRadius(
      const Rect.fromLTWH(2.2, 5.2, 12.2, 10.6),
      const Radius.circular(2.2),
    );
    canvas.drawRRect(cargoRect, primaryFill);

    // Accent motion stripe on cargo container
    final stripeRect = RRect.fromRectAndRadius(
      const Rect.fromLTWH(4.2, 8.6, 8.2, 2.0),
      const Radius.circular(1.0),
    );
    canvas.drawRRect(stripeRect, accentFill);

    // Truck cab silhouette
    final cabPath = Path()
      ..moveTo(14.8, 8.2)
      ..lineTo(18.6, 8.2)
      ..quadraticBezierTo(19.6, 8.2, 20.1, 9.1)
      ..lineTo(21.6, 12.0)
      ..quadraticBezierTo(21.9, 12.6, 21.9, 13.3)
      ..lineTo(21.9, 15.8)
      ..lineTo(14.8, 15.8)
      ..close();
    canvas.drawPath(cabPath, strokePaint);

    // Cab window cutout accent
    final windowPath = Path()
      ..moveTo(16.2, 9.6)
      ..lineTo(18.6, 9.6)
      ..lineTo(19.9, 12.1)
      ..lineTo(16.2, 12.1)
      ..close();
    canvas.drawPath(windowPath, accentFill);

    // Wheels
    final wheelStroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.8;
    final wheelCenterFill = Paint()
      ..color = accentColor ?? color
      ..style = PaintingStyle.fill;

    canvas.drawCircle(const Offset(6.8, 17.8), 2.1, wheelStroke);
    canvas.drawCircle(const Offset(6.8, 17.8), 0.7, wheelCenterFill);
    canvas.drawCircle(const Offset(18.0, 17.8), 2.1, wheelStroke);
    canvas.drawCircle(const Offset(18.0, 17.8), 0.7, wheelCenterFill);

    canvas.restore();
  }

  void _paintIdCard(Canvas canvas, Size size) {
    final sx = size.width / 24.0;
    final sy = size.height / 24.0;
    canvas.save();
    canvas.scale(sx, sy);

    final stroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.75
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    // Outer card outline
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        const Rect.fromLTWH(2.2, 4.5, 19.6, 15.0),
        const Radius.circular(2.6),
      ),
      stroke,
    );

    // Portrait head
    canvas.drawCircle(const Offset(8.2, 10.1), 2.0, stroke);

    // Portrait shoulders
    final shoulders = Path()
      ..moveTo(5.3, 15.6)
      ..quadraticBezierTo(5.8, 13.4, 8.2, 13.4)
      ..quadraticBezierTo(10.6, 13.4, 11.1, 15.6);
    canvas.drawPath(shoulders, stroke);

    // Identity text lines
    canvas.drawLine(const Offset(13.4, 9.3), const Offset(19.0, 9.3), stroke);
    canvas.drawLine(const Offset(13.4, 12.4), const Offset(19.0, 12.4), stroke);
    canvas.drawLine(const Offset(13.4, 15.5), const Offset(17.2, 15.5), stroke);

    canvas.restore();
  }

  void _paintChevronDown(Canvas canvas, Size size) {
    final sx = size.width / 24.0;
    final sy = size.height / 24.0;
    canvas.save();
    canvas.scale(sx, sy);

    final stroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.1
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    final path = Path()
      ..moveTo(6.0, 9.0)
      ..lineTo(12.0, 15.0)
      ..lineTo(18.0, 9.0);
    canvas.drawPath(path, stroke);

    canvas.restore();
  }

  void _paintCheck(Canvas canvas, Size size) {
    final sx = size.width / 24.0;
    final sy = size.height / 24.0;
    canvas.save();
    canvas.scale(sx, sy);

    final stroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.6
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    final path = Path()
      ..moveTo(5.0, 12.4)
      ..lineTo(9.8, 17.0)
      ..lineTo(19.0, 7.2);
    canvas.drawPath(path, stroke);

    canvas.restore();
  }

  void _paintPhoneTollFree(Canvas canvas, Size size) {
    final sx = size.width / 24.0;
    final sy = size.height / 24.0;
    canvas.save();
    canvas.scale(sx, sy);

    final stroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.8
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    // Phone handset
    final handset = Path()
      ..moveTo(5.6, 3.8)
      ..lineTo(8.9, 3.8)
      ..quadraticBezierTo(9.7, 3.8, 9.9, 4.6)
      ..lineTo(10.6, 7.6)
      ..quadraticBezierTo(10.7, 8.3, 10.1, 8.8)
      ..lineTo(8.3, 10.2)
      ..quadraticBezierTo(9.9, 13.4, 13.8, 15.7)
      ..lineTo(15.2, 13.9)
      ..quadraticBezierTo(15.7, 13.3, 16.4, 13.4)
      ..lineTo(19.4, 14.1)
      ..quadraticBezierTo(20.2, 14.3, 20.2, 15.1)
      ..lineTo(20.2, 18.4)
      ..quadraticBezierTo(20.2, 19.8, 18.7, 19.9)
      ..quadraticBezierTo(6.2, 19.4, 4.1, 5.3)
      ..quadraticBezierTo(4.2, 3.8, 5.6, 3.8)
      ..close();
    canvas.drawPath(handset, stroke);

    // Support signal arcs
    canvas.drawArc(
      Rect.fromCircle(center: const Offset(14.5, 9.5), radius: 3.4),
      -1.35,
      1.2,
      false,
      stroke,
    );
    canvas.drawArc(
      Rect.fromCircle(center: const Offset(14.5, 9.5), radius: 6.2),
      -1.35,
      1.2,
      false,
      stroke,
    );

    canvas.restore();
  }

  void _paintWhatsapp(Canvas canvas, Size size) {
    final sx = size.width / 24.0;
    final sy = size.height / 24.0;
    canvas.save();
    canvas.scale(sx, sy);

    final stroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.8
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    // Speech bubble outline with bottom-left tail
    final bubble = Path()
      ..moveTo(4.6, 19.6)
      ..lineTo(5.6, 16.2)
      ..cubicTo(3.9, 13.5, 4.1, 9.7, 6.4, 7.1)
      ..cubicTo(9.3, 3.9, 14.3, 3.7, 17.5, 6.6)
      ..cubicTo(20.7, 9.5, 20.9, 14.5, 18.0, 17.7)
      ..cubicTo(15.4, 20.5, 11.2, 20.8, 8.2, 18.7)
      ..close();
    canvas.drawPath(bubble, stroke);

    // Inner phone receiver curve
    final receiver = Path()
      ..moveTo(9.0, 8.8)
      ..quadraticBezierTo(8.5, 9.5, 8.8, 10.5)
      ..quadraticBezierTo(9.8, 13.4, 13.5, 15.0)
      ..quadraticBezierTo(14.6, 15.3, 15.2, 14.7)
      ..lineTo(15.8, 13.8)
      ..quadraticBezierTo(16.0, 13.4, 15.5, 13.1)
      ..lineTo(14.0, 12.4)
      ..quadraticBezierTo(13.6, 12.2, 13.3, 12.6)
      ..lineTo(12.8, 13.1)
      ..quadraticBezierTo(11.4, 12.4, 10.7, 11.1)
      ..lineTo(11.2, 10.6)
      ..quadraticBezierTo(11.5, 10.3, 11.3, 9.9)
      ..lineTo(10.6, 8.5)
      ..quadraticBezierTo(10.3, 8.1, 9.8, 8.3)
      ..close();
    canvas.drawPath(receiver, Paint()..color = color..style = PaintingStyle.fill);

    canvas.restore();
  }

  void _paintLock(Canvas canvas, Size size) {
    final sx = size.width / 24.0;
    final sy = size.height / 24.0;
    canvas.save();
    canvas.scale(sx, sy);

    final stroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.8
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    // Lock body
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        const Rect.fromLTWH(4.5, 10.5, 15.0, 10.0),
        const Radius.circular(2.6),
      ),
      stroke,
    );

    // Shackle arc
    final shackle = Path()
      ..moveTo(8.0, 10.5)
      ..lineTo(8.0, 7.6)
      ..cubicTo(8.0, 4.4, 16.0, 4.4, 16.0, 7.6)
      ..lineTo(16.0, 10.5);
    canvas.drawPath(shackle, stroke);

    // Keyhole detail
    canvas.drawCircle(
      const Offset(12.0, 15.0),
      1.1,
      Paint()
        ..color = color
        ..style = PaintingStyle.fill,
    );
    canvas.drawLine(const Offset(12.0, 15.8), const Offset(12.0, 17.5), stroke);

    canvas.restore();
  }

  void _paintEye(Canvas canvas, Size size) {
    final sx = size.width / 24.0;
    final sy = size.height / 24.0;
    canvas.save();
    canvas.scale(sx, sy);

    final stroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.8
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    final outline = Path()
      ..moveTo(2.2, 12.0)
      ..cubicTo(4.8, 7.4, 8.2, 5.5, 12.0, 5.5)
      ..cubicTo(15.8, 5.5, 19.2, 7.4, 21.8, 12.0)
      ..cubicTo(19.2, 16.6, 15.8, 18.5, 12.0, 18.5)
      ..cubicTo(8.2, 18.5, 4.8, 16.6, 2.2, 12.0)
      ..close();
    canvas.drawPath(outline, stroke);
    canvas.drawCircle(const Offset(12.0, 12.0), 2.8, stroke);

    canvas.restore();
  }

  void _paintEyeOff(Canvas canvas, Size size) {
    final sx = size.width / 24.0;
    final sy = size.height / 24.0;
    canvas.save();
    canvas.scale(sx, sy);

    final stroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.8
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    // Top eyelid curve
    final topLid = Path()
      ..moveTo(2.4, 11.4)
      ..cubicTo(5.0, 7.2, 8.4, 5.5, 12.0, 5.5)
      ..cubicTo(15.4, 5.5, 18.6, 7.0, 21.6, 12.0);
    canvas.drawPath(topLid, stroke);

    // Bottom eyelid curve
    final bottomLid = Path()
      ..moveTo(2.4, 12.2)
      ..cubicTo(5.2, 16.8, 8.5, 18.5, 12.0, 18.5)
      ..cubicTo(13.8, 18.5, 15.4, 18.0, 17.0, 17.0);
    canvas.drawPath(bottomLid, stroke);

    // Partial pupil arc
    canvas.drawArc(
      Rect.fromCircle(center: const Offset(12.0, 12.0), radius: 2.8),
      0.8,
      2.6,
      false,
      stroke,
    );

    // Diagonal slash
    canvas.drawLine(const Offset(3.5, 3.5), const Offset(20.5, 20.5), stroke);

    canvas.restore();
  }

  void _paintShieldCheck(Canvas canvas, Size size) {
    final sx = size.width / 24.0;
    final sy = size.height / 24.0;
    canvas.save();
    canvas.scale(sx, sy);

    final stroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.9
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    final shield = Path()
      ..moveTo(12.0, 2.8)
      ..lineTo(19.2, 5.8)
      ..lineTo(19.2, 11.4)
      ..cubicTo(19.2, 16.0, 16.1, 19.6, 12.0, 21.2)
      ..cubicTo(7.9, 19.6, 4.8, 16.0, 4.8, 11.4)
      ..lineTo(4.8, 5.8)
      ..close();
    canvas.drawPath(shield, stroke);

    final check = Path()
      ..moveTo(8.8, 12.2)
      ..lineTo(11.1, 14.5)
      ..lineTo(15.4, 9.8);
    canvas.drawPath(check, stroke);

    canvas.restore();
  }

  void _paintLockShield(Canvas canvas, Size size) {
    final sx = size.width / 24.0;
    final sy = size.height / 24.0;
    canvas.save();
    canvas.scale(sx, sy);

    final stroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.8
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    // Padlock body on left-center
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        const Rect.fromLTWH(3.6, 10.6, 12.2, 9.2),
        const Radius.circular(2.4),
      ),
      stroke,
    );

    // Padlock shackle
    final shackle = Path()
      ..moveTo(6.4, 10.6)
      ..lineTo(6.4, 7.6)
      ..cubicTo(6.4, 4.7, 13.0, 4.7, 13.0, 7.6)
      ..lineTo(13.0, 9.6);
    canvas.drawPath(shackle, stroke);

    // Keyhole
    canvas.drawCircle(
      const Offset(9.7, 14.7),
      1.0,
      Paint()
        ..color = color
        ..style = PaintingStyle.fill,
    );
    canvas.drawLine(const Offset(9.7, 15.6), const Offset(9.7, 17.2), stroke);

    // Small verification shield badge on bottom-right
    final badgeFill = Paint()
      ..color = color.withValues(alpha: 0.12)
      ..style = PaintingStyle.fill;
    final badge = Path()
      ..moveTo(17.6, 11.4)
      ..lineTo(21.2, 12.8)
      ..lineTo(21.2, 15.8)
      ..cubicTo(21.2, 18.2, 19.6, 20.1, 17.6, 21.0)
      ..cubicTo(15.6, 20.1, 14.0, 18.2, 14.0, 15.8)
      ..lineTo(14.0, 12.8)
      ..close();
    canvas.drawPath(badge, badgeFill);
    canvas.drawPath(badge, stroke);

    final check = Path()
      ..moveTo(16.0, 16.0)
      ..lineTo(17.2, 17.2)
      ..lineTo(19.4, 14.9);
    canvas.drawPath(check, stroke);

    canvas.restore();
  }

  void _paintBell(Canvas canvas, Size size) {
    final sx = size.width / 24.0;
    final sy = size.height / 24.0;
    canvas.save();
    canvas.scale(sx, sy);

    final stroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.85
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    final bell = Path()
      ..moveTo(18.0, 15.2)
      ..lineTo(18.0, 10.2)
      ..cubicTo(18.0, 6.9, 15.3, 4.4, 12.0, 4.4)
      ..cubicTo(8.7, 4.4, 6.0, 6.9, 6.0, 10.2)
      ..lineTo(6.0, 15.2)
      ..lineTo(4.2, 17.4)
      ..lineTo(19.8, 17.4)
      ..close();
    canvas.drawPath(bell, stroke);

    // Top bell crown
    canvas.drawLine(const Offset(12.0, 2.8), const Offset(12.0, 4.4), stroke);

    // Clapper arc
    canvas.drawArc(
      Rect.fromLTWH(9.6, 17.4, 4.8, 3.2),
      0,
      3.14159,
      false,
      stroke,
    );

    canvas.restore();
  }

  void _paintShieldAlert(Canvas canvas, Size size) {
    final sx = size.width / 24.0;
    final sy = size.height / 24.0;
    canvas.save();
    canvas.scale(sx, sy);

    final stroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.9
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    final shield = Path()
      ..moveTo(12.0, 2.8)
      ..lineTo(19.2, 5.8)
      ..lineTo(19.2, 11.4)
      ..cubicTo(19.2, 16.0, 16.1, 19.6, 12.0, 21.2)
      ..cubicTo(7.9, 19.6, 4.8, 16.0, 4.8, 11.4)
      ..lineTo(4.8, 5.8)
      ..close();
    canvas.drawPath(shield, stroke);

    canvas.drawLine(const Offset(12.0, 8.2), const Offset(12.0, 12.8), stroke);
    canvas.drawCircle(
      const Offset(12.0, 15.9),
      1.05,
      Paint()
        ..color = color
        ..style = PaintingStyle.fill,
    );

    canvas.restore();
  }

  void _paintPackagePlus(Canvas canvas, Size size) {
    final sx = size.width / 24.0;
    final sy = size.height / 24.0;
    canvas.save();
    canvas.scale(sx, sy);

    final stroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.8
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    // Parcel hexagon outline
    final box = Path()
      ..moveTo(12.0, 2.8)
      ..lineTo(19.6, 7.0)
      ..lineTo(19.6, 12.4)
      ..moveTo(12.0, 2.8)
      ..lineTo(4.4, 7.0)
      ..lineTo(4.4, 15.8)
      ..lineTo(12.0, 20.0)
      ..lineTo(13.8, 19.0);
    canvas.drawPath(box, stroke);

    // Top inner crease & center spine
    canvas.drawLine(const Offset(4.4, 7.0), const Offset(12.0, 11.2), stroke);
    canvas.drawLine(const Offset(19.6, 7.0), const Offset(12.0, 11.2), stroke);
    canvas.drawLine(const Offset(12.0, 11.2), const Offset(12.0, 20.0), stroke);
    canvas.drawLine(const Offset(8.2, 4.9), const Offset(15.8, 9.1), stroke);

    // Plus badge at bottom-right
    canvas.drawCircle(
      const Offset(18.0, 17.4),
      3.8,
      Paint()
        ..color = color.withValues(alpha: 0.12)
        ..style = PaintingStyle.fill,
    );
    canvas.drawCircle(const Offset(18.0, 17.4), 3.8, stroke);
    canvas.drawLine(const Offset(18.0, 15.7), const Offset(18.0, 19.1), stroke);
    canvas.drawLine(const Offset(16.3, 17.4), const Offset(19.7, 17.4), stroke);

    canvas.restore();
  }

  void _paintEmptyBox(Canvas canvas, Size size) {
    final sx = size.width / 24.0;
    final sy = size.height / 24.0;
    canvas.save();
    canvas.scale(sx, sy);

    final stroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.65
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    final softFill = Paint()
      ..color = color.withValues(alpha: 0.1)
      ..style = PaintingStyle.fill;

    // Open box body
    final body = Path()
      ..moveTo(4.5, 9.5)
      ..lineTo(12.0, 13.0)
      ..lineTo(19.5, 9.5)
      ..lineTo(19.5, 17.2)
      ..lineTo(12.0, 20.8)
      ..lineTo(4.5, 17.2)
      ..close();
    canvas.drawPath(body, softFill);
    canvas.drawPath(body, stroke);
    canvas.drawLine(const Offset(12.0, 13.0), const Offset(12.0, 20.8), stroke);

    // Open top flaps
    final leftFlap = Path()
      ..moveTo(4.5, 9.5)
      ..lineTo(2.6, 6.3)
      ..lineTo(9.8, 4.2)
      ..lineTo(12.0, 7.2);
    canvas.drawPath(leftFlap, stroke);

    final rightFlap = Path()
      ..moveTo(19.5, 9.5)
      ..lineTo(21.4, 6.3)
      ..lineTo(14.2, 4.2)
      ..lineTo(12.0, 7.2);
    canvas.drawPath(rightFlap, stroke);

    canvas.drawLine(const Offset(4.5, 9.5), const Offset(12.0, 7.2), stroke);
    canvas.drawLine(const Offset(19.5, 9.5), const Offset(12.0, 7.2), stroke);

    canvas.restore();
  }

  void _paintHomeNav(Canvas canvas, Size size) {
    final sx = size.width / 24.0;
    final sy = size.height / 24.0;
    canvas.save();
    canvas.scale(sx, sy);

    final stroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.85
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    final house = Path()
      ..moveTo(3.4, 10.6)
      ..lineTo(12.0, 3.8)
      ..lineTo(20.6, 10.6)
      ..moveTo(5.6, 9.0)
      ..lineTo(5.6, 19.4)
      ..quadraticBezierTo(5.6, 20.2, 6.4, 20.2)
      ..lineTo(17.6, 20.2)
      ..quadraticBezierTo(18.4, 20.2, 18.4, 19.4)
      ..lineTo(18.4, 9.0);
    canvas.drawPath(house, stroke);

    final door = Path()
      ..moveTo(9.8, 20.2)
      ..lineTo(9.8, 14.2)
      ..quadraticBezierTo(9.8, 13.4, 10.6, 13.4)
      ..lineTo(13.4, 13.4)
      ..quadraticBezierTo(14.2, 13.4, 14.2, 14.2)
      ..lineTo(14.2, 20.2);
    canvas.drawPath(door, stroke);

    canvas.restore();
  }

  void _paintTruckNav(Canvas canvas, Size size) {
    final sx = size.width / 24.0;
    final sy = size.height / 24.0;
    canvas.save();
    canvas.scale(sx, sy);

    final stroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.85
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    // Cargo body
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        const Rect.fromLTWH(2.6, 5.8, 11.6, 10.2),
        const Radius.circular(1.8),
      ),
      stroke,
    );

    // Cab
    final cab = Path()
      ..moveTo(14.2, 9.0)
      ..lineTo(18.2, 9.0)
      ..lineTo(21.0, 12.2)
      ..lineTo(21.0, 16.0)
      ..lineTo(14.2, 16.0);
    canvas.drawPath(cab, stroke);

    // Wheels
    canvas.drawCircle(const Offset(7.0, 18.2), 2.0, stroke);
    canvas.drawCircle(const Offset(17.6, 18.2), 2.0, stroke);

    canvas.restore();
  }

  void _paintWalletNav(Canvas canvas, Size size) {
    final sx = size.width / 24.0;
    final sy = size.height / 24.0;
    canvas.save();
    canvas.scale(sx, sy);

    final stroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.85
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    // Outer wallet body
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        const Rect.fromLTWH(3.0, 6.2, 18.0, 13.0),
        const Radius.circular(2.6),
      ),
      stroke,
    );

    // Top flap fold
    final flap = Path()
      ..moveTo(4.2, 6.2)
      ..lineTo(16.6, 4.0)
      ..quadraticBezierTo(18.2, 3.8, 18.4, 5.4)
      ..lineTo(18.4, 6.2);
    canvas.drawPath(flap, stroke);

    // Clasp pocket & dot
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        const Rect.fromLTWH(15.0, 10.6, 6.0, 4.4),
        const Radius.circular(1.4),
      ),
      stroke,
    );
    canvas.drawCircle(
      const Offset(17.2, 12.8),
      0.9,
      Paint()
        ..color = color
        ..style = PaintingStyle.fill,
    );

    canvas.restore();
  }

  void _paintAccountNav(Canvas canvas, Size size) {
    final sx = size.width / 24.0;
    final sy = size.height / 24.0;
    canvas.save();
    canvas.scale(sx, sy);

    final stroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.85
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    canvas.drawCircle(const Offset(12.0, 7.8), 3.6, stroke);

    final shoulders = Path()
      ..moveTo(4.8, 19.6)
      ..cubicTo(5.6, 15.2, 8.6, 13.8, 12.0, 13.8)
      ..cubicTo(15.4, 13.8, 18.4, 15.2, 19.2, 19.6);
    canvas.drawPath(shoulders, stroke);

    canvas.restore();
  }

  void _paintFlagYemen(Canvas canvas, Size size) {
    final rect = Rect.fromLTWH(0, size.height * 0.14, size.width, size.height * 0.72);
    final rrect = RRect.fromRectAndRadius(rect, Radius.circular(size.width * 0.14));

    canvas.save();
    canvas.clipRRect(rrect);

    final bandH = rect.height / 3.0;
    canvas.drawRect(
      Rect.fromLTWH(rect.left, rect.top, rect.width, bandH),
      Paint()..color = const Color(0xFFCE1126),
    );
    canvas.drawRect(
      Rect.fromLTWH(rect.left, rect.top + bandH, rect.width, bandH),
      Paint()..color = const Color(0xFFFFFFFF),
    );
    canvas.drawRect(
      Rect.fromLTWH(rect.left, rect.top + bandH * 2, rect.width, bandH),
      Paint()..color = const Color(0xFF000000),
    );
    canvas.restore();

    canvas.drawRRect(
      rrect,
      Paint()
        ..color = const Color(0xFFCBD5E1)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 0.8,
    );
  }

  void _paintFlagSaudi(Canvas canvas, Size size) {
    final rect = Rect.fromLTWH(0, size.height * 0.14, size.width, size.height * 0.72);
    final rrect = RRect.fromRectAndRadius(rect, Radius.circular(size.width * 0.14));

    canvas.save();
    canvas.clipRRect(rrect);
    canvas.drawRect(rect, Paint()..color = const Color(0xFF006C35));

    final white = Paint()
      ..color = Colors.white
      ..style = PaintingStyle.stroke
      ..strokeWidth = size.height * 0.07
      ..strokeCap = StrokeCap.round;

    // Stylized emblem & sword motif
    canvas.drawLine(
      Offset(rect.left + rect.width * 0.25, rect.top + rect.height * 0.42),
      Offset(rect.left + rect.width * 0.75, rect.top + rect.height * 0.42),
      white,
    );
    canvas.drawLine(
      Offset(rect.left + rect.width * 0.24, rect.top + rect.height * 0.68),
      Offset(rect.left + rect.width * 0.76, rect.top + rect.height * 0.68),
      white,
    );
    canvas.restore();
  }

  void _paintFlagUae(Canvas canvas, Size size) {
    final rect = Rect.fromLTWH(0, size.height * 0.14, size.width, size.height * 0.72);
    final rrect = RRect.fromRectAndRadius(rect, Radius.circular(size.width * 0.14));

    canvas.save();
    canvas.clipRRect(rrect);
    final stripeH = rect.height / 3.0;
    final hoistW = rect.width * 0.28;

    canvas.drawRect(
      Rect.fromLTWH(rect.left, rect.top, rect.width, stripeH),
      Paint()..color = const Color(0xFF00732F),
    );
    canvas.drawRect(
      Rect.fromLTWH(rect.left, rect.top + stripeH, rect.width, stripeH),
      Paint()..color = const Color(0xFFFFFFFF),
    );
    canvas.drawRect(
      Rect.fromLTWH(rect.left, rect.top + stripeH * 2, rect.width, stripeH),
      Paint()..color = const Color(0xFF000000),
    );
    canvas.drawRect(
      Rect.fromLTWH(rect.left, rect.top, hoistW, rect.height),
      Paint()..color = const Color(0xFFFF0000),
    );
    canvas.restore();

    canvas.drawRRect(
      rrect,
      Paint()
        ..color = const Color(0xFFCBD5E1)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 0.8,
    );
  }

  void _paintFlagOman(Canvas canvas, Size size) {
    final rect = Rect.fromLTWH(0, size.height * 0.14, size.width, size.height * 0.72);
    final rrect = RRect.fromRectAndRadius(rect, Radius.circular(size.width * 0.14));

    canvas.save();
    canvas.clipRRect(rrect);
    final stripeH = rect.height / 3.0;
    final hoistW = rect.width * 0.28;

    canvas.drawRect(
      Rect.fromLTWH(rect.left, rect.top, rect.width, stripeH),
      Paint()..color = const Color(0xFFFFFFFF),
    );
    canvas.drawRect(
      Rect.fromLTWH(rect.left, rect.top + stripeH, rect.width, stripeH),
      Paint()..color = const Color(0xFFDB161B),
    );
    canvas.drawRect(
      Rect.fromLTWH(rect.left, rect.top + stripeH * 2, rect.width, stripeH),
      Paint()..color = const Color(0xFF008000),
    );
    canvas.drawRect(
      Rect.fromLTWH(rect.left, rect.top, hoistW, rect.height),
      Paint()..color = const Color(0xFFDB161B),
    );
    canvas.restore();

    canvas.drawRRect(
      rrect,
      Paint()
        ..color = const Color(0xFFCBD5E1)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 0.8,
    );
  }

  Paint _strokePaint([double width = 1.9]) => Paint()
    ..color = color
    ..style = PaintingStyle.stroke
    ..strokeWidth = width
    ..strokeCap = StrokeCap.round
    ..strokeJoin = StrokeJoin.round;

  void _paintArrowBack(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint(2.0);
    canvas.drawLine(const Offset(19.0, 12.0), const Offset(5.0, 12.0), p);
    final head = Path()
      ..moveTo(11.0, 6.0)
      ..lineTo(5.0, 12.0)
      ..lineTo(11.0, 18.0);
    canvas.drawPath(head, p);
    canvas.restore();
  }

  void _paintArrowForward(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint(2.0);
    canvas.drawLine(const Offset(5.0, 12.0), const Offset(19.0, 12.0), p);
    final head = Path()
      ..moveTo(13.0, 6.0)
      ..lineTo(19.0, 12.0)
      ..lineTo(13.0, 18.0);
    canvas.drawPath(head, p);
    canvas.restore();
  }

  void _paintChevronEnd(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final path = Path()
      ..moveTo(9.0, 6.0)
      ..lineTo(15.0, 12.0)
      ..lineTo(9.0, 18.0);
    canvas.drawPath(path, _strokePaint(2.1));
    canvas.restore();
  }

  void _paintSearch(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint(1.9);
    canvas.drawCircle(const Offset(10.8, 10.8), 6.4, p);
    canvas.drawLine(const Offset(15.5, 15.5), const Offset(20.2, 20.2), p);
    canvas.restore();
  }

  void _paintSliders(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint(1.85);
    canvas.drawLine(const Offset(4.0, 7.0), const Offset(20.0, 7.0), p);
    canvas.drawLine(const Offset(4.0, 12.0), const Offset(20.0, 12.0), p);
    canvas.drawLine(const Offset(4.0, 17.0), const Offset(20.0, 17.0), p);
    final fill = Paint()
      ..color = color
      ..style = PaintingStyle.fill;
    canvas.drawCircle(const Offset(9.0, 7.0), 2.1, fill);
    canvas.drawCircle(const Offset(15.0, 12.0), 2.1, fill);
    canvas.drawCircle(const Offset(10.5, 17.0), 2.1, fill);
    canvas.restore();
  }

  void _paintFolderDraft(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint(1.85);
    final folder = Path()
      ..moveTo(3.2, 6.4)
      ..quadraticBezierTo(3.2, 4.8, 4.8, 4.8)
      ..lineTo(9.4, 4.8)
      ..lineTo(11.4, 7.2)
      ..lineTo(19.2, 7.2)
      ..quadraticBezierTo(20.8, 7.2, 20.8, 8.8)
      ..lineTo(20.8, 17.6)
      ..quadraticBezierTo(20.8, 19.2, 19.2, 19.2)
      ..lineTo(4.8, 19.2)
      ..quadraticBezierTo(3.2, 19.2, 3.2, 17.6)
      ..close();
    canvas.drawPath(folder, p);
    canvas.drawLine(const Offset(8.0, 12.0), const Offset(16.0, 12.0), p);
    canvas.drawLine(const Offset(8.0, 15.2), const Offset(13.5, 15.2), p);
    canvas.restore();
  }

  void _paintPlus(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint(2.2);
    canvas.drawLine(const Offset(12.0, 5.0), const Offset(12.0, 19.0), p);
    canvas.drawLine(const Offset(5.0, 12.0), const Offset(19.0, 12.0), p);
    canvas.restore();
  }

  void _paintMinus(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    canvas.drawLine(
      const Offset(5.0, 12.0),
      const Offset(19.0, 12.0),
      _strokePaint(2.2),
    );
    canvas.restore();
  }

  void _paintEdit(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint(1.85);
    final pen = Path()
      ..moveTo(14.8, 4.6)
      ..lineTo(19.4, 9.2)
      ..lineTo(8.8, 19.8)
      ..lineTo(4.2, 19.8)
      ..lineTo(4.2, 15.2)
      ..close();
    canvas.drawPath(pen, p);
    canvas.drawLine(const Offset(12.6, 6.8), const Offset(17.2, 11.4), p);
    canvas.restore();
  }

  void _paintTrash(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint(1.85);
    canvas.drawLine(const Offset(4.5, 6.8), const Offset(19.5, 6.8), p);
    final handle = Path()
      ..moveTo(9.2, 6.8)
      ..lineTo(9.2, 4.5)
      ..lineTo(14.8, 4.5)
      ..lineTo(14.8, 6.8);
    canvas.drawPath(handle, p);
    final bin = Path()
      ..moveTo(6.4, 6.8)
      ..lineTo(7.4, 19.2)
      ..quadraticBezierTo(7.5, 20.2, 8.6, 20.2)
      ..lineTo(15.4, 20.2)
      ..quadraticBezierTo(16.5, 20.2, 16.6, 19.2)
      ..lineTo(17.6, 6.8);
    canvas.drawPath(bin, p);
    canvas.drawLine(const Offset(10.2, 10.4), const Offset(10.4, 16.6), p);
    canvas.drawLine(const Offset(13.8, 10.4), const Offset(13.6, 16.6), p);
    canvas.restore();
  }

  void _paintMapPin(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint(1.85);
    final pin = Path()
      ..moveTo(12.0, 21.0)
      ..cubicTo(7.2, 16.2, 5.2, 12.8, 5.2, 9.6)
      ..cubicTo(5.2, 5.8, 8.2, 3.0, 12.0, 3.0)
      ..cubicTo(15.8, 3.0, 18.8, 5.8, 18.8, 9.6)
      ..cubicTo(18.8, 12.8, 16.8, 16.2, 12.0, 21.0)
      ..close();
    canvas.drawPath(pin, p);
    canvas.drawCircle(const Offset(12.0, 9.5), 2.5, p);
    canvas.restore();
  }

  void _paintClock(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint(1.85);
    canvas.drawCircle(const Offset(12.0, 12.0), 8.6, p);
    canvas.drawLine(const Offset(12.0, 7.2), const Offset(12.0, 12.2), p);
    canvas.drawLine(const Offset(12.0, 12.2), const Offset(15.6, 14.2), p);
    canvas.restore();
  }

  void _paintCalendar(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint(1.85);
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        const Rect.fromLTWH(3.6, 5.4, 16.8, 15.0),
        const Radius.circular(2.4),
      ),
      p,
    );
    canvas.drawLine(const Offset(3.6, 9.8), const Offset(20.4, 9.8), p);
    canvas.drawLine(const Offset(8.2, 3.4), const Offset(8.2, 6.6), p);
    canvas.drawLine(const Offset(15.8, 3.4), const Offset(15.8, 6.6), p);
    canvas.restore();
  }

  void _paintCamera(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint(1.85);
    final body = Path()
      ..moveTo(4.0, 8.2)
      ..quadraticBezierTo(4.0, 6.8, 5.4, 6.8)
      ..lineTo(7.8, 6.8)
      ..lineTo(9.4, 4.6)
      ..lineTo(14.6, 4.6)
      ..lineTo(16.2, 6.8)
      ..lineTo(18.6, 6.8)
      ..quadraticBezierTo(20.0, 6.8, 20.0, 8.2)
      ..lineTo(20.0, 17.8)
      ..quadraticBezierTo(20.0, 19.2, 18.6, 19.2)
      ..lineTo(5.4, 19.2)
      ..quadraticBezierTo(4.0, 19.2, 4.0, 17.8)
      ..close();
    canvas.drawPath(body, p);
    canvas.drawCircle(const Offset(12.0, 12.8), 3.4, p);
    canvas.restore();
  }

  void _paintPaperclip(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint(1.85);
    final clip = Path()
      ..moveTo(15.6, 7.6)
      ..lineTo(8.8, 14.4)
      ..cubicTo(7.4, 15.8, 7.4, 18.0, 8.8, 19.4)
      ..cubicTo(10.2, 20.8, 12.4, 20.8, 13.8, 19.4)
      ..lineTo(19.6, 13.6)
      ..cubicTo(21.6, 11.6, 21.6, 8.2, 19.6, 6.2)
      ..cubicTo(17.6, 4.2, 14.2, 4.2, 12.2, 6.2)
      ..lineTo(6.2, 12.2)
      ..cubicTo(4.8, 13.6, 4.8, 15.8, 6.2, 17.2);
    canvas.drawPath(clip, p);
    canvas.restore();
  }

  void _paintCrosshair(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint(1.85);
    canvas.drawCircle(const Offset(12.0, 12.0), 6.2, p);
    canvas.drawLine(const Offset(12.0, 2.8), const Offset(12.0, 6.2), p);
    canvas.drawLine(const Offset(12.0, 17.8), const Offset(12.0, 21.2), p);
    canvas.drawLine(const Offset(2.8, 12.0), const Offset(6.2, 12.0), p);
    canvas.drawLine(const Offset(17.8, 12.0), const Offset(21.2, 12.0), p);
    canvas.drawCircle(
      const Offset(12.0, 12.0),
      2.0,
      Paint()
        ..color = color
        ..style = PaintingStyle.fill,
    );
    canvas.restore();
  }

  void _paintCheckCircle(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint(1.9);
    canvas.drawCircle(const Offset(12.0, 12.0), 8.8, p);
    final check = Path()
      ..moveTo(8.4, 12.2)
      ..lineTo(10.8, 14.6)
      ..lineTo(15.8, 9.4);
    canvas.drawPath(check, p);
    canvas.restore();
  }

  void _paintWifiOff(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint(1.85);
    canvas.drawArc(
      const Rect.fromLTWH(2.6, 5.2, 18.8, 15.0),
      -2.45,
      1.76,
      false,
      p,
    );
    canvas.drawArc(
      const Rect.fromLTWH(6.2, 9.2, 11.6, 10.4),
      -2.35,
      1.56,
      false,
      p,
    );
    canvas.drawCircle(
      const Offset(12.0, 18.2),
      1.5,
      Paint()
        ..color = color
        ..style = PaintingStyle.fill,
    );
    canvas.drawLine(const Offset(3.4, 3.6), const Offset(20.6, 20.6), p);
    canvas.restore();
  }

  void _paintRefresh(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint(1.9);
    canvas.drawArc(
      const Rect.fromLTWH(4.0, 4.0, 16.0, 16.0),
      -0.4,
      4.9,
      false,
      p,
    );
    final arrow = Path()
      ..moveTo(15.6, 4.2)
      ..lineTo(20.2, 4.6)
      ..lineTo(19.4, 9.2);
    canvas.drawPath(arrow, p);
    canvas.restore();
  }

  void _paintSend(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint(1.85);
    final plane = Path()
      ..moveTo(21.0, 3.5)
      ..lineTo(10.2, 14.3)
      ..moveTo(21.0, 3.5)
      ..lineTo(14.4, 21.0)
      ..lineTo(10.2, 14.3)
      ..lineTo(3.2, 10.1)
      ..close();
    canvas.drawPath(plane, p);
    canvas.restore();
  }

  void _paintWarningTriangle(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint(1.85);
    final tri = Path()
      ..moveTo(12.0, 3.8)
      ..lineTo(21.0, 19.6)
      ..quadraticBezierTo(21.3, 20.4, 20.3, 20.4)
      ..lineTo(3.7, 20.4)
      ..quadraticBezierTo(2.7, 20.4, 3.0, 19.6)
      ..close();
    canvas.drawPath(tri, p);
    canvas.drawLine(const Offset(12.0, 9.6), const Offset(12.0, 14.2), p);
    canvas.drawCircle(
      const Offset(12.0, 17.1),
      1.05,
      Paint()
        ..color = color
        ..style = PaintingStyle.fill,
    );
    canvas.restore();
  }

  void _paintCloudSystem(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint(1.85);
    final cloud = Path()
      ..moveTo(7.0, 18.2)
      ..lineTo(17.4, 18.2)
      ..cubicTo(19.9, 18.2, 21.6, 16.4, 21.6, 14.1)
      ..cubicTo(21.6, 11.9, 20.0, 10.2, 17.8, 10.0)
      ..cubicTo(17.1, 6.8, 14.3, 4.8, 11.2, 5.2)
      ..cubicTo(8.3, 5.6, 6.2, 7.8, 6.0, 10.6)
      ..cubicTo(3.9, 11.0, 2.4, 12.7, 2.4, 14.7)
      ..cubicTo(2.4, 16.7, 4.3, 18.2, 7.0, 18.2)
      ..close();
    canvas.drawPath(cloud, p);
    canvas.restore();
  }

  void _paintCloudOff(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint(1.85);
    final leftArc = Path()
      ..moveTo(8.4, 18.2)
      ..lineTo(6.8, 18.2)
      ..cubicTo(4.3, 18.2, 2.4, 16.7, 2.4, 14.6)
      ..cubicTo(2.4, 12.6, 3.9, 10.9, 6.0, 10.5)
      ..cubicTo(6.1, 9.5, 6.5, 8.6, 7.1, 7.9);
    canvas.drawPath(leftArc, p);
    final rightArc = Path()
      ..moveTo(10.8, 5.4)
      ..cubicTo(14.1, 4.9, 17.1, 6.8, 17.8, 10.0)
      ..cubicTo(20.0, 10.2, 21.6, 11.9, 21.6, 14.1)
      ..cubicTo(21.6, 15.6, 20.8, 16.9, 19.5, 17.6);
    canvas.drawPath(rightArc, p);
    canvas.drawLine(const Offset(3.4, 3.6), const Offset(20.6, 20.4), p);
    canvas.restore();
  }


  void _paintChevronUp(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint();
    final path = Path()
      ..moveTo(6, 15)
      ..lineTo(12, 9)
      ..lineTo(18, 15);
    canvas.drawPath(path, p);
    canvas.restore();
  }


  void _paintCopy(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint();
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        const Rect.fromLTWH(8.5, 8.5, 12, 12),
        const Radius.circular(2.2),
      ),
      p,
    );
    final back = Path()
      ..moveTo(5.5, 15.5)
      ..lineTo(4.8, 15.5)
      ..quadraticBezierTo(3.5, 15.5, 3.5, 14.2)
      ..lineTo(3.5, 4.8)
      ..quadraticBezierTo(3.5, 3.5, 4.8, 3.5)
      ..lineTo(14.2, 3.5)
      ..quadraticBezierTo(15.5, 3.5, 15.5, 4.8)
      ..lineTo(15.5, 5.5);
    canvas.drawPath(back, p);
    canvas.restore();
  }


  void _paintArchive(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint();
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        const Rect.fromLTWH(2.5, 3.5, 19, 4.5),
        const Radius.circular(1.3),
      ),
      p,
    );
    final body = Path()
      ..moveTo(4, 8)
      ..lineTo(4, 18.5)
      ..quadraticBezierTo(4, 20, 5.5, 20)
      ..lineTo(18.5, 20)
      ..quadraticBezierTo(20, 20, 20, 18.5)
      ..lineTo(20, 8);
    canvas.drawPath(body, p);
    canvas.drawLine(const Offset(10, 12), const Offset(14, 12), p);
    canvas.restore();
  }


  void _paintKeyRound(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint();
    canvas.drawCircle(const Offset(8, 15.5), 4.2, p);
    final stem = Path()
      ..moveTo(11.1, 12.6)
      ..lineTo(20, 4)
      ..moveTo(17.5, 6.5)
      ..lineTo(19.8, 8.8)
      ..moveTo(15.2, 8.8)
      ..lineTo(17.2, 10.8);
    canvas.drawPath(stem, p);
    canvas.restore();
  }


  void _paintFingerprint(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint(1.65);
    canvas.drawArc(const Rect.fromLTWH(4, 4, 16, 16), -2.5, 3.3, false, p);
    canvas.drawArc(const Rect.fromLTWH(7, 7, 10, 11), -2.6, 4.1, false, p);
    canvas.drawArc(const Rect.fromLTWH(9.8, 9.8, 4.4, 7.2), -2.2, 3.9, false, p);
    canvas.drawLine(const Offset(12, 12.5), const Offset(12, 18.5), p);
    canvas.restore();
  }


  void _paintFileText(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint();
    final page = Path()
      ..moveTo(6, 3)
      ..lineTo(14.5, 3)
      ..lineTo(19, 7.5)
      ..lineTo(19, 19.5)
      ..quadraticBezierTo(19, 21, 17.5, 21)
      ..lineTo(6, 21)
      ..quadraticBezierTo(4.5, 21, 4.5, 19.5)
      ..lineTo(4.5, 4.5)
      ..quadraticBezierTo(4.5, 3, 6, 3)
      ..close();
    canvas.drawPath(page, p);
    canvas.drawLine(const Offset(8.5, 11.5), const Offset(15.5, 11.5), p);
    canvas.drawLine(const Offset(8.5, 15.5), const Offset(13.5, 15.5), p);
    canvas.restore();
  }


  void _paintHeadphones(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint();
    canvas.drawArc(const Rect.fromLTWH(3.5, 4, 17, 15), 3.14159, 3.14159, false, p);
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(3.5, 13, 3.5, 6.5), const Radius.circular(1.4)),
      p,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(17, 13, 3.5, 6.5), const Radius.circular(1.4)),
      p,
    );
    canvas.restore();
  }


  void _paintMessageSquare(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint();
    final bubble = Path()
      ..moveTo(4.5, 4.5)
      ..lineTo(19.5, 4.5)
      ..quadraticBezierTo(21, 4.5, 21, 6)
      ..lineTo(21, 15.5)
      ..quadraticBezierTo(21, 17, 19.5, 17)
      ..lineTo(8, 17)
      ..lineTo(3.5, 20.8)
      ..lineTo(3.5, 6)
      ..quadraticBezierTo(3.5, 4.5, 4.5, 4.5)
      ..close();
    canvas.drawPath(bubble, p);
    canvas.drawLine(const Offset(8, 9.5), const Offset(16, 9.5), p);
    canvas.drawLine(const Offset(8, 12.8), const Offset(13, 12.8), p);
    canvas.restore();
  }


  void _paintShare(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint();
    canvas.drawCircle(const Offset(18, 5.5), 2.5, p);
    canvas.drawCircle(const Offset(6, 12), 2.5, p);
    canvas.drawCircle(const Offset(18, 18.5), 2.5, p);
    canvas.drawLine(const Offset(8.3, 10.8), const Offset(15.7, 6.7), p);
    canvas.drawLine(const Offset(8.3, 13.2), const Offset(15.7, 17.3), p);
    canvas.restore();
  }


  void _paintPhoneCall(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint();
    final phone = Path()
      ..moveTo(5.5, 4)
      ..lineTo(9, 4)
      ..lineTo(10.5, 8)
      ..lineTo(8.3, 9.7)
      ..quadraticBezierTo(10.1, 13.5, 14.3, 15.7)
      ..lineTo(16, 13.5)
      ..lineTo(20, 15)
      ..lineTo(20, 18.5)
      ..quadraticBezierTo(20, 20.5, 17.5, 20.2)
      ..quadraticBezierTo(7.5, 19.2, 4, 6.5)
      ..quadraticBezierTo(3.8, 4, 5.5, 4);
    canvas.drawPath(phone, p);
    canvas.drawArc(const Rect.fromLTWH(13.5, 3.5, 7, 7), -1.57, 1.57, false, p);
    canvas.restore();
  }


  void _paintPalette(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint();
    final shape = Path()
      ..moveTo(12, 3)
      ..arcToPoint(const Offset(21, 12), radius: const Radius.circular(9))
      ..quadraticBezierTo(21, 14.5, 18.2, 14.5)
      ..lineTo(16.2, 14.5)
      ..quadraticBezierTo(14.5, 14.5, 14.5, 16.2)
      ..quadraticBezierTo(14.5, 21, 11.8, 21)
      ..arcToPoint(const Offset(12, 3), radius: const Radius.circular(9));
    canvas.drawPath(shape, p);
    final fill = Paint()
      ..color = color
      ..style = PaintingStyle.fill;
    canvas.drawCircle(const Offset(8, 10), 1.1, fill);
    canvas.drawCircle(const Offset(11.5, 7.5), 1.1, fill);
    canvas.drawCircle(const Offset(15.5, 9), 1.1, fill);
    canvas.restore();
  }


  void _paintLogOut(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 24.0, size.height / 24.0);
    final p = _strokePaint();
    final door = Path()
      ..moveTo(9, 20.5)
      ..lineTo(5.5, 20.5)
      ..quadraticBezierTo(4, 20.5, 4, 19)
      ..lineTo(4, 5)
      ..quadraticBezierTo(4, 3.5, 5.5, 3.5)
      ..lineTo(9, 3.5);
    canvas.drawPath(door, p);
    canvas.drawLine(const Offset(9, 12), const Offset(20, 12), p);
    final arrow = Path()
      ..moveTo(15.5, 7.5)
      ..lineTo(20, 12)
      ..lineTo(15.5, 16.5);
    canvas.drawPath(arrow, p);
    canvas.restore();
  }


  @override
  bool shouldRepaint(covariant AppVectorIconPainter oldDelegate) {
    return oldDelegate.name != name ||
        oldDelegate.color != color ||
        oldDelegate.accentColor != accentColor;
  }
}
