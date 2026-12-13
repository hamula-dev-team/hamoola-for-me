import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/shipments/data/local_shipments_repository.dart';
import 'package:shipper_app/features/shipments/domain/shipment_models.dart';
import 'package:shipper_app/features/shipments/domain/shipments_repository.dart';
import 'package:shipper_app/features/shipments/presentation/controllers/shipments_list_controller.dart';
import 'package:shipper_app/features/shipments/presentation/widgets/shipment_l10n_mapper.dart';

/// Standalone Shipment Drafts screen accessed from the Drafts Portal card.
class ShipmentDraftsScreen extends StatefulWidget {
  const ShipmentDraftsScreen({
    super.key,
    this.repository,
  });

  final ShipmentsRepository? repository;

  @override
  State<ShipmentDraftsScreen> createState() => _ShipmentDraftsScreenState();
}

class _ShipmentDraftsScreenState extends State<ShipmentDraftsScreen> {
  late final ShipmentsListController _controller;
  final TextEditingController _searchController = TextEditingController();

  @override
  void initState() {
    super.initState();
    _controller = ShipmentsListController(
      repository: widget.repository ?? LocalShipmentsRepository(),
    );
    _controller.loadAll();
  }

  @override
  void dispose() {
    _searchController.dispose();
    _controller.dispose();
    super.dispose();
  }

  Future<void> _openDraft(ShipmentDraft draft) async {
    await context.push('/shipments/create?draftId=${draft.id}');
    if (mounted) {
      await _controller.refreshDrafts();
    }
  }

