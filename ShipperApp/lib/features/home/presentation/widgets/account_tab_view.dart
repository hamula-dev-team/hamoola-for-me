import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/l10n/locale_controller.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/core/utils/command.dart';
import 'package:shipper_app/features/auth/data/auth_repository.dart';
import 'package:shipper_app/features/auth/presentation/widgets/terms_conditions_modal.dart';
import 'package:shipper_app/shared/widgets/language_switcher_pill.dart';
import 'package:shipper_app/shared/widgets/system_message_dialog.dart';

/// Shipper Account tab matching the approved Hamoola 01-Account layout.
class AccountTabView extends StatefulWidget {
  const AccountTabView({
    super.key,
    required this.localeController,
    required this.sessionController,
    this.authRepository,
    this.onSelectTab,
  });

  final LocaleController localeController;
  final ShipperSessionController sessionController;
  final AuthRepository? authRepository;
  final ValueChanged<int>? onSelectTab;

  @override
  State<AccountTabView> createState() => _AccountTabViewState();
}

class _AccountTabViewState extends State<AccountTabView> {
  static final Uri _tollFreeUri = Uri(scheme: 'tel', path: '8000000');
  static final Uri _whatsappUri = Uri.parse('https://wa.me/967770000000');

  bool _shipperProfileExpanded = false;
  bool _privacyExpanded = true;
  bool _supportExpanded = true;
  bool _customizationExpanded = false;

