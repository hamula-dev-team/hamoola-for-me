import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/shipments/data/local_shipments_repository.dart';
import 'package:shipper_app/features/shipments/domain/shipment_models.dart';
import 'package:shipper_app/features/shipments/domain/shipments_repository.dart';
import 'package:shipper_app/features/shipments/presentation/widgets/draft_sheets.dart';
import 'package:shipper_app/features/shipments/presentation/widgets/shipment_l10n_mapper.dart';
import 'package:shipper_app/l10n/generated/app_localizations.dart';

/// Read-only structured overview of a local or official shipment draft.
class DraftDetailsScreen extends StatefulWidget {
  const DraftDetailsScreen({
    super.key,
    required this.draftId,
    this.repository,
  });

  final String draftId;
  final ShipmentsRepository? repository;

  @override
  State<DraftDetailsScreen> createState() => _DraftDetailsScreenState();
}

class _DraftDetailsScreenState extends State<DraftDetailsScreen> {
  late final ShipmentsRepository _repository;
  ShipmentDraft? _draft;
  bool _isLoading = true;
  bool _isSavingPending = false;

  @override
  void initState() {
    super.initState();
    _repository = widget.repository ?? LocalShipmentsRepository();
    _loadDraft();
  }

  Future<void> _loadDraft() async {
    setState(() => _isLoading = true);
    final loaded = await _repository.findDraftById(widget.draftId);
    if (!mounted) return;
    setState(() {
      _draft = loaded;
      _isLoading = false;
    });
  }

  Future<void> _openEditDraft() async {
    final draft = _draft;
    if (draft == null) return;
    await context.push('/shipments/edit?draftId=${draft.id}');
    if (mounted) {
      await _loadDraft();
    }
  }

