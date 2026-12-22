import 'dart:async';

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
import 'package:shipper_app/features/auth/presentation/widgets/terms_conditions_modal.dart';
import 'package:shipper_app/shared/widgets/language_switcher_pill.dart';

/// Shipper Account tab matching the approved Hamoola 01-Account layout.
class AccountTabView extends StatefulWidget {
  const AccountTabView({
    super.key,
    required this.localeController,
    required this.sessionController,
    this.onSelectTab,
  });

  final LocaleController localeController;
  final ShipperSessionController sessionController;
  final ValueChanged<int>? onSelectTab;

  @override
  State<AccountTabView> createState() => _AccountTabViewState();
}

class _AccountTabViewState extends State<AccountTabView> {
  static final Uri _tollFreeUri = Uri(scheme: 'tel', path: '8000000');
  static final Uri _whatsappUri = Uri.parse('https://wa.me/967770000000');

  bool _privacyExpanded = true;
  bool _supportExpanded = true;
  bool _customizationExpanded = false;
  bool _biometricLoginEnabled = true;
  bool _biometricPaymentEnabled = false;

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

  Future<void> _copyCustomerCode(String code) async {
    final trimmed = code.trim();
    if (trimmed.isEmpty) return;
    await Clipboard.setData(ClipboardData(text: trimmed));
    if (!mounted) return;
    _showSnackBar(context.l10n.screenAccountCustomerCodeCopied);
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

  Future<void> _showPrivacyPolicySheet() {
    return showModalBottomSheet<void>(
      context: context,
      backgroundColor: ShipperColors.surface,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (sheetContext) {
        final l10n = sheetContext.l10n;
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
                        color: ShipperColors.borderDefault,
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
                              color: ShipperColors.textPrimary,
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

    return ListenableBuilder(
      listenable: widget.sessionController,
      builder: (context, _) {
        final displayName =
            widget.sessionController.displayFirstAndLastName.trim();
        final shipperName = displayName.isNotEmpty
            ? displayName
            : l10n.screenHomeDefaultShipperName;
        final customerCode = (widget.sessionController.customerCode ?? '').trim();
        final phone = widget.sessionController.formattedRegisteredPhone.trim();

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
                    customerCodeLabel: l10n.screenAccountCustomerCodeLabel,
                    customerCode: customerCode,
                    onCopyCustomerCode: customerCode.isEmpty
                        ? null
                        : () => _copyCustomerCode(customerCode),
                    roleLabel: l10n.screenAccountRoleShipper,
                    phoneLabel: l10n.screenAccountPhoneLabel,
                    phoneNumber: phone,
                    onCopyPhone: phone.isEmpty ? null : () => _copyPhone(phone),
                  ),
                  const SizedBox(height: 18),
                  _SectionTitle(text: l10n.screenAccountSectionInfo),
                  const SizedBox(height: 8),
                  _GroupedCard(
                    children: [
                      _AccountMenuRow(
                        icon: AppIconName.idCard,
                        title: l10n.screenAccountShipperProfile,
                        onTap: () => context.push('/verify-identity'),
                      ),
                      const _RowDivider(),
                      _AccountMenuRow(
                        icon: AppIconName.mapPin,
                        title: l10n.screenAccountAddressLocation,
                        onTap: () => _showSnackBar(l10n.screenAccountFeatureSoon),
                      ),
                    ],
                  ),
                  const SizedBox(height: 18),
                  _SectionTitle(text: l10n.screenAccountSectionOps),
                  const SizedBox(height: 8),
                  _GroupedCard(
                    children: [
                      _AccountMenuRow(
                        icon: AppIconName.archive,
                        title: l10n.screenAccountMyLoads,
                        onTap: () {
                          if (widget.onSelectTab != null) {
                            widget.onSelectTab!(1);
                          } else {
                            _showSnackBar(l10n.screenAccountFeatureSoon);
                          }
                        },
                      ),
                      const _RowDivider(),
                      _AccountMenuRow(
                        icon: AppIconName.walletNav,
                        title: l10n.screenAccountMyWallet,
                        onTap: () {
                          if (widget.onSelectTab != null) {
                            widget.onSelectTab!(2);
                          } else {
                            _showSnackBar(l10n.screenAccountFeatureSoon);
                          }
                        },
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  _AccordionCard(
                    icon: AppIconName.shieldCheck,
                    iconColor: ShipperColors.primary,
                    iconBgColor: ShipperColors.softBlueBadgeBg,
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
                        icon: AppIconName.shieldAlert,
                        title: l10n.screenAccountDeleteMenu,
                        onTap: () => context.push('/account-deletion'),
                      ),
                      const _RowDivider(),
                      _AccountSwitchRow(
                        icon: AppIconName.fingerprint,
                        title: l10n.screenAccountBiometricLogin,
                        value: _biometricLoginEnabled,
                        onChanged: (value) => setState(() {
                          _biometricLoginEnabled = value;
                        }),
                      ),
                      const _RowDivider(),
                      _AccountSwitchRow(
                        icon: AppIconName.fingerprint,
                        title: l10n.screenAccountBiometricPayment,
                        value: _biometricPaymentEnabled,
                        onChanged: (value) => setState(() {
                          _biometricPaymentEnabled = value;
                        }),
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
                    ],
                  ),
                  const SizedBox(height: 14),
                  _AccordionCard(
                    icon: AppIconName.headphones,
                    iconColor: ShipperColors.primary,
                    iconBgColor: ShipperColors.softBlueBadgeBg,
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
                        onTap: () => _showSnackBar(l10n.screenAccountFeatureSoon),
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
                        onTap: () => _showSnackBar(l10n.screenAccountFeatureSoon),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  _AccordionCard(
                    icon: AppIconName.palette,
                    iconColor: ShipperColors.accentOrange,
                    iconBgColor: ShipperColors.amberCardBg,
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
                                style: const TextStyle(
                                  fontFamily: ShipperTheme.fontFamily,
                                  fontSize: 14,
                                  fontWeight: FontWeight.w600,
                                  color: ShipperColors.textPrimary,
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
                        onTap: () => _showSnackBar(l10n.screenAccountFeatureSoon),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  _SignOutCard(
                    label: l10n.screenAccountSignOutBtn,
                    onTap: () {
                      unawaited(widget.sessionController.signOut());
                      context.go('/login');
                    },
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
                    icon: const AppIcon(
                      AppIconName.arrowBack,
                      size: AppIconSize.md,
                      color: ShipperColors.textPrimary,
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
              style: const TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 18,
                fontWeight: FontWeight.w700,
                color: ShipperColors.textPrimary,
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
    required this.customerCodeLabel,
    required this.customerCode,
    required this.roleLabel,
    required this.phoneLabel,
    required this.phoneNumber,
    this.onCopyCustomerCode,
    this.onCopyPhone,
  });

  final String shipperName;
  final String customerCodeLabel;
  final String customerCode;
  final String roleLabel;
  final String phoneLabel;
  final String phoneNumber;
  final VoidCallback? onCopyCustomerCode;
  final VoidCallback? onCopyPhone;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsetsDirectional.fromSTEB(18, 22, 18, 18),
      decoration: BoxDecoration(
        color: ShipperColors.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: ShipperColors.borderSubtle, width: 1.2),
      ),
      child: Column(
        children: [
          Container(
            width: 72,
            height: 72,
            decoration: BoxDecoration(
              color: ShipperColors.softBlueBadgeBg,
              shape: BoxShape.circle,
              border: Border.all(
                color: ShipperColors.blueCardBorder,
                width: 1.5,
              ),
            ),
            alignment: AlignmentDirectional.center,
            child: const AppIcon(
              AppIconName.accountNav,
              customSize: 32,
              color: ShipperColors.primary,
            ),
          ),
          if (customerCode.isNotEmpty) ...[
            const SizedBox(height: 10),
            Semantics(
              button: true,
              label: customerCodeLabel,
              child: InkWell(
                onTap: onCopyCustomerCode,
                borderRadius: BorderRadius.circular(ShipperRadii.pill),
                child: Container(
                  padding: const EdgeInsetsDirectional.symmetric(
                    horizontal: 12,
                    vertical: 5,
                  ),
                  decoration: BoxDecoration(
                    color: ShipperColors.softBlueBadgeBg,
                    borderRadius: BorderRadius.circular(ShipperRadii.pill),
                    border: Border.all(
                      color: ShipperColors.blueCardBorder,
                      width: 1,
                    ),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Directionality(
                        textDirection: TextDirection.ltr,
                        child: Text(
                          customerCode,
                          style: const TextStyle(
                            fontFamily: ShipperTheme.fontFamily,
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            color: ShipperColors.primary,
                            fontFeatures: [FontFeature.tabularFigures()],
                          ),
                        ),
                      ),
                      const SizedBox(width: 6),
                      const AppIcon(
                        AppIconName.copy,
                        size: AppIconSize.xs,
                        color: ShipperColors.primary,
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
          const SizedBox(height: 10),
          Text(
            shipperName,
            textAlign: TextAlign.center,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 18,
              fontWeight: FontWeight.w700,
              color: ShipperColors.textPrimary,
            ),
          ),
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsetsDirectional.symmetric(
              horizontal: 12,
              vertical: 4,
            ),
            decoration: BoxDecoration(
              color: ShipperColors.successPillBg,
              borderRadius: BorderRadius.circular(ShipperRadii.pill),
              border: Border.all(
                color: ShipperColors.successPillBorder,
                width: 1,
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 16,
                  height: 16,
                  decoration: const BoxDecoration(
                    color: ShipperColors.whatsappGreen,
                    shape: BoxShape.circle,
                  ),
                  alignment: AlignmentDirectional.center,
                  child: const AppIcon(
                    AppIconName.check,
                    customSize: 10,
                    color: ShipperColors.surface,
                  ),
                ),
                const SizedBox(width: 6),
                Text(
                  roleLabel,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 12.5,
                    fontWeight: FontWeight.w700,
                    color: ShipperColors.success,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          const Divider(color: ShipperColors.borderSubtle, height: 1, thickness: 1),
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
                        style: const TextStyle(
                          fontFamily: ShipperTheme.fontFamily,
                          fontSize: 12,
                          fontWeight: FontWeight.w500,
                          color: ShipperColors.textSecondary,
                        ),
                      ),
                      if (phoneNumber.isNotEmpty) ...[
                        const SizedBox(width: 6),
                        const AppIcon(
                          AppIconName.copy,
                          size: AppIconSize.xs,
                          color: ShipperColors.textSecondary,
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 4),
                  Directionality(
                    textDirection: TextDirection.ltr,
                    child: Text(
                      phoneNumber.isEmpty ? '—' : phoneNumber,
                      style: const TextStyle(
                        fontFamily: ShipperTheme.fontFamily,
                        fontSize: 14.5,
                        fontWeight: FontWeight.w700,
                        color: ShipperColors.textPrimary,
                        fontFeatures: [FontFeature.tabularFigures()],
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
    return Padding(
      padding: const EdgeInsetsDirectional.symmetric(horizontal: 2),
      child: Text(
        text,
        style: const TextStyle(
          fontFamily: ShipperTheme.fontFamily,
          fontSize: 15,
          fontWeight: FontWeight.w700,
          color: ShipperColors.textPrimary,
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
    return Material(
      color: ShipperColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: const BorderSide(color: ShipperColors.borderSubtle, width: 1.2),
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
    return Material(
      color: ShipperColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: const BorderSide(color: ShipperColors.borderSubtle, width: 1.2),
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
                      style: const TextStyle(
                        fontFamily: ShipperTheme.fontFamily,
                        fontSize: 14.5,
                        fontWeight: FontWeight.w700,
                        color: ShipperColors.textPrimary,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  AppIcon(
                    expanded ? AppIconName.chevronUp : AppIconName.chevronDown,
                    size: AppIconSize.sm,
                    color: ShipperColors.textSecondary,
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
  });

  final AppIconName icon;
  final String title;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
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
              color: ShipperColors.primary,
              backgroundColor: ShipperColors.softBlueBadgeBg,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                title,
                style: const TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                  color: ShipperColors.textPrimary,
                ),
              ),
            ),
            const SizedBox(width: 8),
            const AppIcon(
              AppIconName.chevronEnd,
              size: AppIconSize.sm,
              color: ShipperColors.textSecondary,
              matchTextDirection: true,
            ),
          ],
        ),
      ),
    );
  }
}

class _AccountSwitchRow extends StatelessWidget {
  const _AccountSwitchRow({
    required this.icon,
    required this.title,
    required this.value,
    required this.onChanged,
  });

  final AppIconName icon;
  final String title;
  final bool value;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: 14,
        vertical: 8,
      ),
      child: Row(
        children: [
          _RowIconBadge(
            icon: icon,
            color: ShipperColors.primary,
            backgroundColor: ShipperColors.softBlueBadgeBg,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              title,
              style: const TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 14,
                fontWeight: FontWeight.w600,
                color: ShipperColors.textPrimary,
              ),
            ),
          ),
          const SizedBox(width: 8),
          Switch.adaptive(
            value: value,
            onChanged: onChanged,
            activeTrackColor: ShipperColors.primary,
            activeThumbColor: ShipperColors.surface,
            inactiveThumbColor: ShipperColors.textSecondary,
            inactiveTrackColor: ShipperColors.readOnlyPillBg,
          ),
        ],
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
    return const Divider(
      height: 1,
      thickness: 1,
      indent: 14,
      endIndent: 14,
      color: ShipperColors.borderSubtle,
    );
  }
}

class _SignOutCard extends StatelessWidget {
  const _SignOutCard({
    required this.label,
    required this.onTap,
  });

  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: ShipperColors.dangerSurfaceBg,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: const BorderSide(
          color: ShipperColors.dangerSurfaceBorder,
          width: 1.2,
        ),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsetsDirectional.symmetric(
            horizontal: 14,
            vertical: 14,
          ),
          child: Row(
            children: [
              const _RowIconBadge(
                icon: AppIconName.logOut,
                color: ShipperColors.error,
                backgroundColor: ShipperColors.dangerSurfaceBorder,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  label,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 14.5,
                    fontWeight: FontWeight.w700,
                    color: ShipperColors.error,
                  ),
                ),
              ),
              const AppIcon(
                AppIconName.chevronEnd,
                size: AppIconSize.sm,
                color: ShipperColors.error,
                matchTextDirection: true,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