  void _showSnackBar(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message)));
  }

  Future<void> _copyPhone(String phone) async {
    final trimmed = phone.trim();
    if (trimmed.isEmpty) return;
    await Clipboard.setData(ClipboardData(text: trimmed));
    if (!mounted) return;
    _showSnackBar(context.l10n.screenAccountPhoneCopied);
  }

  Future<void> _launchExternalUri(Uri uri) async {
    final fallbackMsg = context.l10n.screenRegisterSupportLaunchFailed;
    try {
      final launched = await launchUrl(
        uri,
        mode: LaunchMode.externalApplication,
      );
      if (!launched) {
        _showSnackBar(fallbackMsg);
      }
    } catch (_) {
      _showSnackBar(fallbackMsg);
    }
  }

  Future<void> _openTermsModal() async {
    final repo = widget.authRepository;
    ActiveTermsVersion? terms;
    if (repo != null) {
      final res = await repo.fetchActiveTerms(
        targetRole: 'SHIPPER',
        languageCode: widget.localeController.locale.languageCode,
      );
      if (!mounted) return;
      switch (res) {
        case Ok<ActiveTermsVersion>(:final value):
          terms = value;
        case final Failure<ActiveTermsVersion> failure:
          if (failure.isNetworkError) {
            await showShipperOfflineDialog(context);
          } else {
            await showShipperSystemErrorDialog(
              context,
              message: resolveAuthFailureMessage(context.l10n, failure),
            );
          }
          return;
      }
    }
    if (!mounted) return;
    final lang = widget.localeController.locale.languageCode;
    await showTermsConditionsModal(
      context: context,
      onAccept: () {},
      titleOverride: terms?.localizedTitle(lang),
      bodyOverride: terms?.localizedContent(lang),
      versionCode: terms?.versionCode,
    );
  }

  Future<void> _showPrivacyPolicySheet() {
    final semantic =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    return showModalBottomSheet<void>(
      context: context,
      backgroundColor: semantic.surface,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (sheetContext) {
        final l10n = sheetContext.l10n;
        final sheetSemantic =
            Theme.of(sheetContext).extension<HamoulaSemanticTheme>() ??
            HamoulaSemanticTheme.light;
        return SafeArea(
          child: ConstrainedBox(
            constraints: BoxConstraints(
              maxHeight: MediaQuery.sizeOf(sheetContext).height * 0.68,
            ),
            child: Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(20, 12, 20, 20),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Center(
                    child: Container(
                      width: 40,
                      height: 4,
                      decoration: BoxDecoration(
                        color: sheetSemantic.borderDefault,
                        borderRadius: BorderRadius.circular(ShipperRadii.pill),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    l10n.screenAccountPrivacyPolicy,
                    style: Theme.of(sheetContext).textTheme.titleMedium,
                  ),
                  const SizedBox(height: 12),
                  Flexible(
                    child: SingleChildScrollView(
                      child: Text(
                        l10n.screenAccountPrivacyPolicyBody,
                        style: Theme.of(sheetContext).textTheme.bodyMedium?.copyWith(
                              color: sheetSemantic.textPrimary,
                              height: 1.6,
                            ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 18),
                  ElevatedButton(
                    onPressed: () => Navigator.of(sheetContext).pop(),
                    child: Text(l10n.screenRegisterTermsModalCloseBtn),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final semantic =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;

    return ListenableBuilder(
      listenable: widget.sessionController,
      builder: (context, _) {
        final displayName =
            widget.sessionController.displayFirstAndLastName.trim();
        final shipperName = displayName.isNotEmpty
            ? displayName
            : l10n.screenHomeDefaultShipperName;
        final phone = widget.sessionController.formattedRegisteredPhone.trim();
        final hasSubmittedVerification =
            widget.sessionController.accountStatus !=
                ShipperAccountStatus.unverified;

        return LayoutBuilder(
      builder: (context, constraints) {
        final horizontalPadding = constraints.maxWidth < 360 ? 16.0 : 20.0;
        return SingleChildScrollView(
          padding: EdgeInsetsDirectional.fromSTEB(
            horizontalPadding,
            14,
            horizontalPadding,
            28,
          ),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(
                maxWidth: ShipperSizes.maxContentWidth,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  _AccountHeaderBar(
                    title: l10n.screenHomeShellNavAccount,
                    onBack: widget.onSelectTab == null
                        ? null
                        : () => widget.onSelectTab!(0),
                  ),
                  const SizedBox(height: 14),
                  _AccountHeroCard(
                    shipperName: shipperName,
                    phoneLabel: l10n.screenAccountPhoneLabel,
                    phoneNumber: phone,
                    onCopyPhone: phone.isEmpty ? null : () => _copyPhone(phone),
                  ),
                  const SizedBox(height: 18),
                  if (hasSubmittedVerification) ...[
                    _SectionTitle(text: l10n.screenAccountSectionInfo),
                    const SizedBox(height: 8),
                    _AccordionCard(
                      icon: AppIconName.idCard,
                      iconColor: semantic.primary,
                      iconBgColor: semantic.infoBg,
                      title: l10n.screenAccountShipperProfile,
                      expanded: _shipperProfileExpanded,
                      onToggle: () => setState(() {
                        _shipperProfileExpanded = !_shipperProfileExpanded;
                      }),
                      children: [
                        () {
                          final pidSec = widget.sessionController
                              .sectionStatusFor('PERSONAL_ID');
                          final isVerified = widget.sessionController.isActive;
                          final badge = () {
                            if (pidSec != null) {
                              if (pidSec.isRejected) {
                                return (
                                  label: l10n.screenProfileDocsStatusRejected,
                                  fg: semantic.danger,
                                  bg: semantic.dangerBg,
                                );
                              }
                              if (pidSec.isApproved) {
                                if (pidSec.isExpired) {
                                  return (
                                    label: l10n.screenProfileDocsStatusExpired,
                                    fg: semantic.danger,
                                    bg: semantic.dangerBg,
                                  );
                                }
                                if (pidSec.isExpiringSoon) {
                                  return (
                                    label:
                                        l10n.screenProfileDocsStatusExpiringSoon,
                                    fg: semantic.warning,
                                    bg: semantic.warningBg,
                                  );
                                }
                                return (
                                  label: l10n.screenProfileDocsStatusVerified,
                                  fg: semantic.success,
                                  bg: semantic.successBg,
                                );
                              }
                              return null;
                            }
                            if (isVerified) {
                              return (
                                label: l10n.screenProfileDocsStatusVerified,
                                fg: semantic.success,
                                bg: semantic.successBg,
                              );
                            }
                            if (widget.sessionController.accountStatus ==
                                ShipperAccountStatus.rejected) {
                              return (
                                label: l10n.screenProfileDocsStatusRejected,
                                fg: semantic.danger,
                                bg: semantic.dangerBg,
                              );
                            }
                            return null;
                          }();
                          return _AccountMenuRow(
                            icon: AppIconName.idCard,
                            title: l10n.screenAccountNationalId,
                            badgeLabel: badge?.label,
                            badgeColor: badge?.fg,
                            badgeBgColor: badge?.bg,
                            onTap: () => context.push('/verify-identity'),
                          );
                        }(),
                        if (widget.sessionController.isActive) ...[
                          const _RowDivider(),
                          () {
                            final cmpSec = widget.sessionController
                                .sectionStatusFor('COMPANY_DOCS');
                            final isUpgradeAction =
                                !widget.sessionController.isBusinessShipper &&
                                (cmpSec == null ||
                                    cmpSec.status == 'NOT_SUBMITTED');
                            final badge = () {
                              if (cmpSec == null) return null;
                              if (cmpSec.isRejected) {
                                return (
                                  label: l10n.screenProfileDocsStatusRejected,
                                  fg: semantic.danger,
                                  bg: semantic.dangerBg,
                                );
                              }
                              if (cmpSec.isApproved) {
                                if (cmpSec.isExpired) {
                                  return (
                                    label: l10n.screenProfileDocsStatusExpired,
                                    fg: semantic.danger,
                                    bg: semantic.dangerBg,
                                  );
                                }
                                if (cmpSec.isExpiringSoon) {
                                  return (
                                    label:
                                        l10n.screenProfileDocsStatusExpiringSoon,
                                    fg: semantic.warning,
                                    bg: semantic.warningBg,
                                  );
                                }
                                return (
                                  label: l10n.screenProfileDocsStatusVerified,
                                  fg: semantic.success,
                                  bg: semantic.successBg,
                                );
                              }
                              return null;
                            }();
                            return _AccountMenuRow(
                              icon: AppIconName.shieldCheck,
                              title: isUpgradeAction
                                  ? l10n.screenAccountUpgradeBusinessTitle
                                  : l10n.screenAccountBusinessDocs,
                              badgeLabel: badge?.label,
                              badgeColor: badge?.fg,
                              badgeBgColor: badge?.bg,
                              onTap: () => context.push('/upgrade-business'),
                            );
                          }(),
                        ],
                      ],
                    ),
                    const SizedBox(height: 16),
                  ],
                  _AccordionCard(
                    icon: AppIconName.shieldCheck,
                    iconColor: semantic.primary,
                    iconBgColor: semantic.infoBg,
                    title: l10n.screenAccountPrivacyTitle,
                    expanded: _privacyExpanded,
                    onToggle: () => setState(() {
                      _privacyExpanded = !_privacyExpanded;
                    }),
                    children: [
                      _AccountMenuRow(
                        icon: AppIconName.keyRound,
                        title: l10n.screenAccountChangePassword,
                        onTap: () => context.push('/change-password'),
                      ),
                      const _RowDivider(),
                      _AccountMenuRow(
                        icon: AppIconName.shieldCheck,
                        title: l10n.screenAccountSessionsMenu,
                        onTap: () => context.push('/sessions'),
                      ),
                      const _RowDivider(),
                      _AccountMenuRow(
                        icon: AppIconName.fileText,
                        title: l10n.screenAccountTerms,
                        onTap: _openTermsModal,
                      ),
                      const _RowDivider(),
                      _AccountMenuRow(
                        icon: AppIconName.lockShield,
                        title: l10n.screenAccountPrivacyPolicy,
                        onTap: _showPrivacyPolicySheet,
                      ),
                      const _RowDivider(),
                      _AccountMenuRow(
                        icon: AppIconName.shieldAlert,
                        title: l10n.screenAccountDeletionTitle,
                        onTap: () => context.push('/account-deletion'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  _AccordionCard(
                    icon: AppIconName.headphones,
                    iconColor: semantic.primary,
                    iconBgColor: semantic.infoBg,
                    title: l10n.screenAccountSupportTitle,
                    expanded: _supportExpanded,
                    onToggle: () => setState(() {
                      _supportExpanded = !_supportExpanded;
                    }),
                    children: [
                      _AccountMenuRow(
                        icon: AppIconName.messageSquare,
                        title: l10n.screenAccountCustomerService,
                        onTap: () => _launchExternalUri(_whatsappUri),
                      ),
                      const _RowDivider(),
                      _AccountMenuRow(
                        icon: AppIconName.share,
                        title: l10n.screenAccountSocialMedia,
                        onTap: () => showShipperInfoDialog(
                          context,
                          message: l10n.screenAccountFeatureSoon,
                        ),
                      ),
                      const _RowDivider(),
                      _AccountMenuRow(
                        icon: AppIconName.phoneCall,
                        title: l10n.screenAccountTollFree,
                        onTap: () => _launchExternalUri(_tollFreeUri),
                      ),
                      const _RowDivider(),
                      _AccountMenuRow(
                        icon: AppIconName.mapPin,
                        title: l10n.screenAccountServicePoints,
                        onTap: () => showShipperInfoDialog(
                          context,
                          message: l10n.screenAccountFeatureSoon,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  _AccordionCard(
                    icon: AppIconName.palette,
                    iconColor: semantic.copper,
                    iconBgColor: semantic.copperSoft,
                    title: l10n.screenAccountCustomization,
                    expanded: _customizationExpanded,
                    onToggle: () => setState(() {
                      _customizationExpanded = !_customizationExpanded;
                    }),
                    children: [
                      Padding(
                        padding: const EdgeInsetsDirectional.symmetric(
                          horizontal: 14,
                          vertical: 12,
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Flexible(
                              child: Text(
                                l10n.screenAccountLanguageLabel,
                                style: TextStyle(
                                  fontFamily: ShipperTheme.fontFamily,
                                  fontSize: 14,
                                  fontWeight: FontWeight.w600,
                                  color: semantic.textPrimary,
                                ),
                              ),
                            ),
                            const SizedBox(width: 12),
                            LanguageSwitcherPill(
                              onPressed: widget.localeController.toggleLocale,
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  _GroupedCard(
                    children: [
                      _AccountMenuRow(
                        icon: AppIconName.share,
                        title: l10n.screenAccountShareApp,
                        onTap: () => showShipperInfoDialog(
                          context,
                          message: l10n.screenAccountFeatureSoon,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  Center(
                    child: SizedBox(
                      width: double.infinity,
                      height: 48,
                      child: ElevatedButton.icon(
                        onPressed: () async {
                          final confirmed =
                              await showShipperSignOutConfirmDialog(context);
                          if (!confirmed || !context.mounted) return;
                          await widget.sessionController.signOut();
                          if (!context.mounted) return;
                          context.go('/login');
                        },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: ShipperColors.error,
                          foregroundColor: Colors.white,
                          elevation: 0,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(14),
                          ),
                        ),
                        icon: const AppIcon(
                          AppIconName.logOut,
                          size: AppIconSize.md,
                          color: Colors.white,
                        ),
                        label: Text(
                          l10n.screenAccountSignOutBtn,
                          style: const TextStyle(
                            fontFamily: ShipperTheme.fontFamily,
                            fontSize: 14.5,
                            fontWeight: FontWeight.w700,
                            color: Colors.white,
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
      },
    );
  }
}

class _AccountHeaderBar extends StatelessWidget {
  const _AccountHeaderBar({
    required this.title,
    this.onBack,
  });

  final String title;
  final VoidCallback? onBack;

  @override
  Widget build(BuildContext context) {
    final semantic =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    return SizedBox(
      height: 44,
      child: Row(
        children: [
          SizedBox(
            width: 44,
            height: 44,
            child: onBack == null
                ? null
                : IconButton(
                    onPressed: onBack,
                    tooltip: title,
                    padding: EdgeInsets.zero,
                    icon: AppIcon(
                      AppIconName.arrowBack,
                      size: AppIconSize.md,
                      color: semantic.textPrimary,
                      matchTextDirection: true,
                    ),
                  ),
          ),
          Expanded(
            child: Text(
              title,
              textAlign: TextAlign.center,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 18,
                fontWeight: FontWeight.w700,
                color: semantic.textPrimary,
              ),
            ),
          ),
          const SizedBox(width: 44, height: 44),
        ],
      ),
    );
  }
}

class _AccountHeroCard extends StatelessWidget {
  const _AccountHeroCard({
    required this.shipperName,
    required this.phoneLabel,
    required this.phoneNumber,
    this.onCopyPhone,
  });

  final String shipperName;
  final String phoneLabel;
  final String phoneNumber;
  final VoidCallback? onCopyPhone;

  @override
  Widget build(BuildContext context) {
    final semantic =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    return Container(
      padding: const EdgeInsetsDirectional.fromSTEB(18, 22, 18, 18),
      decoration: BoxDecoration(
        color: semantic.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: semantic.borderSubtle, width: 1.2),
      ),
      child: Column(
        children: [
          Container(
            width: 72,
            height: 72,
            decoration: BoxDecoration(
              color: semantic.infoBg,
              shape: BoxShape.circle,
              border: Border.all(
                color: semantic.primary.withValues(alpha: 0.25),
                width: 1.5,
              ),
            ),
            alignment: AlignmentDirectional.center,
            child: AppIcon(
              AppIconName.accountNav,
              customSize: 32,
              color: semantic.primary,
            ),
          ),
          const SizedBox(height: 10),
          Text(
            shipperName,
            textAlign: TextAlign.center,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 18,
              fontWeight: FontWeight.w700,
              color: semantic.textPrimary,
            ),
          ),
          const SizedBox(height: 14),
          Divider(color: semantic.borderSubtle, height: 1, thickness: 1),
          const SizedBox(height: 12),
          InkWell(
            onTap: onCopyPhone,
            borderRadius: BorderRadius.circular(8),
            child: Padding(
              padding: const EdgeInsetsDirectional.symmetric(
                horizontal: 8,
                vertical: 4,
              ),
              child: Column(
                children: [
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        phoneLabel,
                        style: TextStyle(
                          fontFamily: ShipperTheme.fontFamily,
                          fontSize: 12,
                          fontWeight: FontWeight.w500,
                          color: semantic.textSecondary,
                        ),
                      ),
                      if (phoneNumber.isNotEmpty) ...[
                        const SizedBox(width: 6),
                        AppIcon(
                          AppIconName.copy,
                          size: AppIconSize.xs,
                          color: semantic.textSecondary,
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 4),
                  Directionality(
                    textDirection: TextDirection.ltr,
                    child: Text(
                      phoneNumber.isEmpty ? '—' : phoneNumber,
                      style: TextStyle(
                        fontFamily: ShipperTheme.fontFamily,
                        fontSize: 14.5,
                        fontWeight: FontWeight.w700,
                        color: semantic.textPrimary,
                        fontFeatures: const [FontFeature.tabularFigures()],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    final semantic =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    return Padding(
      padding: const EdgeInsetsDirectional.symmetric(horizontal: 2),
      child: Text(
        text,
        style: TextStyle(
          fontFamily: ShipperTheme.fontFamily,
          fontSize: 15,
          fontWeight: FontWeight.w700,
          color: semantic.textPrimary,
        ),
      ),
    );
  }
}

class _GroupedCard extends StatelessWidget {
  const _GroupedCard({required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final semantic =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    return Material(
      color: semantic.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: semantic.borderSubtle, width: 1.2),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: children,
      ),
    );
  }
}

class _AccordionCard extends StatelessWidget {
  const _AccordionCard({
    required this.icon,
    required this.iconColor,
    required this.iconBgColor,
    required this.title,
    required this.expanded,
    required this.onToggle,
    required this.children,
  });

  final AppIconName icon;
  final Color iconColor;
  final Color iconBgColor;
  final String title;
  final bool expanded;
  final VoidCallback onToggle;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final semantic =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    return Material(
      color: semantic.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: semantic.borderSubtle, width: 1.2),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          InkWell(
            onTap: onToggle,
            child: Padding(
              padding: const EdgeInsetsDirectional.symmetric(
                horizontal: 14,
                vertical: 13,
              ),
              child: Row(
                children: [
                  _RowIconBadge(
                    icon: icon,
                    color: iconColor,
                    backgroundColor: iconBgColor,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      title,
                      style: TextStyle(
                        fontFamily: ShipperTheme.fontFamily,
                        fontSize: 14.5,
                        fontWeight: FontWeight.w700,
                        color: semantic.textPrimary,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  AppIcon(
                    expanded ? AppIconName.chevronUp : AppIconName.chevronDown,
                    size: AppIconSize.sm,
                    color: semantic.textSecondary,
                  ),
                ],
              ),
            ),
          ),
          if (expanded) ...[
            const _RowDivider(),
            ...children,
          ],
        ],
      ),
    );
  }
}

class _AccountMenuRow extends StatelessWidget {
  const _AccountMenuRow({
    required this.icon,
    required this.title,
    required this.onTap,
    this.badgeLabel,
    this.badgeColor,
    this.badgeBgColor,
  });

  final AppIconName icon;
  final String title;
  final VoidCallback onTap;
  final String? badgeLabel;
  final Color? badgeColor;
  final Color? badgeBgColor;

  @override
  Widget build(BuildContext context) {
    final semantic =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsetsDirectional.symmetric(
          horizontal: 14,
          vertical: 12,
        ),
        child: Row(
          children: [
            _RowIconBadge(
              icon: icon,
              color: semantic.primary,
              backgroundColor: semantic.infoBg,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                title,
                style: TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                  color: semantic.textPrimary,
                ),
              ),
            ),
            if (badgeLabel != null && badgeLabel!.isNotEmpty) ...[
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsetsDirectional.symmetric(
                  horizontal: 8,
                  vertical: 3,
                ),
                decoration: BoxDecoration(
                  color: badgeBgColor ?? semantic.infoBg,
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  badgeLabel!,
                  style: TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: badgeColor ?? semantic.primary,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _RowIconBadge extends StatelessWidget {
  const _RowIconBadge({
    required this.icon,
    required this.color,
    required this.backgroundColor,
  });

  final AppIconName icon;
  final Color color;
  final Color backgroundColor;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 34,
      height: 34,
      decoration: BoxDecoration(
        color: backgroundColor,
        borderRadius: BorderRadius.circular(10),
      ),
      alignment: AlignmentDirectional.center,
      child: AppIcon(
        icon,
        size: AppIconSize.sm,
        color: color,
      ),
    );
  }
}

class _RowDivider extends StatelessWidget {
  const _RowDivider();

  @override
  Widget build(BuildContext context) {
    final semantic =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    return Divider(
      height: 1,
      thickness: 1,
      indent: 14,
      endIndent: 14,
      color: semantic.borderSubtle,
    );
  }
}