  Future<void> _savePendingEdits() async {
    final draft = _draft;
    if (draft == null || _isSavingPending) return;
    setState(() => _isSavingPending = true);
    try {
      final updated = await _repository.saveOfficialDraft(draft);
      if (!mounted) return;
      setState(() => _draft = updated);
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            backgroundColor: ShipperColors.success,
            content: Text(context.l10n.screenCreateShipmentDraftSavedToast),
          ),
        );
    } on DraftVersionConflictException catch (conflict) {
      if (!mounted) return;
      final action = await showDraftVersionConflictSheet(context);
      if (!mounted || action == null) return;
      if (action == DraftConflictResolutionAction.refreshFromServer &&
          conflict.latestServerDraft != null) {
        final synced = await _repository.saveLocalDraft(
          conflict.latestServerDraft!.copyWith(hasUnsentLocalChanges: false),
        );
        if (!mounted) return;
        setState(() => _draft = synced.copyWith(hasUnsentLocalChanges: false));
      } else if (action == DraftConflictResolutionAction.keepLocalEdits) {
        final forced = await _repository.saveOfficialDraft(
          draft,
          forceSave: true,
        );
        if (!mounted) return;
        setState(() => _draft = forced);
      }
    } finally {
      if (mounted) {
        setState(() => _isSavingPending = false);
      }
    }
  }

  Future<void> _handleDeleteTap() async {
    final draft = _draft;
    if (draft == null) return;
    final deleted = await showDeleteDraftConfirmationSheet(
      context,
      onConfirmDelete: () async {
        try {
          await _repository.deleteDraft(draft.id);
          return true;
        } catch (_) {
          return false;
        }
      },
    );
    if (deleted && mounted) {
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            backgroundColor: ShipperColors.textPrimary,
            content: Text(context.l10n.screenDraftsDeleteSuccessToast),
          ),
        );
      context.pop(true);
    }
  }

  void _handlePublishTap() {
    final draft = _draft;
    if (draft == null) return;
    final l10n = context.l10n;

    if (draft.isCategoryDisabled) {
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            backgroundColor: ShipperColors.amberDark,
            content: Text(l10n.screenDraftDetailsDisabledCategoryBanner),
          ),
        );
      return;
    }

    final isReady = draft.isCargoReady &&
        draft.isLocationsReady &&
        draft.isOperationsReady &&
        draft.isAttachmentsReady;

    if (!isReady) {
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            backgroundColor: ShipperColors.error,
            content: Text(l10n.screenDraftDetailsPublishIncompleteError),
          ),
        );
      return;
    }

    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          backgroundColor: ShipperColors.success,
          content: Text(l10n.screenDraftDetailsPublishReadyToast),
        ),
      );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final isArabic = Localizations.localeOf(context).languageCode == 'ar';
    final draft = _draft;

    final cleanNumber = draft?.referenceNumber?.replaceAll('#', '').trim();
    final appBarTitle = (cleanNumber != null && cleanNumber.isNotEmpty)
        ? l10n.screenDraftDetailsNumberTitle(cleanNumber)
        : l10n.screenDraftDetailsTitle;

    return Scaffold(
      backgroundColor: ShipperColors.background,
      appBar: AppBar(
        backgroundColor: ShipperColors.surface,
        elevation: 0,
        leading: IconButton(
          onPressed: () => context.pop(),
          icon: const AppIcon(
            AppIconName.arrowBack,
            size: AppIconSize.lg,
            color: ShipperColors.textPrimary,
            matchTextDirection: true,
          ),
        ),
        title: Text(
          appBarTitle,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: const TextStyle(
            fontFamily: ShipperTheme.fontFamily,
            fontSize: 17,
            fontWeight: FontWeight.w700,
            color: ShipperColors.textPrimary,
          ),
        ),
        actions: [
          if (draft != null)
            Padding(
              padding: const EdgeInsetsDirectional.only(end: 8),
              child: TextButton.icon(
                onPressed: _handleDeleteTap,
                icon: const AppIcon(
                  AppIconName.trash,
                  size: AppIconSize.sm,
                  color: ShipperColors.error,
                ),
                label: Text(
                  l10n.screenDraftActionDelete,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                    color: ShipperColors.error,
                  ),
                ),
              ),
            ),
        ],
      ),
      body: SafeArea(
        child: _isLoading
            ? const Center(child: CircularProgressIndicator())
            : draft == null
                ? Center(
                    child: Padding(
                      padding: const EdgeInsetsDirectional.all(24),
                      child: Text(
                        l10n.screenDraftDetailsNotFoundTitle,
                        style: Theme.of(context).textTheme.titleMedium,
                      ),
                    ),
                  )
                : LayoutBuilder(
                    builder: (context, constraints) {
                      final horizontalPadding =
                          constraints.maxWidth < 360 ? 14.0 : 20.0;

                      return SingleChildScrollView(
                        padding: EdgeInsetsDirectional.fromSTEB(
                          horizontalPadding,
                          16,
                          horizontalPadding,
                          24,
                        ),
                        child: Center(
                          child: ConstrainedBox(
                            constraints: const BoxConstraints(
                              maxWidth: ShipperSizes.maxContentWidth,
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                _SyncStatusCard(
                                  draft: draft,
                                  isSavingPending: _isSavingPending,
                                  onQuickSave: _savePendingEdits,
                                  onQuickEdit: _openEditDraft,
                                ),
                                if (draft.isCategoryDisabled) ...[
                                  const SizedBox(height: 12),
                                  _AmberWarningCard(
                                    message: l10n
                                        .screenDraftDetailsDisabledCategoryBanner,
                                  ),
                                ],
                                const SizedBox(height: 14),
                                _CargoSummaryCard(draft: draft),
                                const SizedBox(height: 12),
                                _RouteSummaryCard(
                                  draft: draft,
                                  isArabic: isArabic,
                                ),
                                const SizedBox(height: 12),
                                _OperationsSummaryCard(draft: draft),
                                const SizedBox(height: 12),
                                _AttachmentsSummaryCard(draft: draft),
                              ],
                            ),
                          ),
                        ),
                      );
                    },
                  ),
      ),
      bottomNavigationBar: _isLoading || draft == null
          ? null
          : DecoratedBox(
              decoration: const BoxDecoration(
                color: ShipperColors.surface,
                border: Border(
                  top: BorderSide(
                    color: ShipperColors.borderSubtle,
                    width: 1,
                  ),
                ),
              ),
              child: SafeArea(
                top: false,
                child: Padding(
                  padding: const EdgeInsetsDirectional.fromSTEB(16, 12, 16, 12),
                  child: Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: _openEditDraft,
                          icon: const AppIcon(
                            AppIconName.edit,
                            size: AppIconSize.sm,
                            color: ShipperColors.primary,
                          ),
                          label: Text(
                            l10n.screenDraftActionEdit,
                            style: const TextStyle(
                              fontFamily: ShipperTheme.fontFamily,
                              fontSize: 14,
                              fontWeight: FontWeight.w700,
                              color: ShipperColors.primary,
                            ),
                          ),
                          style: OutlinedButton.styleFrom(
                            minimumSize: const Size(0, 48),
                            side: const BorderSide(
                              color: ShipperColors.primary,
                              width: 1.2,
                            ),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: ElevatedButton.icon(
                          onPressed: _handlePublishTap,
                          icon: const AppIcon(
                            AppIconName.send,
                            size: AppIconSize.sm,
                            color: Colors.white,
                            matchTextDirection: true,
                          ),
                          label: Text(
                            l10n.screenDraftActionPublish,
                            style: const TextStyle(
                              fontFamily: ShipperTheme.fontFamily,
                              fontSize: 14,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: ShipperColors.primary,
                            foregroundColor: Colors.white,
                            minimumSize: const Size(0, 48),
                            elevation: 0,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
    );
  }
}

class _SyncStatusCard extends StatelessWidget {
  const _SyncStatusCard({
    required this.draft,
    required this.isSavingPending,
    required this.onQuickSave,
    required this.onQuickEdit,
  });

  final ShipmentDraft draft;
  final bool isSavingPending;
  final VoidCallback onQuickSave;
  final VoidCallback onQuickEdit;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final formattedTime = _formatSaveTimestamp(context, draft.updatedAtEpochMs);
    final isLocalOnly = !draft.isOfficial;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsetsDirectional.all(16),
          decoration: BoxDecoration(
            color:
                isLocalOnly ? ShipperColors.amberCardBg : ShipperColors.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: isLocalOnly
                  ? const Color(0xFFFDE68A)
                  : ShipperColors.borderSubtle,
              width: 1,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isLocalOnly
                    ? l10n.screenDraftDetailsLocalStatus(draft.revisionNumber)
                    : l10n.screenDraftDetailsOfficialStatus(
                        draft.revisionNumber,
                      ),
                style: TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 14.5,
                  fontWeight: FontWeight.w700,
                  color: isLocalOnly
                      ? ShipperColors.amberDark
                      : ShipperColors.primary,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                isLocalOnly
                    ? l10n.screenDraftDetailsLocalSubtitle(formattedTime)
                    : l10n.screenDraftDetailsOfficialSubtitle(formattedTime),
                style: const TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 12.5,
                  color: ShipperColors.textSecondary,
                ),
              ),
            ],
          ),
        ),
        if (draft.isOfficial && draft.hasUnsentLocalChanges) ...[
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsetsDirectional.all(14),
            decoration: BoxDecoration(
              color: ShipperColors.amberCardBg,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(
                color: const Color(0xFFFDE68A),
                width: 1,
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  l10n.screenDraftDetailsPendingBanner,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: ShipperColors.amberDark,
                  ),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    ElevatedButton(
                      onPressed: isSavingPending ? null : onQuickSave,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: ShipperColors.primary,
                        foregroundColor: Colors.white,
                        minimumSize: const Size(0, 38),
                        padding: const EdgeInsetsDirectional.symmetric(
                          horizontal: 16,
                        ),
                        elevation: 0,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      child: Text(
                        l10n.screenDraftActionSave,
                        style: const TextStyle(
                          fontFamily: ShipperTheme.fontFamily,
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    OutlinedButton(
                      onPressed: onQuickEdit,
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size(0, 38),
                        padding: const EdgeInsetsDirectional.symmetric(
                          horizontal: 16,
                        ),
                        side: const BorderSide(
                          color: ShipperColors.primary,
                          width: 1.2,
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      child: Text(
                        l10n.screenDraftActionEdit,
                        style: const TextStyle(
                          fontFamily: ShipperTheme.fontFamily,
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                          color: ShipperColors.primary,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ],
    );
  }
}

class _AmberWarningCard extends StatelessWidget {
  const _AmberWarningCard({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsetsDirectional.all(14),
      decoration: BoxDecoration(
        color: ShipperColors.amberCardBg,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: const Color(0xFFFDE68A),
          width: 1,
        ),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const AppIcon(
            AppIconName.warningTriangle,
            size: AppIconSize.md,
            color: ShipperColors.amberDark,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              message,
              style: const TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: ShipperColors.amberDark,
                height: 1.4,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _DetailsSectionCard extends StatelessWidget {
  const _DetailsSectionCard({
    required this.icon,
    required this.title,
    required this.child,
  });

  final AppIconName icon;
  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsetsDirectional.all(16),
      decoration: BoxDecoration(
        color: ShipperColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: ShipperColors.borderSubtle,
          width: 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              AppIcon(
                icon,
                size: AppIconSize.md,
                color: ShipperColors.primary,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  title,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                    color: ShipperColors.textPrimary,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          const Divider(height: 1, color: ShipperColors.borderSubtle),
          const SizedBox(height: 12),
          child,
        ],
      ),
    );
  }
}

class _CargoSummaryCard extends StatelessWidget {
  const _CargoSummaryCard({required this.draft});

  final ShipmentDraft draft;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final hasAnyCargo = draft.category != null ||
        draft.cargoDescription.trim().isNotEmpty ||
        draft.items.isNotEmpty ||
        draft.weightInput.trim().isNotEmpty;

    final weightUnitShort = draft.weightUnit == WeightUnit.ton
        ? l10n.screenCreateShipmentWeightUnitTon.split(' ').first
        : l10n.screenCreateShipmentWeightUnitKg.split(' ').first;
    final weightDisplay = draft.weightInput.trim().isNotEmpty
        ? '${draft.weightInput.trim()} $weightUnitShort'
        : null;

    final primaryHeading = draft.cargoDescription.trim().isNotEmpty
        ? (weightDisplay != null
            ? '${draft.cargoDescription.trim()} · $weightDisplay'
            : draft.cargoDescription.trim())
        : (draft.category != null
            ? (weightDisplay != null
                ? '${ShipmentL10nMapper.cargoCategoryLabel(l10n, draft.category!)} · $weightDisplay'
                : ShipmentL10nMapper.cargoCategoryLabel(l10n, draft.category!))
            : l10n.screenDraftDetailsCargoEmpty);

    final itemsText = draft.items
        .map(
          (item) =>
              '${item.quantity} ${ShipmentL10nMapper.cargoItemUnitLabel(l10n, item.unit)} ${item.name}',
        )
        .join(' · ');

    final totalWeightKgText = _formatTotalWeightDetail(l10n, draft);

    return _DetailsSectionCard(
      icon: AppIconName.emptyBox,
      title: l10n.screenDraftDetailsCargoTitle,
      child: !hasAnyCargo
          ? Text(
              l10n.screenDraftDetailsCargoEmpty,
              style: const TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 13,
                color: ShipperColors.textSecondary,
              ),
            )
          : Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  primaryHeading,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 14.5,
                    fontWeight: FontWeight.w700,
                    color: ShipperColors.textPrimary,
                  ),
                ),
                if (draft.category != null) ...[
                  const SizedBox(height: 6),
                  Text(
                    l10n.screenDraftDetailsCategoryLine(
                      ShipmentL10nMapper.cargoCategoryLabel(
                        l10n,
                        draft.category!,
                      ),
                    ),
                    style: const TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontSize: 13,
                      color: ShipperColors.textSecondary,
                    ),
                  ),
                ],
                if (itemsText.isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(
                    l10n.screenDraftDetailsItemsSummaryLine(itemsText),
                    style: const TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontSize: 13,
                      color: ShipperColors.textSecondary,
                    ),
                  ),
                ],
                if (totalWeightKgText != null) ...[
                  const SizedBox(height: 4),
                  Text(
                    l10n.screenDraftDetailsTotalWeightLine(totalWeightKgText),
                    style: const TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontSize: 13,
                      color: ShipperColors.textSecondary,
                    ),
                  ),
                ],
                if (draft.declaredCargoValue.trim().isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(
                    l10n.screenDraftDetailsDeclaredValueLine(
                      draft.declaredCargoValue.trim(),
                    ),
                    style: const TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontSize: 13,
                      color: ShipperColors.textSecondary,
                    ),
                  ),
                ],
              ],
            ),
    );
  }

  String? _formatTotalWeightDetail(
    AppLocalizations l10n,
    ShipmentDraft draft,
  ) {
    final parsed = double.tryParse(draft.weightInput.trim());
    if (parsed == null || parsed <= 0) return null;
    if (draft.weightUnit == WeightUnit.ton) {
      final kgValue = (parsed * 1000).round();
      final formattedKg = NumberFormat('#,###').format(kgValue);
      final kgLabel = l10n.screenCreateShipmentWeightUnitKg.split(' ').first;
      return '$formattedKg $kgLabel';
    }
    final kgLabel = l10n.screenCreateShipmentWeightUnitKg.split(' ').first;
    return '${NumberFormat('#,###.##').format(parsed)} $kgLabel';
  }
}

