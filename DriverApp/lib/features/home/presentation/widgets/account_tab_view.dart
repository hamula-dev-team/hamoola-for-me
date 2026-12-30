import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import 'package:driver_app/core/icons/app_icon.dart';
import 'package:driver_app/core/icons/app_icon_name.dart';
import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/l10n/locale_controller.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/features/auth/presentation/widgets/terms_conditions_modal.dart';
import 'package:driver_app/features/verification/domain/driver_verification_models.dart';
import 'package:driver_app/shared/widgets/language_switcher_pill.dart';
import 'package:driver_app/shared/widgets/system_message_dialog.dart';

/// Driver Account tab matching the approved Hamoola Driver Account OpenPencil layout.
class AccountTabView extends StatefulWidget {
  const AccountTabView({
    super.key,
    required this.localeController,
    required this.sessionController,
    this.onSelectTab,
  });

  final LocaleController localeController;
  final DriverSessionController sessionController;
  final ValueChanged<int>? onSelectTab;

  @override
  State<AccountTabView> createState() => _AccountTabViewState();
}

class _AccountTabViewState extends State<AccountTabView> {
  static final Uri _tollFreeUri = Uri(scheme: 'tel', path: '8000000');
  static final Uri _whatsappUri = Uri.parse('https://wa.me/967770000000');

  bool _driverProfileExpanded = false;
  bool _privacyExpanded = true;
  bool _supportExpanded = true;
  bool _customizationExpanded = false;

  Future<void> _showInfoModal(String message) {
    if (!mounted) return Future<void>.value();
    return showDriverSuccessDialog(
      context,
      message: message,
      buttonLabel: context.l10n.dialogAcknowledgeBtn,
    );
  }

  Future<void> _copyPhone(String phone) async {
    final trimmed = phone.trim();
    if (trimmed.isEmpty) return;
    await Clipboard.setData(ClipboardData(text: trimmed));
    if (!mounted) return;
    await _showInfoModal(context.l10n.screenAccountPhoneCopied);
  }

  Future<void> _launchExternalUri(Uri uri) async {
    final fallbackMsg = context.l10n.screenLoginSupportLaunchFailed;
    try {
      final launched = await launchUrl(
        uri,
        mode: LaunchMode.externalApplication,
      );
      if (!launched && mounted) {
        await showDriverSystemErrorDialog(context, message: fallbackMsg);
      }
    } catch (_) {
      if (mounted) {
        await showDriverSystemErrorDialog(context, message: fallbackMsg);
      }
    }
  }

