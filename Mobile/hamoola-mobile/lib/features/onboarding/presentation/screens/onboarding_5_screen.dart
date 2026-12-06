import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';
import 'package:flutter_application/core/theme/app_typography.dart';

import '../../../../core/constants/app_strings.dart';
import '../../../../core/responsive/breakpoints.dart';
import '../../../../core/theme/app_colors.dart';

/// Final onboarding page for clients, merchants, and drivers.
class Onboarding5Screen extends StatelessWidget {
  final VoidCallback? onStartNow;
  final VoidCallback? onSkip;

  const Onboarding5Screen({super.key, this.onStartNow, this.onSkip});

  static const _orange = AppColors.primaryGold;
  static const _orangeDeep = AppColors.brandOrangePressed;

  @override
  Widget build(BuildContext context) {
    final screenWidth = MediaQuery.sizeOf(context).width;
    final horizontalPadding = screenWidth < 360 ? 16.0 : 20.0;
    final theme = Theme.of(context);
    final textColor = theme.colorScheme.onSurface;
    final mutedColor = theme.colorScheme.onSurfaceVariant;
    final skipColor = theme.brightness == Brightness.dark
        ? AppColors.info
        : AppColors.royalBlue;
    final inactiveDotColor = theme.brightness == Brightness.dark
        ? AppColors.slateMedium
        : AppColors.borderLightInput;

    return Scaffold(
      backgroundColor: theme.scaffoldBackgroundColor,
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(
              maxWidth: AppBreakpoints.compactMax,
            ),
            child: Padding(
              padding: EdgeInsets.symmetric(
                horizontal: horizontalPadding,
                vertical: 8.0,
              ),
              child: LayoutBuilder(
                builder: (context, constraints) {
                  final isShortScreen = constraints.maxHeight < 650.0;
                  final heroWidth = math.min(
                    constraints.maxWidth + horizontalPadding * 2,
                    480.0,
                  );
                  final heroHeight = math
                      .min(constraints.maxHeight * 0.40, heroWidth / 1.58)
                      .clamp(180.0, 360.0)
                      .toDouble();

                  return SingleChildScrollView(
                    clipBehavior: Clip.none,
                    physics: const ClampingScrollPhysics(),
                    child: ConstrainedBox(
                      constraints: BoxConstraints(
                        minHeight: constraints.maxHeight,
                      ),
                      child: IntrinsicHeight(
                        child: Column(
                          children: [
                            SizedBox(
                              height: isShortScreen ? 78.0 : 98.0,
                              child: _buildHeader(skipColor),
                            ),
                            SizedBox(height: isShortScreen ? 2.0 : 6.0),
                            SizedBox(
                              height: heroHeight,
                              child: OverflowBox(
                                minWidth: heroWidth,
                                maxWidth: heroWidth,
                                child: SizedBox(
                                  width: heroWidth,
                                  height: heroHeight,
                                  child: _buildHero(),
                                ),
                              ),
                            ),
                            SizedBox(height: isShortScreen ? 4.0 : 10.0),
                            _buildTitle(textColor),
                            SizedBox(height: isShortScreen ? 5.0 : 9.0),
                            ConstrainedBox(
                              constraints: const BoxConstraints(
                                maxWidth: 390.0,
                              ),
                              child: Text(
                                AppStrings.onboarding5Desc,
                                style: AppTypography.cairo(
                                  fontSize: 15.0,
                                  fontWeight: FontWeight.w500,
                                  color: mutedColor,
                                  height: 1.65,
                                ),
                                textAlign: TextAlign.center,
                              ),
                            ),
                            const Spacer(),
                            _buildFooter(isShortScreen, inactiveDotColor),
                            const SizedBox(height: 4.0),
                          ],
                        ),
                      ),
                    ),
                  );
                },
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildHeader(Color skipColor) {
    return Stack(
      children: [
        Align(
          alignment: Alignment.topLeft,
          child: Material(
            color: Colors.transparent,
            borderRadius: BorderRadius.circular(12.0),
            child: InkWell(
              onTap: onSkip,
              borderRadius: BorderRadius.circular(12.0),
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10.0,
                  vertical: 5.0,
                ),
                child: Directionality(
                  textDirection: TextDirection.ltr,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        AppStrings.skip,
                        style: AppTypography.cairo(
                          fontSize: 16.0,
                          fontWeight: FontWeight.w700,
                          color: skipColor,
                        ),
                      ),
                      const SizedBox(width: 3.0),
                      Icon(
                        Icons.chevron_right_rounded,
                        size: 25.0,
                        color: skipColor,
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
        Align(
          alignment: Alignment.bottomCenter,
          child: Image.asset(
            'assets/images/onboarding1_logo.png',
            width: 208.0,
            height: 52.0,
            fit: BoxFit.contain,
            semanticLabel: AppStrings.appName,
          ),
        ),
      ],
    );
  }

  Widget _buildHero() {
    return Stack(
      fit: StackFit.expand,
      children: [
        ClipPath(
          clipper: const _FleetHeroWaveClipper(),
          child: Image.asset(
            'assets/images/onboarding5_fleet.jpg',
            fit: BoxFit.cover,
            alignment: Alignment.center,
            filterQuality: FilterQuality.medium,
            semanticLabel:
                'مجموعة مركبات نقل ثقيل من حمولة تشمل قاطرة ومقطورة، شاحنة مبردة، قلابًا، ناقلة معدات، وصهريجًا',
          ),
        ),
        const IgnorePointer(
          child: CustomPaint(painter: _FleetHeroWavePainter()),
        ),
      ],
    );
  }

  Widget _buildTitle(Color textColor) {
    return Semantics(
      header: true,
      label: AppStrings.onboarding5Title,
      child: Text.rich(
        TextSpan(
          style: AppTypography.cairo(
            fontSize: 24.0,
            fontWeight: FontWeight.w800,
            color: textColor,
            height: 1.32,
          ),
          children: const [
            TextSpan(text: 'رحلتك مع '),
            TextSpan(
              text: 'حمولة',
              style: TextStyle(color: _orangeDeep),
            ),
            TextSpan(text: ' تبدأ الآن'),
          ],
        ),
        textAlign: TextAlign.center,
        textDirection: TextDirection.rtl,
      ),
    );
  }

  Widget _buildFooter(bool isShortScreen, Color inactiveDotColor) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Semantics(
          label: 'الصفحة 5 من 5',
          child: Row(
            textDirection: TextDirection.ltr,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              for (var index = 0; index < 5; index++) ...[
                Container(
                  width: 9.0,
                  height: 9.0,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: index == 4 ? _orange : inactiveDotColor,
                  ),
                ),
                if (index < 4) const SizedBox(width: 11.0),
              ],
            ],
          ),
        ),
        SizedBox(height: isShortScreen ? 18.0 : 25.0),
        SizedBox(
          width: double.infinity,
          height: isShortScreen ? 60.0 : 68.0,
          child: DecoratedBox(
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(30.0),
              gradient: const LinearGradient(
                begin: AlignmentDirectional.centerStart,
                end: AlignmentDirectional.centerEnd,
                colors: [AppColors.primaryGold, AppColors.brandOrangePressed],
              ),
              boxShadow: const [
                BoxShadow(
                  color: AppColors.brandOrangeSoftShadow,
                  blurRadius: 20.0,
                  offset: Offset(0.0, 8.0),
                ),
              ],
            ),
            child: Material(
              color: Colors.transparent,
              borderRadius: BorderRadius.circular(30.0),
              child: InkWell(
                onTap: onStartNow,
                borderRadius: BorderRadius.circular(30.0),
                child: Center(
                  child: Directionality(
                    textDirection: TextDirection.ltr,
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          AppStrings.startNow,
                          style: AppTypography.cairo(
                            fontSize: 21.0,
                            fontWeight: FontWeight.w800,
                            color: AppColors.navyDark,
                          ),
                        ),
                        const SizedBox(width: 15.0),
                        const Icon(
                          Icons.arrow_forward_rounded,
                          size: 30.0,
                          color: null,
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _FleetHeroWaveClipper extends CustomClipper<Path> {
  const _FleetHeroWaveClipper();

  @override
  Path getClip(Size size) {
    final width = size.width;
    final height = size.height;

    return Path()
      ..moveTo(0.0, 0.0)
      ..lineTo(width, 0.0)
      ..lineTo(width, height * 0.86)
      ..cubicTo(
        width * 0.91,
        height * 0.88,
        width * 0.82,
        height * 0.95,
        width * 0.68,
        height * 0.96,
      )
      ..cubicTo(
        width * 0.46,
        height * 0.99,
        width * 0.22,
        height * 0.89,
        0.0,
        height * 0.83,
      )
      ..close();
  }

  @override
  bool shouldReclip(covariant _FleetHeroWaveClipper oldClipper) => false;
}

class _FleetHeroWavePainter extends CustomPainter {
  const _FleetHeroWavePainter();

  @override
  void paint(Canvas canvas, Size size) {
    final width = size.width;
    final height = size.height;
    final orangeWave = Path()
      ..moveTo(0.0, height * 0.83)
      ..cubicTo(
        width * 0.22,
        height * 0.89,
        width * 0.46,
        height * 0.99,
        width * 0.68,
        height * 0.96,
      )
      ..cubicTo(
        width * 0.82,
        height * 0.95,
        width * 0.91,
        height * 0.88,
        width,
        height * 0.86,
      );
    final blueWave = Path()
      ..moveTo(width * 0.70, height * 0.985)
      ..cubicTo(
        width * 0.82,
        height * 0.97,
        width * 0.92,
        height * 0.915,
        width,
        height * 0.90,
      );

    canvas.drawPath(
      orangeWave,
      Paint()
        ..color = AppColors.primaryGold
        ..style = PaintingStyle.stroke
        ..strokeWidth = 5.0
        ..strokeCap = StrokeCap.round,
    );
    canvas.drawPath(
      blueWave,
      Paint()
        ..color = AppColors.royalBlue
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3.0
        ..strokeCap = StrokeCap.round,
    );
  }

  @override
  bool shouldRepaint(covariant _FleetHeroWavePainter oldDelegate) => false;
}