class _RouteSummaryCard extends StatelessWidget {
  const _RouteSummaryCard({
    required this.draft,
    required this.isArabic,
  });

  final ShipmentDraft draft;
  final bool isArabic;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final origin = draft.originStop;
    final dest = draft.destinationStop;
    final distanceKm = draft.approximateDistanceKm();

    return _DetailsSectionCard(
      icon: AppIconName.mapPin,
      title: l10n.screenDraftDetailsRouteTitle,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _StopDetailBlock(
            pinColor: ShipperColors.primary,
            addressLine: l10n.screenDraftDetailsOriginLabel(
              origin == null
                  ? l10n.screenDraftsCityUnspecified
                  : _formatStopAddress(origin, isArabic),
            ),
            contactLine: origin != null && origin.contactName.trim().isNotEmpty
                ? '${origin.contactName} · ${origin.contactPhone}'
                : null,
          ),
          const SizedBox(height: 10),
          _StopDetailBlock(
            pinColor: ShipperColors.error,
            addressLine: l10n.screenDraftDetailsDestLabel(
              dest == null
                  ? l10n.screenDraftsCityUnspecified
                  : _formatStopAddress(dest, isArabic),
            ),
            contactLine: dest != null && dest.contactName.trim().isNotEmpty
                ? '${dest.contactName} · ${dest.contactPhone}'
                : null,
          ),
          if (distanceKm > 0) ...[
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsetsDirectional.symmetric(
                horizontal: 10,
                vertical: 4,
              ),
              decoration: BoxDecoration(
                color: ShipperColors.softBlueBadgeBg,
                borderRadius: BorderRadius.circular(ShipperRadii.pill),
              ),
              child: Text(
                l10n.screenDraftDetailsApproxDistance(distanceKm),
                style: const TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: ShipperColors.primary,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  String _formatStopAddress(LocationStopDraft stop, bool isArabic) {
    final city = stop.cityName(isArabic);
    if (stop.address.trim().isEmpty) return city;
    return '$city، ${stop.address.trim()}';
  }
}

class _StopDetailBlock extends StatelessWidget {
  const _StopDetailBlock({
    required this.pinColor,
    required this.addressLine,
    this.contactLine,
  });

  final Color pinColor;
  final String addressLine;
  final String? contactLine;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsetsDirectional.only(top: 2),
          child: AppIcon(
            AppIconName.mapPin,
            size: AppIconSize.sm,
            color: pinColor,
          ),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                addressLine,
                style: const TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 13.5,
                  fontWeight: FontWeight.w600,
                  color: ShipperColors.textPrimary,
                ),
              ),
              if (contactLine != null) ...[
                const SizedBox(height: 2),
                Text(
                  contactLine!,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 12.5,
                    color: ShipperColors.textSecondary,
                  ),
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }
}

class _OperationsSummaryCard extends StatelessWidget {
  const _OperationsSummaryCard({required this.draft});