  Future<void> _showPrivacyPolicySheet() {
    final semantic = Theme.of(context).extension<HamoulaDriverSemanticTheme>() ??
        HamoulaDriverSemanticTheme.light;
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
            Theme.of(sheetContext).extension<HamoulaDriverSemanticTheme>() ??
                HamoulaDriverSemanticTheme.light;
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
                        borderRadius: BorderRadius.circular(DriverRadii.pill),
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
    final semantic = Theme.of(context).extension<HamoulaDriverSemanticTheme>() ??
        HamoulaDriverSemanticTheme.light;

    return ListenableBuilder(
      listenable: widget.sessionController,
      builder: (context, _) {
        final rawName =
            widget.sessionController.displayFirstAndLastName.trim();
        final driverName = rawName.isNotEmpty
            ? rawName
            : l10n.screenHomeDefaultDriverRoleName;
        final phone = widget.sessionController.formattedRegisteredPhone.trim();
        final hasSubmittedVerification =
            widget.sessionController.accountStatus !=
                DriverAccountStatus.unverified;
        final isFleetDriver =
            (widget.sessionController.driverType ?? '').toUpperCase() ==
                'FLEET';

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
                    maxWidth: DriverSizes.maxContentWidth,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      _AccountHeaderBar(
                        title: l10n.navTabAccount,
                        onBack: widget.onSelectTab == null
                            ? null
                            : () => widget.onSelectTab!(0),
                      ),
                      const SizedBox(height: 14),
                      _DriverHeroCard(
                        driverName: driverName,
                        phoneLabel: l10n.screenAccountPhoneLabel,
                        phoneNumber: phone,
                        onCopyPhone:
                            phone.isEmpty ? null : () => _copyPhone(phone),
                      ),
                      if (hasSubmittedVerification) ...[
                        const SizedBox(height: 18),
                        _SectionTitle(text: l10n.screenAccountSectionInfo),
                        const SizedBox(height: 8),
                        _AccordionCard(
                          icon: AppIconName.accountNav,
                          iconColor: semantic.primary,
                          iconBgColor: semantic.primarySoft,
                          title: l10n.screenAccountDriverProfile,
                          expanded: _driverProfileExpanded,
                          onToggle: () => setState(() {
                            _driverProfileExpanded = !_driverProfileExpanded;
                          }),
                          children: [
                            Builder(
                              builder: (context) {
                                final sec = widget.sessionController
                                    .sectionStatusFor('PERSONAL_ID');
                                return _AccountMenuRow(
                                  icon: AppIconName.idCard,
                                  title: l10n.screenAccountNationalId,
                                  statusBadge: _buildSectionBadge(context, sec),
                                  updateActionLabel: _canUpdateSection(sec)
                                      ? l10n.screenAccountUpdateDocumentBtn
                                      : null,
                                  onUpdateTap: _canUpdateSection(sec)
                                      ? () =>
                                          context.push('/profile/national-id')
                                      : null,
                                  onTap: () =>
                                      context.push('/profile/national-id'),
                                );
                              },
                            ),
                            const _RowDivider(),
                            Builder(
                              builder: (context) {
                                final sec = widget.sessionController
                                    .sectionStatusFor('DRIVER_LICENSE');
                                return _AccountMenuRow(
                                  icon: AppIconName.truckNav,
                                  title: l10n.screenAccountDrivingLicense,
                                  statusBadge: _buildSectionBadge(context, sec),
                                  updateActionLabel: _canUpdateSection(sec)
                                      ? l10n.screenAccountUpdateDocumentBtn
                                      : null,
                                  onUpdateTap: _canUpdateSection(sec)
                                      ? () => context
                                          .push('/profile/driving-license')
                                      : null,
                                  onTap: () =>
                                      context.push('/profile/driving-license'),
                                );
                              },
                            ),
                            if (!isFleetDriver) ...[
                              const _RowDivider(),
                              Builder(
                                builder: (context) {
                                  final sec = widget.sessionController
                                      .sectionStatusFor('COMMERCIAL_GUARANTEE');
                                  return _AccountMenuRow(
                                    icon: AppIconName.documentUpload,
                                    title: l10n.screenAccountCommercialGuarantee,
                                    statusBadge:
                                        _buildSectionBadge(context, sec),
                                    updateActionLabel: _canUpdateSection(sec)
                                        ? l10n.screenAccountUpdateDocumentBtn
                                        : null,
                                    onUpdateTap: _canUpdateSection(sec)
                                        ? () => context.push(
                                              '/profile/commercial-guarantee',
                                            )
                                        : null,
                                    onTap: () => context.push(
                                      '/profile/commercial-guarantee',
                                    ),
                                  );
                                },
                              ),
                            ],
                          ],
                        ),
                      ],
                      const SizedBox(height: 16),
                      _AccordionCard(
                        icon: AppIconName.shieldCheck,
                        iconColor: semantic.primary,
                        iconBgColor: semantic.primarySoft,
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
                            onTap: () => showTermsConditionsModal(
                              context: context,
                              onAccept: () {},
                            ),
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
                            title: l10n.screenAccountDeleteMenu,
                            onTap: () => context.push('/account-deletion'),
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),
                      _AccordionCard(
                        icon: AppIconName.headphones,
                        iconColor: semantic.primary,
                        iconBgColor: semantic.primarySoft,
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
                            onTap: () =>
                                _showInfoModal(l10n.screenAccountFeatureSoon),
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
                            onTap: () =>
                                _showInfoModal(l10n.screenAccountFeatureSoon),
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),
                      _AccordionCard(
                        icon: AppIconName.palette,
                        iconColor: semantic.primary,
                        iconBgColor: semantic.primarySoft,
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
                                      fontFamily: DriverTheme.fontFamily,
                                      fontSize: 14,
                                      fontWeight: FontWeight.w600,
                                      color: semantic.textPrimary,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 12),
                                LanguageSwitcherPill(
                                  onPressed:
                                      widget.localeController.toggleLocale,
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
                            onTap: () =>
                                _showInfoModal(l10n.screenAccountFeatureSoon),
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
                                  await showDriverSignOutConfirmDialog(context);
                              if (!confirmed || !context.mounted) return;
                              await widget.sessionController.signOut();
                              if (!context.mounted) return;
                              context.go('/login');
                            },
                            style: ElevatedButton.styleFrom(
                              backgroundColor: DriverColors.error,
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
                                fontFamily: DriverTheme.fontFamily,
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
    final semantic = Theme.of(context).extension<HamoulaDriverSemanticTheme>() ??
        HamoulaDriverSemanticTheme.light;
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
                fontFamily: DriverTheme.fontFamily,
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

class _DriverHeroCard extends StatelessWidget {
  const _DriverHeroCard({
    required this.driverName,
    required this.phoneLabel,
    required this.phoneNumber,
    this.onCopyPhone,
  });

  final String driverName;
  final String phoneLabel;
  final String phoneNumber;
  final VoidCallback? onCopyPhone;

  @override
  Widget build(BuildContext context) {
    final semantic = Theme.of(context).extension<HamoulaDriverSemanticTheme>() ??
        HamoulaDriverSemanticTheme.light;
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
              color: semantic.primarySoft,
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
            driverName,
            textAlign: TextAlign.center,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontFamily: DriverTheme.fontFamily,
              fontSize: 18,
              fontWeight: FontWeight.w700,
              color: semantic.textPrimary,
            ),
          ),
          const SizedBox(height: 14),
          Divider(
            color: semantic.borderSubtle,
            height: 1,
            thickness: 1,
          ),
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
                          fontFamily: DriverTheme.fontFamily,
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
                        fontFamily: DriverTheme.fontFamily,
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
    final semantic = Theme.of(context).extension<HamoulaDriverSemanticTheme>() ??
        HamoulaDriverSemanticTheme.light;
    return Padding(
      padding: const EdgeInsetsDirectional.symmetric(horizontal: 2),
      child: Text(
        text,
        style: TextStyle(
          fontFamily: DriverTheme.fontFamily,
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
    final semantic = Theme.of(context).extension<HamoulaDriverSemanticTheme>() ??
        HamoulaDriverSemanticTheme.light;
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
    final semantic = Theme.of(context).extension<HamoulaDriverSemanticTheme>() ??
        HamoulaDriverSemanticTheme.light;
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
                        fontFamily: DriverTheme.fontFamily,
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

bool _canUpdateSection(DriverVerificationSectionStatus? section) {
  if (section == null) return false;
  return section.canUpdateDocument;
}

Widget? _buildSectionBadge(
  BuildContext context,
  DriverVerificationSectionStatus? section,
) {
  if (section == null) return null;
  final status = section.status.trim().toUpperCase();
  if (status == 'NOT_SUBMITTED' || status == 'SUBMITTED') return null;

  final l10n = context.l10n;
  final semantic = Theme.of(context).extension<HamoulaDriverSemanticTheme>() ??
      HamoulaDriverSemanticTheme.light;

  final (String? label, Color color, Color bg) = switch (true) {
    _ when section.isExpired => (
        l10n.screenAccountBadgeExpired,
        semantic.danger,
        semantic.dangerBg,
      ),
    _ when section.isExpiringSoon => (
        l10n.screenAccountBadgeExpiringSoon,
        semantic.warning,
        semantic.warningBg,
      ),
    _ when section.isApproved => (
        l10n.screenAccountBadgeApproved,
        semantic.success,
        semantic.successBg,
      ),
    _ when section.isRejected => (
        l10n.screenAccountStatusRejected,
        semantic.danger,
        semantic.dangerBg,
      ),
    _ => (null, DriverColors.textSecondary, DriverColors.surface),
  };

  if (label == null) return null;
  return Container(
    padding: const EdgeInsetsDirectional.symmetric(horizontal: 8, vertical: 3),
    decoration: BoxDecoration(
      color: bg,
      borderRadius: BorderRadius.circular(DriverRadii.pill),
    ),
    child: Text(
      label,
      style: TextStyle(
        fontFamily: DriverTheme.fontFamily,
        fontSize: 11,
        fontWeight: FontWeight.w700,
        color: color,
      ),
    ),
  );
}

class _AccountMenuRow extends StatelessWidget {
  const _AccountMenuRow({
    required this.icon,
    required this.title,
    required this.onTap,
    this.statusBadge,
    this.updateActionLabel,
    this.onUpdateTap,
  });

  final AppIconName icon;
  final String title;
  final VoidCallback onTap;
  final Widget? statusBadge;
  final String? updateActionLabel;
  final VoidCallback? onUpdateTap;

  @override
  Widget build(BuildContext context) {
    final semantic = Theme.of(context).extension<HamoulaDriverSemanticTheme>() ??
        HamoulaDriverSemanticTheme.light;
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
              backgroundColor: semantic.primarySoft,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                title,
                style: TextStyle(
                  fontFamily: DriverTheme.fontFamily,
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                  color: semantic.textPrimary,
                ),
              ),
            ),
            if (updateActionLabel != null && onUpdateTap != null) ...[
              const SizedBox(width: 8),
              TextButton(
                style: TextButton.styleFrom(
                  minimumSize: const Size(0, 30),
                  padding: const EdgeInsetsDirectional.symmetric(
                    horizontal: 10,
                    vertical: 4,
                  ),
                  backgroundColor: semantic.primarySoft,
                  foregroundColor: semantic.primary,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(DriverRadii.pill),
                  ),
                ),
                onPressed: onUpdateTap,
                child: Text(
                  updateActionLabel!,
                  style: const TextStyle(
                    fontFamily: DriverTheme.fontFamily,
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
            if (statusBadge != null) ...[
              const SizedBox(width: 8),
              statusBadge!,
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
    final semantic = Theme.of(context).extension<HamoulaDriverSemanticTheme>() ??
        HamoulaDriverSemanticTheme.light;
    return Divider(
      height: 1,
      thickness: 1,
      indent: 14,
      endIndent: 14,
      color: semantic.borderSubtle,
    );
  }
}
