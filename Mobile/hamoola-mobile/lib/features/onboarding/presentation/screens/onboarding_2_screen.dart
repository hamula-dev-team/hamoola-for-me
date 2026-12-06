import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';
import 'package:flutter_application/core/theme/app_typography.dart';

import '../../../../core/constants/app_strings.dart';
import '../../../../core/responsive/breakpoints.dart';
import '../../../../core/theme/app_colors.dart';

/// Onboarding Screen 2: commercial transport through land and sea ports.
/// Navigation callbacks remain owned by the application router.
class Onboarding2Screen extends StatefulWidget {
  final VoidCallback? onNext;
  final VoidCallback? onSkip;

  const Onboarding2Screen({super.key, this.onNext, this.onSkip});

  @override
  State<Onboarding2Screen> createState() => _Onboarding2ScreenState();
}

class _Onboarding2ScreenState extends State<Onboarding2Screen>
    with SingleTickerProviderStateMixin {
  static const _orange = AppColors.primaryGold;

  late final AnimationController _floatController;
  late final Animation<double> _floatAnimation;

  @override
  void initState() {
    super.initState();
    _floatController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2000),
    )..repeat(reverse: true);
    _floatAnimation = Tween<double>(begin: 0.0, end: -3.0).animate(
      CurvedAnimation(parent: _floatController, curve: Curves.easeInOut),
    );
  }

  @override
  void dispose() {
    _floatController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final screenWidth = MediaQuery.sizeOf(context).width;
    final theme = Theme.of(context);
    final skipColor = theme.brightness == Brightness.dark
        ? AppColors.info
        : AppColors.royalBlue;
    final textColor = theme.colorScheme.onSurface;
    final mutedColor = theme.colorScheme.onSurfaceVariant;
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
                horizontal: screenWidth < 360 ? 16.0 : 20.0,
                vertical: 8.0,
              ),
              child: LayoutBuilder(
                builder: (context, constraints) {
                  final horizontalPadding = screenWidth < 360 ? 16.0 : 20.0;
                  final isShortScreen = constraints.maxHeight < 650.0;
                  final heroWidth = math.min(
                    constraints.maxWidth + horizontalPadding * 2,
                    480.0,
                  );
                  final heroHeight = math
                      .min(constraints.maxHeight * 0.40, heroWidth / 1.38)
                      .clamp(205.0, 360.0)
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
                              height: isShortScreen ? 78.0 : 100.0,
                              child: _buildTopBar(skipColor),
                            ),
                            SizedBox(height: isShortScreen ? 4.0 : 8.0),
                            SizedBox(
                              height: heroHeight,
                              child: OverflowBox(
                                minWidth: heroWidth,
                                maxWidth: heroWidth,
                                child: SizedBox(
                                  width: heroWidth,
                                  height: heroHeight,
                                  child: _buildIllustration(),
                                ),
                              ),
                            ),
                            SizedBox(height: isShortScreen ? 8.0 : 14.0),
                            _buildBody(textColor, mutedColor),
                            const Spacer(),
                            _buildFooter(inactiveDotColor),
                            SizedBox(height: isShortScreen ? 4.0 : 8.0),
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

  Widget _buildTopBar(Color skipColor) {
    return Stack(
      children: [
        Align(
          alignment: AlignmentDirectional.topStart,
          child: Material(
            color: Colors.transparent,
            borderRadius: BorderRadius.circular(12.0),
            child: InkWell(
              onTap: widget.onSkip,
              borderRadius: BorderRadius.circular(12.0),
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 12.0,
                  vertical: 5.0,
                ),
                child: Text(
                  AppStrings.skip,
                  style: AppTypography.cairo(
                    fontSize: 16.0,
                    fontWeight: FontWeight.w600,
                    color: skipColor,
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

  Widget _buildBody(Color titleColor, Color descColor) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          AppStrings.onboarding2Title,
          style: AppTypography.cairo(
            fontSize: 23.0,
            fontWeight: FontWeight.w800,
            color: titleColor,
            height: 1.35,
          ),
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: 4.0),
        Container(
          width: 104.0,
          height: 4.0,
          decoration: BoxDecoration(
            color: _orange,
            borderRadius: BorderRadius.circular(8.0),
          ),
        ),
        const SizedBox(height: 8.0),
        ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 380.0),
          child: Text(
            AppStrings.onboarding2Desc,
            style: AppTypography.cairo(
              fontSize: 15.0,
              fontWeight: FontWeight.w400,
              color: descColor,
              height: 1.65,
            ),
            textAlign: TextAlign.center,
          ),
        ),
      ],
    );
  }

  Widget _buildIllustration() {
    return AnimatedBuilder(
      animation: _floatAnimation,
      builder: (context, child) {
        return Transform.translate(
          offset: Offset(0.0, _floatAnimation.value),
          child: child,
        );
      },
      child: Image.asset(
        'assets/images/onboarding2_hero.jpg',
        width: double.infinity,
        height: double.infinity,
        fit: BoxFit.cover,
        alignment: Alignment.center,
        filterQuality: FilterQuality.medium,
        semanticLabel: 'شاحنة حمولة عند منفذ بري وميناء بحري',
      ),
    );
  }

  Widget _buildFooter(Color inactiveDotColor) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Semantics(
          label: 'الصفحة 2 من 3',
          child: Row(
            textDirection: TextDirection.ltr,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              _InactivePageDot(color: inactiveDotColor),
              const SizedBox(width: 9.0),
              Container(
                width: 26.0,
                height: 9.0,
                decoration: BoxDecoration(
                  color: _orange,
                  borderRadius: BorderRadius.circular(999.0),
                ),
              ),
              const SizedBox(width: 9.0),
              _InactivePageDot(color: inactiveDotColor),
            ],
          ),
        ),
        const SizedBox(height: 24.0),
        SizedBox(
          width: double.infinity,
          height: 68.0,
          child: DecoratedBox(
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(26.0),
              gradient: const LinearGradient(
                begin: AlignmentDirectional.centerStart,
                end: AlignmentDirectional.centerEnd,
            colors: [AppColors.primaryGold, AppColors.brandOrangePressed],
              ),
              boxShadow: const [
                BoxShadow(
              color: AppColors.brandOrangeSoftShadow,
                  blurRadius: 22.0,
                  offset: Offset(0.0, 9.0),
                ),
              ],
            ),
            child: Material(
              color: Colors.transparent,
              borderRadius: BorderRadius.circular(26.0),
              child: InkWell(
                onTap: widget.onNext,
                borderRadius: BorderRadius.circular(26.0),
                child: Center(
                  child: Directionality(
                    textDirection: TextDirection.ltr,
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          AppStrings.next,
                          style: AppTypography.cairo(
                            fontSize: 21.0,
                            fontWeight: FontWeight.w700,
                            color: Theme.of(context).colorScheme.onSurface,
                          ),
                        ),
                        const SizedBox(width: 16.0),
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

class _InactivePageDot extends StatelessWidget {
  final Color color;

  const _InactivePageDot({required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 9.0,
      height: 9.0,
      decoration: BoxDecoration(shape: BoxShape.circle, color: color),
    );
  }
}