  Future<void> _confirmDelete(ShipmentDraft draft) async {
    final l10n = context.l10n;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) {
        return AlertDialog(
          backgroundColor: ShipperColors.surface,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
          ),
          title: Text(l10n.screenDraftsDeleteConfirmTitle),
          content: Text(l10n.screenDraftsDeleteConfirmBody),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop(false),
              child: Text(l10n.screenDraftsCancelBtn),
            ),
            ElevatedButton(
              onPressed: () => Navigator.of(dialogContext).pop(true),
              style: ElevatedButton.styleFrom(
                backgroundColor: ShipperColors.error,
                foregroundColor: Colors.white,
                minimumSize: const Size(0, 42),
              ),
              child: Text(l10n.screenDraftsDeleteConfirmBtn),
            ),
          ],
        );
      },
    );

    if (confirmed == true) {
      await _controller.deleteDraft(draft.id);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final isArabic = Localizations.localeOf(context).languageCode == 'ar';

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
          l10n.screenDraftsTitle,
          style: const TextStyle(
            fontFamily: ShipperTheme.fontFamily,
            fontSize: 18,
            fontWeight: FontWeight.w700,
            color: ShipperColors.textPrimary,
          ),
        ),
        actions: [
          Padding(
            padding: const EdgeInsetsDirectional.only(end: 12),
            child: TextButton(
              onPressed: () async {
                await context.push('/shipments/create');
                if (mounted) {
                  await _controller.refreshDrafts();
                }
              },
              child: Text(
                l10n.screenShipmentsRequestBtn,
                style: const TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                  color: ShipperColors.primary,
                ),
              ),
            ),
          ),
        ],
      ),
      body: SafeArea(
        child: ListenableBuilder(
          listenable: _controller,
          builder: (context, _) {
            final localDrafts = _controller.localOnlyDrafts;
            final officialDrafts = _controller.officialDrafts;

            return LayoutBuilder(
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
                          TextField(
                            controller: _searchController,
                            onChanged: _controller.updateDraftSearch,
                            style: const TextStyle(
                              fontFamily: ShipperTheme.fontFamily,
                              fontSize: 14,
                              color: ShipperColors.textPrimary,
                            ),
                            decoration: InputDecoration(
                              hintText: l10n.screenDraftsSearchHint,
                              prefixIcon: const Padding(
                                padding: EdgeInsetsDirectional.all(14),
                                child: AppIcon(
                                  AppIconName.search,
                                  size: AppIconSize.md,
                                  color: ShipperColors.textSecondary,
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(height: 18),
                          if (_controller.isLoading)
                            const Padding(
                              padding:
                                  EdgeInsetsDirectional.symmetric(vertical: 32),
                              child: Center(child: CircularProgressIndicator()),
                            )
                          else if (localDrafts.isEmpty &&
                              officialDrafts.isEmpty)
                            _EmptyDraftsCard(
                              title: l10n.screenDraftsEmptyTitle,
                              subtitle: l10n.screenDraftsEmptySubtitle,
                            )
                          else ...[
                            if (localDrafts.isNotEmpty) ...[
                              _DraftSectionHeader(
                                title: l10n.screenDraftsLocalSectionTitle,
                                count: localDrafts.length,
                                color: ShipperColors.amberDark,
                                badgeBg: ShipperColors.amberBadgeBg,
                              ),
                              const SizedBox(height: 10),
                              for (int i = 0; i < localDrafts.length; i++) ...[
                                _DraftCard(
                                  draft: localDrafts[i],
                                  isArabic: isArabic,
                                  onOpen: () => _openDraft(localDrafts[i]),
                                  onDelete: () =>
                                      _confirmDelete(localDrafts[i]),
                                ),
                                const SizedBox(height: 10),
                              ],
                              const SizedBox(height: 12),
                            ],
                            if (officialDrafts.isNotEmpty) ...[
                              _DraftSectionHeader(
                                title: l10n.screenDraftsOfficialSectionTitle,
                                count: officialDrafts.length,
                                color: ShipperColors.primary,
                                badgeBg: ShipperColors.softBlueBadgeBg,
                              ),
                              const SizedBox(height: 10),
                              for (int i = 0;
                                  i < officialDrafts.length;
                                  i++) ...[
                                _DraftCard(
                                  draft: officialDrafts[i],
                                  isArabic: isArabic,
                                  onOpen: () => _openDraft(officialDrafts[i]),
                                  onDelete: () =>
                                      _confirmDelete(officialDrafts[i]),
                                ),
                                if (i < officialDrafts.length - 1)
                                  const SizedBox(height: 10),
                              ],
                            ],
                          ],
                        ],
                      ),
                    ),
                  ),
                );
              },
            );
          },
        ),
      ),
    );
  }
}

class _DraftSectionHeader extends StatelessWidget {
  const _DraftSectionHeader({
    required this.title,
    required this.count,
    required this.color,
    required this.badgeBg,
  });

  final String title;
  final int count;
  final Color color;
  final Color badgeBg;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Text(
          title,
          style: TextStyle(
            fontFamily: ShipperTheme.fontFamily,
            fontSize: 15,
            fontWeight: FontWeight.w700,
            color: color,
          ),
        ),
        const SizedBox(width: 8),
        Container(
          padding: const EdgeInsetsDirectional.symmetric(
            horizontal: 8,
            vertical: 2,
          ),
          decoration: BoxDecoration(
            color: badgeBg,
            borderRadius: BorderRadius.circular(ShipperRadii.pill),
          ),
          child: Text(
            '$count',
            style: TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: color,
            ),
          ),
        ),
      ],
    );
  }
}

class _DraftCard extends StatelessWidget {
  const _DraftCard({
    required this.draft,
    required this.isArabic,
    required this.onOpen,
    required this.onDelete,
  });

  final ShipmentDraft draft;
  final bool isArabic;
  final VoidCallback onOpen;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final isLocalOnly = !draft.isOfficial;
    final categoryLabel = draft.category != null
        ? ShipmentL10nMapper.cargoCategoryLabel(l10n, draft.category!)
        : l10n.screenDraftsUntitledCargo;
    final title = draft.cargoDescription.trim().isNotEmpty
        ? draft.cargoDescription.trim()
        : categoryLabel;