  final ShipmentDraft draft;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final truckLabel = draft.truckType != null
        ? ShipmentL10nMapper.truckTypeLabel(l10n, draft.truckType!)
        : l10n.screenDraftsCityUnspecified;
    final bodyLabel = draft.trailerOrBodyType != null
        ? ShipmentL10nMapper.trailerOrBodyLabel(l10n, draft.trailerOrBodyType!)
        : (draft.customVehicleDescription.trim().isNotEmpty
            ? draft.customVehicleDescription.trim()
            : null);

    final vehicleText =
        bodyLabel != null ? '$truckLabel · $bodyLabel' : truckLabel;

    final locale = Localizations.localeOf(context).languageCode;
    final loadingDate = draft.loadingDateTimeIso != null
        ? DateTime.tryParse(draft.loadingDateTimeIso!)
        : null;
    final formattedDate = loadingDate != null
        ? DateFormat('yyyy/MM/dd · HH:mm', locale).format(loadingDate)
        : l10n.screenDraftsCityUnspecified;

    return _DetailsSectionCard(
      icon: AppIconName.truckNav,
      title: l10n.screenDraftDetailsOpsTitle,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            vehicleText,
            style: const TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 14,
              fontWeight: FontWeight.w700,
              color: ShipperColors.textPrimary,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            l10n.screenDraftDetailsLoadingScheduleLine(formattedDate),
            style: const TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 13,
              color: ShipperColors.textSecondary,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            l10n.screenDraftDetailsPricingSummaryLine(
              ShipmentL10nMapper.pricingModeLabel(l10n, draft.pricingMode),
              ShipmentL10nMapper.currencyLabel(l10n, draft.currency),
            ),
            style: const TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 13,
              color: ShipperColors.textSecondary,
            ),
          ),
        ],
      ),
    );
  }
}

