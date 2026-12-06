import 'package:flutter_application/core/network/api_exceptions.dart';
import 'package:flutter_application/core/theme/app_colors.dart';
import 'package:flutter_application/core/theme/app_typography.dart';
import 'package:flutter_application/features/driver/data/models/driver_verification_enums.dart';
import 'package:flutter_application/features/driver/data/models/vehicle_draft_dtos.dart';
import 'package:flutter_application/features/driver/data/repositories/driver_vehicle_repository.dart';
import 'package:flutter_application/features/driver/presentation/screens/driver_vehicle_verification_screen.dart';
import 'package:material_ui/material_ui.dart';

/// Unified Driver Vehicles Hub (`1:N` vehicles, drafts, and tractor-trailer combinations).
/// Enforces:
/// - No delete button on vehicle drafts (no `DELETE /vehicle-drafts/{draftId}` in Backend)
/// - "إضافة مقطورة لهذه القاطرة" shown strictly via
///   [DriverVehicleRepository.canAddTrailerToCombination]
/// - "قاطرة مع مقطورة" creates Tractor first to obtain `targetCombinationId`,
///   then creates Trailer linked to that `targetCombinationId`.
class DriverVehiclesHubScreen extends StatefulWidget {
  final DriverVehicleRepository? repository;
  final VehicleFilePicker? filePicker;
  final VoidCallback? onBack;
  final VoidCallback? onFinish;
  final void Function(VehicleDraftViewDto draft)? onOpenDraft;

  const DriverVehiclesHubScreen({
    super.key,
    this.repository,
    this.filePicker,
    this.onBack,
    this.onFinish,
    this.onOpenDraft,
  });

  @override
  State<DriverVehiclesHubScreen> createState() =>
      _DriverVehiclesHubScreenState();
}

class _DriverVehiclesHubScreenState extends State<DriverVehiclesHubScreen> {
  DriverVehiclesOverviewDto _overview = const DriverVehiclesOverviewDto();
  List<VehicleDraftViewDto> _drafts = const [];
  bool _isLoading = true;
  bool _isCreating = false;
  String? _error;