    final origin = draft.originStop?.cityName(isArabic);
    final dest = draft.destinationStop?.cityName(isArabic);
    final hasRoute = origin != null && dest != null;

    return Container(
      padding: const EdgeInsetsDirectional.all(14),
      decoration: BoxDecoration(
        color: isLocalOnly ? ShipperColors.amberCardBg : ShipperColors.surface,
        borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
        border: Border.all(
          color: isLocalOnly
              ? ShipperColors.secondary.withValues(alpha: 0.65)
              : ShipperColors.borderSubtle,
          width: 1.2,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              Container(
                padding: const EdgeInsetsDirectional.symmetric(
                  horizontal: 10,
                  vertical: 4,
                ),
                decoration: BoxDecoration(
                  color: isLocalOnly
                      ? ShipperColors.amberBadgeBg
                      : ShipperColors.softBlueBadgeBg,
                  borderRadius: BorderRadius.circular(ShipperRadii.pill),
                ),
                child: Text(
                  isLocalOnly
                      ? l10n.screenDraftsLocalBadge
                      : l10n.screenDraftsOfficialBadge,
                  style: TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                    color: isLocalOnly
                        ? ShipperColors.amberDark
                        : ShipperColors.primary,
                  ),
                ),
              ),
              if (draft.isOfficial && draft.hasUnsentLocalChanges)
                Container(
                  padding: const EdgeInsetsDirectional.symmetric(
                    horizontal: 10,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: ShipperColors.amberBadgeBg,
                    borderRadius: BorderRadius.circular(ShipperRadii.pill),
                  ),
                  child: Text(
                    l10n.screenDraftsUnsentEditsBadge,
                    style: const TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                      color: ShipperColors.amberDark,
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            title,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 15,
              fontWeight: FontWeight.w700,
              color: ShipperColors.textPrimary,
            ),
          ),
          if (hasRoute || draft.isOfficial) ...[
            const SizedBox(height: 6),
            Text(
              [
                if (hasRoute) '$origin → $dest',
                if (draft.isOfficial)
                  l10n.screenDraftsVersionLabel(draft.revisionNumber),
              ].join(' · '),
              style: const TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 12.5,
                color: ShipperColors.textSecondary,
              ),
            ),
          ],
          const SizedBox(height: 12),
          const Divider(height: 1, color: ShipperColors.borderSubtle),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  onPressed: onOpen,
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(0, 40),
                    side: const BorderSide(
                      color: ShipperColors.primary,
                      width: 1.2,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                  child: Text(
                    isLocalOnly
                        ? l10n.screenDraftsResumeBtn
                        : l10n.screenDraftsOpenBtn,
                    style: const TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                      color: ShipperColors.primary,
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              TextButton.icon(
                onPressed: onDelete,
                icon: const AppIcon(
                  AppIconName.trash,
                  size: AppIconSize.sm,
                  color: ShipperColors.error,
                ),
                label: Text(
                  l10n.screenDraftsDeleteBtn,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: ShipperColors.error,
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _EmptyDraftsCard extends StatelessWidget {
  const _EmptyDraftsCard({
    required this.title,
    required this.subtitle,
  });

  final String title;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: 20,
        vertical: 32,
      ),
      decoration: BoxDecoration(
        color: ShipperColors.surface,
        borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
        border: Border.all(
          color: ShipperColors.borderSubtle,
          width: 1.2,
        ),
      ),
      child: Column(
        children: [
          const AppIcon(
            AppIconName.folderDraft,
            size: AppIconSize.xxl,
            color: ShipperColors.placeholder,
          ),
          const SizedBox(height: 12),
          Text(
            title,
            textAlign: TextAlign.center,
            style: const TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 15,
              fontWeight: FontWeight.w700,
              color: ShipperColors.textPrimary,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            subtitle,
            textAlign: TextAlign.center,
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
