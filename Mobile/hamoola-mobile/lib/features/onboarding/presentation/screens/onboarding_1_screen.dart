import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';
import 'package:flutter_application/core/theme/app_typography.dart';

import '../../../../core/constants/app_strings.dart';
import '../../../../core/responsive/breakpoints.dart';
import '../../../../core/theme/app_colors.dart';

/// First onboarding page for the Hamoola mobile application.
///
/// The callbacks remain owned by the router so this visual update does not
/// change onboarding completion or navigation behavior.
class Onboarding1Screen extends StatefulWidget {
  final VoidCallback? onNext;
  final VoidCallback? onSkip;

  const Onboarding1Screen({super.key, this.onNext, this.onSkip});

  @override
  State<Onboarding1Screen> createState() => _Onboarding1ScreenState();
}

class _Onboarding1ScreenState extends State<Onboarding1Screen>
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
        child: LayoutBuilder(
          builder: (context, viewportConstraints) {
            final horizontalPadding = screenWidth < 360 ? 16.0 : 20.0;

            return Center(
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
                    builder: (context, contentConstraints) {
                      final isShortScreen =
                          contentConstraints.maxHeight < 650.0;
                      final headerHeight = isShortScreen ? 78.0 : 100.0;
                      final heroWidth = math.min(
                        contentConstraints.maxWidth + horizontalPadding * 2,
                        480.0,
                      );
                      final heroHeight = math
                          .min(
                            contentConstraints.maxHeight * 0.40,
                            heroWidth / 1.40,
                          )
                          .clamp(205.0, 360.0)
                          .toDouble();

                      return SingleChildScrollView(
                        clipBehavior: Clip.none,
                        physics: const ClampingScrollPhysics(),
                        child: ConstrainedBox(
                          constraints: BoxConstraints(
                            minHeight: contentConstraints.maxHeight,
                          ),
                          child: IntrinsicHeight(
                            child: Column(
                              children: [
                                SizedBox(
                                  height: headerHeight,
                                  child: _buildHeader(skipColor),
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
                                      child: _buildHero(),
                                    ),
                                  ),
                                ),
                                SizedBox(height: isShortScreen ? 8.0 : 14.0),
                                Text(
                                  AppStrings.onboarding1Title,
                                  style: AppTypography.cairo(
                                    fontSize: 23.0,
                                    fontWeight: FontWeight.w800,
                                    color: textColor,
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
                                  constraints: const BoxConstraints(
                                    maxWidth: 370.0,
                                  ),
                                  child: Text(
                                    AppStrings.onboarding1Desc,
                                    style: AppTypography.cairo(
                                      fontSize: 15.5,
                                      fontWeight: FontWeight.w400,
                                      color: mutedColor,
                                      height: 1.65,
                                    ),
                                    textAlign: TextAlign.center,
                                  ),
                                ),
                                const Spacer(),
                                _buildPageIndicator(inactiveDotColor),
                                SizedBox(height: isShortScreen ? 16.0 : 24.0),
                                _buildNextButton(
                                  height: isShortScreen ? 60.0 : 68.0,
                                ),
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
            );
          },
        ),
      ),
    );
  }

  Widget _buildHeader(Color skipColor) {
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

  Widget _buildHero() {
    return AnimatedBuilder(
      animation: _floatAnimation,
      builder: (context, child) {
        return Transform.translate(
          offset: Offset(0.0, _floatAnimation.value),
          child: child,
        );
      },
      child: Image.asset(
        'assets/images/onboarding1_hero.jpg',
        width: double.infinity,
        height: double.infinity,
        fit: BoxFit.cover,
        alignment: Alignment.center,
        filterQuality: FilterQuality.medium,
        semanticLabel: 'شاحنة نقل ثقيل على طريق سريع وسط مدينة حديثة',
      ),
    );
  }

  Widget _buildPageIndicator(Color inactiveDotColor) {
    return Semantics(
      label: 'الصفحة 1 من 3',
      child: Row(
        textDirection: TextDirection.ltr,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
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
          const SizedBox(width: 9.0),
          _InactivePageDot(color: inactiveDotColor),
        ],
      ),
    );
  }

  Widget _buildNextButton({required double height}) {
    return SizedBox(
      width: double.infinity,
      height: height,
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