  DriverVehicleRepository get _repo =>
      widget.repository ?? DriverVehicleRepository.instance;

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  Future<void> _loadAll() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        _repo.getVehiclesOverview(),
        _repo.getDrafts(),
      ]);
      if (!mounted) return;
      setState(() {
        _overview = results[0] as DriverVehiclesOverviewDto;
        _drafts = results[1] as List<VehicleDraftViewDto>;
        _isLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
        _error = e is ApiException
            ? e.message
            : 'تعذر تحميل بيانات المركبات. تحقق من الاتصال وأعد المحاولة.';
      });
    }
  }

  Future<void> _openDraftEditor(VehicleDraftViewDto draft) async {
    if (widget.onOpenDraft != null) {
      widget.onOpenDraft!(draft);
      return;
    }
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => DriverVehicleVerificationScreen(
          draftId: draft.draftId,
          initialDraft: draft,
          repository: _repo,
          filePicker: widget.filePicker,
        ),
      ),
    );
    if (mounted) {
      await _loadAll();
    }
  }

  Future<void> _createSingleDraft(DraftSubjectType subjectType) async {
    setState(() {
      _isCreating = true;
      _error = null;
    });
    try {
      final created = await _repo.createDraft(subjectType: subjectType);
      if (!mounted) return;
      setState(() => _isCreating = false);
      await _loadAll();
      if (!mounted) return;
      await _openDraftEditor(created);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _isCreating = false;
        _error = e.message;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _isCreating = false;
        _error = 'تعذر إنشاء بيانات المركبة.';
      });
    }
  }

  Future<void> _createTractorWithTrailer() async {
    setState(() {
      _isCreating = true;
      _error = null;
    });
    try {
      final tractor = await _repo.createDraft(
        subjectType: DraftSubjectType.vehicleTractor,
      );
      if (tractor.targetCombinationId != null &&
          tractor.targetCombinationId!.isNotEmpty) {
        await _repo.createDraft(
          subjectType: DraftSubjectType.vehicleTrailer,
          targetCombinationId: tractor.targetCombinationId,
        );
      }
      if (!mounted) return;
      setState(() => _isCreating = false);
      await _loadAll();
      if (!mounted) return;
      await _openDraftEditor(tractor);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _isCreating = false;
        _error = e.message;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _isCreating = false;
        _error = 'تعذر إنشاء بيانات القاطرة والمقطورة.';
      });
    }
  }

  Future<void> _addTrailerForCombination(VehicleCombinationDto combo) async {
    setState(() {
      _isCreating = true;
      _error = null;
    });
    try {
      final trailer = await _repo.createDraft(
        subjectType: DraftSubjectType.vehicleTrailer,
        targetCombinationId: combo.id,
      );
      if (!mounted) return;
      setState(() => _isCreating = false);
      await _loadAll();
      if (!mounted) return;
      await _openDraftEditor(trailer);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _isCreating = false;
        _error = e.message;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _isCreating = false;
        _error = 'تعذر إنشاء بيانات المقطورة المرتبطة بالقاطرة.';
      });
    }
  }

  Future<void> _showCreateOptionsSheet() async {
    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => Directionality(
        textDirection: TextDirection.rtl,
        child: SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'إضافة مركبة جديدة',
                  style: AppTypography.cairo(
                    fontSize: 16,
                    fontWeight: FontWeight.w800,
                    color: AppColors.navyDark,
                  ),
                ),
                const SizedBox(height: 8),
                ListTile(
                  leading: const Icon(Icons.local_shipping_rounded,
                      color: AppColors.navyDark),
                  title: const Text('شاحنة متكاملة'),
                  subtitle: const Text('وحدة نقل واحدة مكتفية ذاتياً'),
                  onTap: () {
                    Navigator.of(ctx).pop();
                    _createSingleDraft(DraftSubjectType.vehicleIntegrated);
                  },
                ),
                ListTile(
                  leading: const Icon(Icons.fire_truck_rounded,
                      color: AppColors.navyDark),
                  title: const Text('قاطرة مع مقطورة'),
                  subtitle: const Text(
                    'تسجيل القاطرة والمقطورة معاً لتوثيقهما بشكل مستقل',
                  ),
                  onTap: () {
                    Navigator.of(ctx).pop();
                    _createTractorWithTrailer();
                  },
                ),
                ListTile(
                  leading: const Icon(Icons.commute_rounded,
                      color: AppColors.navyDark),
                  title: const Text('رأس قاطرة فقط'),
                  subtitle: const Text('يمكن ربط مقطورة بها لاحقاً'),
                  onTap: () {
                    Navigator.of(ctx).pop();
                    _createSingleDraft(DraftSubjectType.vehicleTractor);
                  },
                ),
                ListTile(
                  leading: const Icon(Icons.rv_hookup_rounded,
                      color: AppColors.navyDark),
                  title: const Text('مقطورة مستقلة'),
                  subtitle: const Text(
                    'ملاحظة: المقطورة المستقلة تحتاج قاطرة متوافقة لتمنح أهلية التشغيل',
                  ),
                  onTap: () {
                    Navigator.of(ctx).pop();
                    _createSingleDraft(DraftSubjectType.vehicleTrailer);
                  },
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(
        backgroundColor: AppColors.backgroundLight,
        appBar: AppBar(
          backgroundColor: Colors.white,
          elevation: 0,
          leading: IconButton(
            icon: const Icon(Icons.arrow_back_ios_new_rounded,
                color: AppColors.navyDark),
            onPressed: widget.onBack ?? () => Navigator.of(context).maybePop(),
          ),
          title: Text(
            'مركز المركبات',
            style: AppTypography.cairo(
              fontSize: 17,
              fontWeight: FontWeight.w800,
              color: AppColors.navyDark,
            ),
          ),
          actions: [
            IconButton(
              tooltip: 'تحديث',
              onPressed: _isLoading ? null : _loadAll,
              icon: const Icon(Icons.refresh_rounded, color: AppColors.navyDark),
            ),
          ],
        ),
        floatingActionButton: FloatingActionButton.extended(
          onPressed: (_isLoading || _isCreating) ? null : _showCreateOptionsSheet,
          backgroundColor: AppColors.primaryGold,
          foregroundColor: AppColors.navyDark,
          icon: const Icon(Icons.add_rounded),
          label: Text(
            'إضافة مركبة',
            style: AppTypography.cairo(
              fontSize: 13.5,
              fontWeight: FontWeight.w800,
              color: AppColors.navyDark,
            ),
          ),
        ),
        body: _buildBody(),
      ),
    );
  }

  Widget _buildBody() {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null && _drafts.isEmpty && _overview.vehicles.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.cloud_off_rounded, size: 48, color: AppColors.error),
              const SizedBox(height: 12),
              Text(_error!, textAlign: TextAlign.center),
              const SizedBox(height: 16),
              ElevatedButton.icon(
                onPressed: _loadAll,
                icon: const Icon(Icons.refresh_rounded),
                label: const Text('إعادة المحاولة'),
              ),
            ],
          ),
        ),
      );
    }

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
      children: [
        if (_error != null) ...[
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: AppColors.errorBg,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.errorBorder),
            ),
            child: Text(
              _error!,
              style: AppTypography.cairo(
                fontSize: 12.5,
                fontWeight: FontWeight.w700,
                color: AppColors.error,
              ),
            ),
          ),
          const SizedBox(height: 12),
        ],
        if (_isCreating) ...[
          const LinearProgressIndicator(),
          const SizedBox(height: 12),
        ],
        if (_drafts.isEmpty &&
            _overview.combinations.isEmpty &&
            _overview.vehicles.isEmpty) ...[
          Container(
            margin: const EdgeInsets.symmetric(vertical: 20),
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: AppColors.borderLight),
            ),
            child: Column(
              children: [
                Container(
                  width: 56,
                  height: 56,
                  decoration: BoxDecoration(
                    color: AppColors.primaryGold.withValues(alpha: 0.14),
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(
                    Icons.local_shipping_rounded,
                    color: AppColors.navyDark,
                    size: 28,
                  ),
                ),
                const SizedBox(height: 12),
                Text(
                  'لا توجد مركبات بعد',
                  style: AppTypography.cairo(
                    fontSize: 15.5,
                    fontWeight: FontWeight.w800,
                    color: AppColors.navyDark,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  'أضف مركبتك لتوثيقها والبدء في استقبال طلبات النقل.',
                  textAlign: TextAlign.center,
                  style: AppTypography.cairo(
                    fontSize: 12.5,
                    color: AppColors.textMutedLight,
                  ),
                ),
                const SizedBox(height: 16),
                SizedBox(
                  width: double.infinity,
                  height: 44,
                  child: ElevatedButton.icon(
                    onPressed: (_isLoading || _isCreating)
                        ? null
                        : _showCreateOptionsSheet,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.primaryGold,
                      foregroundColor: AppColors.navyDark,
                      elevation: 0,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    icon: const Icon(Icons.add_rounded),
                    label: Text(
                      'إضافة مركبة جديدة',
                      style: AppTypography.cairo(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w800,
                        color: AppColors.navyDark,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ] else ...[
          if (_drafts.isNotEmpty) ...[
            _buildSectionTitle('مركباتي (${_drafts.length})'),
            const SizedBox(height: 8),
            for (final d in _drafts) _buildDraftCard(d),
            const SizedBox(height: 16),
          ],
          if (_overview.combinations.isNotEmpty) ...[
            _buildSectionTitle(
                'القاطرة والمقطورة (${_overview.combinations.length})'),
            const SizedBox(height: 8),
            for (final combo in _overview.combinations)
              _buildCombinationCard(combo),
            const SizedBox(height: 16),
          ],
          if (_overview.vehicles.isNotEmpty) ...[
            _buildSectionTitle(
                'المركبات المعتمدة (${_overview.vehicles.length})'),
            const SizedBox(height: 8),
            for (final v in _overview.vehicles) _buildVehicleRecordCard(v),
          ],
        ],
        if (widget.onFinish != null) ...[
          const SizedBox(height: 20),
          SizedBox(
            width: double.infinity,
            height: 46,
            child: OutlinedButton(
              onPressed: widget.onFinish,
              child: Text(
                'العودة',
                style: AppTypography.cairo(
                  fontSize: 14,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
        ],
      ],
    );
  }

  Widget _buildSectionTitle(String title) {
    return Text(
      title,
      style: AppTypography.cairo(
        fontSize: 15,
        fontWeight: FontWeight.w800,
        color: AppColors.navyDark,
      ),
    );
  }

  Widget _buildDraftCard(VehicleDraftViewDto draft) {
    final plate = draft.payload?.plateNumber?.trim();
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  plate != null && plate.isNotEmpty
                      ? '${draft.draftSubjectType.arabicLabel} — $plate'
                      : draft.draftSubjectType.arabicLabel,
                  style: AppTypography.cairo(
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                    color: AppColors.navyDark,
                  ),
                ),
              ),
              _StatusChip(status: draft.draftStatus),
            ],
          ),
          if (draft.isActionRequired &&
              (draft.rejectionReasonSummary?.trim().isNotEmpty ?? false)) ...[
            const SizedBox(height: 6),
            Text(
              draft.rejectionReasonSummary!,
              style: AppTypography.cairo(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: AppColors.error,
              ),
            ),
          ],
          const SizedBox(height: 10),
          SizedBox(
            width: double.infinity,
            height: 38,
            child: OutlinedButton.icon(
              onPressed: () => _openDraftEditor(draft),
              icon: const Icon(Icons.edit_note_rounded, size: 18),
              label: Text(
                draft.isEditable
                    ? (draft.isActionRequired ? 'تعديل البيانات' : 'استكمال البيانات')
                    : 'عرض البيانات',
                style: AppTypography.cairo(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCombinationCard(VehicleCombinationDto combo) {
    final canAddTrailer =
        DriverVehicleRepository.canAddTrailerToCombination(combo, _drafts);
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  combo.hasNoTrailer
                      ? 'قاطرة بدون مقطورة مرتبطة'
                      : 'توليفة قاطرة ومقطورة',
                  style: AppTypography.cairo(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w800,
                    color: AppColors.navyDark,
                  ),
                ),
              ),
              _StatusChip(status: combo.compatibilityStatus),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            combo.isActive ? 'جاهزة للعمل' : 'بانتظار الاستكمال والموافقة',
            style: AppTypography.cairo(
              fontSize: 12,
              color: AppColors.textMutedLight,
            ),
          ),
          if (canAddTrailer) ...[
            const SizedBox(height: 10),
            SizedBox(
              width: double.infinity,
              height: 38,
              child: ElevatedButton.icon(
                onPressed: _isCreating
                    ? null
                    : () => _addTrailerForCombination(combo),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.primaryGold,
                  foregroundColor: AppColors.navyDark,
                  elevation: 0,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(10),
                  ),
                ),
                icon: const Icon(Icons.add_link_rounded, size: 18),
                label: Text(
                  'إضافة مقطورة لهذه القاطرة',
                  style: AppTypography.cairo(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w800,
                    color: AppColors.navyDark,
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildVehicleRecordCard(VehicleRecordDto vehicle) {
    final subtitle = [
      if (vehicle.make != null && vehicle.make!.isNotEmpty) vehicle.make!,
      if (vehicle.model != null && vehicle.model!.isNotEmpty) vehicle.model!,
      if (vehicle.manufactureYear > 0) vehicle.manufactureYear.toString(),
    ].join(' • ');

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'لوحة: ${vehicle.plateNumber} (${vehicle.unitRole})',
                  style: AppTypography.cairo(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w800,
                    color: AppColors.navyDark,
                  ),
                ),
                if (subtitle.isNotEmpty)
                  Text(
                    subtitle,
                    style: AppTypography.cairo(
                      fontSize: 12,
                      color: AppColors.textMutedLight,
                    ),
                  ),
              ],
            ),
          ),
          _StatusChip(status: vehicle.isActive ? 'Active' : 'Approved'),
        ],
      ),
    );
  }
}

class _StatusChip extends StatelessWidget {
  final String status;
  const _StatusChip({required this.status});

  @override
  Widget build(BuildContext context) {
    late final Color bg;
    late final Color fg;
    late final String label;
    switch (status) {
      case 'Approved':
        bg = AppColors.successBg;
        fg = AppColors.success;
        label = 'معتمدة';
      case 'Active':
        bg = AppColors.successBg;
        fg = AppColors.success;
        label = 'نشطة';
      case 'Compatible':
        bg = AppColors.successBg;
        fg = AppColors.success;
        label = 'متوافقة';
      case 'ActionRequired':
        bg = AppColors.errorBg;
        fg = AppColors.error;
        label = 'مطلوب تعديل';
      case 'Incompatible':
        bg = AppColors.errorBg;
        fg = AppColors.error;
        label = 'غير متوافقة';
      case 'Frozen':
        bg = const Color(0xFFF5F3FF);
        fg = const Color(0xFF6D28D9);
        label = 'مجمّدة';
      case 'Submitted':
      case 'UnderReview':
      case 'PendingReview':
        bg = AppColors.backgroundLight;
        fg = AppColors.navyDark;
        label = 'قيد المراجعة';
      default:
        bg = AppColors.backgroundLight;
        fg = AppColors.navyDark;
        label = 'قيد الإعداد';
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(
        label,
        style: AppTypography.cairo(
          fontSize: 11,
          fontWeight: FontWeight.w800,
          color: fg,
        ),
      ),
    );
  }
}