class _AttachmentsSummaryCard extends StatelessWidget {
  const _AttachmentsSummaryCard({required this.draft});

  final ShipmentDraft draft;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final total = draft.photos.length + draft.documents.length;

    return _DetailsSectionCard(
      icon: AppIconName.paperclip,
      title: l10n.screenDraftDetailsAttachmentsTitle(total),
      child: total == 0
          ? Text(
              l10n.screenDraftDetailsAttachmentsEmpty,
              style: const TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 13,
                color: ShipperColors.textSecondary,
              ),
            )
          : SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  for (final photo in draft.photos) ...[
                    _AttachmentChip(
                      icon: AppIconName.camera,
                      label: photo.label,
                    ),
                    const SizedBox(width: 8),
                  ],
                  for (final doc in draft.documents) ...[
                    _AttachmentChip(
                      icon: AppIconName.paperclip,
                      label: doc.fileName,
                    ),
                    const SizedBox(width: 8),
                  ],
                ],
              ),
            ),
    );
  }
}

class _AttachmentChip extends StatelessWidget {
  const _AttachmentChip({
    required this.icon,
    required this.label,
  });

  final AppIconName icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: 10,
        vertical: 8,
      ),
      decoration: BoxDecoration(
        color: ShipperColors.background,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: ShipperColors.borderSubtle),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          AppIcon(
            icon,
            size: AppIconSize.sm,
            color: ShipperColors.primary,
          ),
          const SizedBox(width: 6),
          Text(
            label,
            style: const TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 12.5,
              fontWeight: FontWeight.w600,
              color: ShipperColors.textPrimary,
            ),
          ),
        ],
      ),
    );
  }
}

String _formatSaveTimestamp(BuildContext context, int updatedAtEpochMs) {
  final l10n = context.l10n;
  if (updatedAtEpochMs <= 0) return l10n.screenDraftsTimeJustNow;
  final locale = Localizations.localeOf(context).languageCode;
  final dt = DateTime.fromMillisecondsSinceEpoch(updatedAtEpochMs);
  return DateFormat('yyyy/MM/dd · hh:mm a', locale).format(dt);
}
