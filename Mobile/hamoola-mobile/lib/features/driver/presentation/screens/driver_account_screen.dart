import 'package:flutter/material.dart';
import 'package:flutter_application/core/theme/app_typography.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../auth/data/models/profile_dtos.dart';
import '../../../auth/data/repositories/auth_repository.dart';
import '../../../auth/data/repositories/profile_repository.dart';

class DriverAccountScreen extends StatefulWidget {
  final VoidCallback? onBack;
  final VoidCallback? onHome;
  final VoidCallback? onOrders;
  final VoidCallback? onMap;
  final VoidCallback? onWallet;
  final VoidCallback? onSupport;
  final VoidCallback? onNotifications;
  final VoidCallback? onLogout;
  final VoidCallback? onVerifyLicense;
  final VoidCallback? onVerifyVehicle;
  final int? transportedCargos;
  final int? activeOrders;
  final int? completedTrips;

  const DriverAccountScreen({
    super.key,
    this.onBack,
    this.onHome,
    this.onOrders,
    this.onMap,
    this.onWallet,
    this.onSupport,
    this.onNotifications,
    this.onLogout,
    this.onVerifyLicense,
    this.onVerifyVehicle,
    this.transportedCargos,
    this.activeOrders,
    this.completedTrips,
  });

  @override
  State<DriverAccountScreen> createState() => _DriverAccountScreenState();
}

class _DriverAccountScreenState extends State<DriverAccountScreen> {
  static const Map<String, String> _vehicleLabels = {
    'Tractor': 'قاطرة',
    'TractorWithTrailer': 'قاطرة مع مقطورة',
    'HeavyTruck': 'شاحنة نقل ثقيل',
    'DumpTruck': 'شاحنة قلاب',
    'RefrigeratedTruck': 'شاحنة مبردة (براد)',
    'Dyna': 'دينا',
    'TankerTruck': 'شاحنة صهريجية (تانكر)',
    'HeavyEquipmentTransportTruck': 'شاحنة نقل معدات ثقيلة',
  };

  UserProfileViewDto? _profile;
  ProfileDraftDto? _draft;
  ProfileVerificationStatusDto? _verification;
  bool _loading = true;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final repository = ProfileRepository.instance;
      final profile = await repository.getMyProfile(forceRefresh: true);
      if (profile == null) throw StateError('Profile not returned');
      final draft = await repository.getMyDraft(forceRefresh: true);
      ProfileVerificationStatusDto? status;
      try {
        status = await repository.getVerificationStatus();
      } catch (_) {
        status = profile.verification;
      }
      if (!mounted) return;
      setState(() {
        _profile = profile;
        _draft = draft;
        _verification = status;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'تعذر تحميل بيانات الحساب. تحقق من الاتصال وأعد المحاولة.';
      });
    }
  }

  String get _statusText => switch (_verification?.status) {
        'Approved' => 'موثق ومعتمد',
        'Submitted' || 'UnderReview' => 'قيد المراجعة',
        'ClarificationRequested' => 'يتطلب استكمال بيانات',
        'Rejected' => 'مرفوض — يمكنك تعديل البيانات وإعادة الإرسال',
        _ => 'غير موثق',
      };

  Color get _statusColor => _verification?.isApproved == true
      ? AppColors.success
      : (_verification?.isSubmitted == true ? AppColors.primaryGold : AppColors.textSubtle);

  Future<void> _editName() async {
    if (_draft == null) return;
    final controller = TextEditingController(text: _draft!.fullName);
    final name = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      builder: (context) => Directionality(
        textDirection: TextDirection.rtl,
        child: Padding(
          padding: EdgeInsets.fromLTRB(20, 22, 20, MediaQuery.of(context).viewInsets.bottom + 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('تعديل الاسم', style: AppTypography.cairo(fontSize: 18, fontWeight: FontWeight.w800)),
              const SizedBox(height: 16),
              TextField(controller: controller, autofocus: true, decoration: const InputDecoration(labelText: 'الاسم الكامل', border: OutlineInputBorder())),
              const SizedBox(height: 14),
              FilledButton(onPressed: () => Navigator.pop(context, controller.text.trim()), child: Text('حفظ', style: AppTypography.cairo(fontWeight: FontWeight.w800))),
            ],
          ),
        ),
      ),
    );
    controller.dispose();
    if (name == null || name.isEmpty) return;
    await _saveName(name);
  }

  Future<void> _saveName(String name) async {
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final repository = ProfileRepository.instance;
      final outcome = await repository.saveDraft(_draft!.copyWith(fullName: name));
      if (outcome.state == ProfileDraftSaveState.conflict) {
        final keepLocal = await _resolveConflict();
        if (keepLocal == null) return;
        if (!keepLocal) {
          _draft = await repository.reloadLatestDraft();
        } else {
          final rebased = await repository.keepLocalDraft();
          final retry = await repository.saveDraft(rebased.copyWith(fullName: name));
          if (retry.state != ProfileDraftSaveState.synced) throw StateError('تعذرت مزامنة التعديلات.');
          _draft = retry.draft;
        }
      } else if (outcome.state == ProfileDraftSaveState.savedLocally) {
        throw StateError('حُفظت المسودة على الجهاز، وتعذرت مزامنتها. أعد المحاولة عند توفر الاتصال.');
      } else {
        _draft = outcome.draft;
      }
    } catch (error) {
      _error = error.toString();
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<bool?> _resolveConflict() => showDialog<bool>(
        context: context,
        barrierDismissible: false,
        builder: (context) => AlertDialog(
          title: Text('تعارض في المسودة', style: AppTypography.cairo(fontWeight: FontWeight.w800)),
          content: Text('توجد نسخة أحدث من ملف الحساب. اختر النسخة التي تريد متابعتها.', style: AppTypography.cairo()),
          actions: [
            TextButton(onPressed: () => Navigator.pop(context, false), child: Text('تحميل الأحدث', style: AppTypography.cairo())),
            FilledButton(onPressed: () => Navigator.pop(context, true), child: Text('الاحتفاظ بتعديلي', style: AppTypography.cairo())),
          ],
        ),
      );

  Future<void> _logout() async {
    if (widget.onLogout != null) {
      widget.onLogout!.call();
    } else {
      await AuthRepository.instance.logout();
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(
        backgroundColor: isDark ? AppColors.navyDark : const Color(0xFFF7F8FA),
        appBar: AppBar(
          title: Text('حساب السائق', style: AppTypography.cairo(fontWeight: FontWeight.w800)),
          centerTitle: true,
          leading: IconButton(onPressed: widget.onBack, icon: const Icon(Icons.arrow_forward_rounded)),
          actions: [IconButton(onPressed: widget.onNotifications, icon: const Icon(Icons.notifications_none_rounded))],
        ),
        body: _loading
            ? const Center(child: CircularProgressIndicator())
            : _error != null && _profile == null
                ? _retryState()
                : RefreshIndicator(onRefresh: _load, child: _accountBody(isDark)),
        bottomNavigationBar: NavigationBar(
          selectedIndex: 4,
          onDestinationSelected: (index) {
            if (index == 0) widget.onHome?.call();
            if (index == 1) widget.onOrders?.call();
            if (index == 2) widget.onMap?.call();
            if (index == 3) widget.onWallet?.call();
          },
          destinations: const [
            NavigationDestination(icon: Icon(Icons.home_outlined), label: 'الرئيسية'),
            NavigationDestination(icon: Icon(Icons.receipt_long_outlined), label: 'الطلبات'),
            NavigationDestination(icon: Icon(Icons.map_outlined), label: 'الخريطة'),
            NavigationDestination(icon: Icon(Icons.account_balance_wallet_outlined), label: 'المحفظة'),
            NavigationDestination(icon: Icon(Icons.person_outline), label: 'حسابي'),
          ],
        ),
      ),
    );
  }

  Widget _retryState() => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Text(_error ?? '', textAlign: TextAlign.center, style: AppTypography.cairo()),
            const SizedBox(height: 12),
            OutlinedButton.icon(onPressed: _load, icon: const Icon(Icons.refresh_rounded), label: Text('إعادة المحاولة', style: AppTypography.cairo())),
          ]),
        ),
      );

  Widget _accountBody(bool isDark) {
    final license = _draft?.driverLicenseData;
    final vehicle = _draft?.vehicleData;
    final unit = vehicle?.unit;
    final trailer = vehicle?.trailer;
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(18, 18, 18, 28),
      children: [
        if (_error != null) _errorBanner(),
        if (_error != null) _errorBanner(),
        Card(
          elevation: 0,
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              CircleAvatar(radius: 38, backgroundColor: AppColors.infoBg, child: const Icon(Icons.local_shipping_outlined, color: AppColors.info, size: 34)),
              const SizedBox(height: 12),
              Text(_draft?.fullName.isNotEmpty == true ? _draft!.fullName : 'الاسم غير مسجل', textAlign: TextAlign.center, style: AppTypography.cairo(fontSize: 18, fontWeight: FontWeight.w800)),
              const SizedBox(height: 8),
              Center(child: Chip(avatar: Icon(_verification?.isApproved == true ? Icons.verified_rounded : Icons.info_outline, color: _statusColor, size: 18), label: Text(_statusText, style: AppTypography.cairo(fontWeight: FontWeight.w700)), side: BorderSide(color: _statusColor.withValues(alpha: .35)))),
              const SizedBox(height: 8),
              Text('معرّف الملف: ${_profile?.profileId ?? '—'}', textAlign: TextAlign.center, textDirection: TextDirection.ltr, style: AppTypography.cairo(fontSize: 11, color: Theme.of(context).colorScheme.onSurfaceVariant)),
              const SizedBox(height: 14),
              OutlinedButton.icon(onPressed: _saving ? null : _editName, icon: const Icon(Icons.edit_outlined), label: Text(_saving ? 'جارٍ الحفظ…' : 'تعديل الاسم', style: AppTypography.cairo(fontWeight: FontWeight.w700))),
            ]),
          ),
        ),
        if (_verification?.publicNotes?.trim().isNotEmpty == true) ...[
          const SizedBox(height: 12),
          _note(_verification!.publicNotes!),
        ],
        const SizedBox(height: 16),
        _section('بيانات الهوية', [
          _dataRow('نوع الوثيقة', _draft?.identityData?.documentType),
          _dataRow('رقم الوثيقة', _draft?.identityData?.documentNumber),
          _dataRow('جهة الإصدار', _draft?.identityData?.issuingAuthority),
          _dataRow('تاريخ الانتهاء', _draft?.identityData?.expiryDate),
        ]),
        const SizedBox(height: 12),
        _section('رخصة القيادة', [
          _dataRow('رقم الرخصة', license?.licenseNumber),
          _dataRow('نوع الرخصة', license?.licenseType ?? license?.category),
          _dataRow('حالة الرخصة', license?.licenseStatus),
          _dataRow('جهة الإصدار', license?.issuingAuthority),
          _dataRow('تاريخ الإصدار', license?.issueDate),
          _dataRow('تاريخ الانتهاء', license?.expiryDate),
          if (license == null) Text('لم تُضف بيانات الرخصة بعد.', style: AppTypography.cairo(color: Theme.of(context).colorScheme.onSurfaceVariant)),
          Align(alignment: Alignment.centerLeft, child: TextButton.icon(onPressed: widget.onVerifyLicense, icon: const Icon(Icons.badge_outlined), label: Text('إدارة رخصة القيادة', style: AppTypography.cairo()))),
        ]),
        const SizedBox(height: 12),
        _section('المركبة ومجموعة النقل', [
          _dataRow('نوع المركبة', _vehicleLabels[vehicle?.vehicleType] ?? vehicle?.vehicleType),
          _dataRow('الحمولة القصوى', vehicle?.maximumCapacityKg == null ? null : '${vehicle!.maximumCapacityKg} كجم'),
          _dataRow('السعة الحجمية', vehicle?.volumeM3 == null ? null : '${vehicle!.volumeM3} م³'),
          if (unit != null) ...[
            const SizedBox(height: 8),
            Text(vehicle?.vehicleType == 'TractorWithTrailer' ? 'القاطرة' : 'المركبة', style: AppTypography.cairo(fontWeight: FontWeight.w800)),
            _dataRow('الماركة والموديل', [unit.manufacturer, unit.model].whereType<String>().where((value) => value.isNotEmpty).join(' ')),
            _dataRow('سنة الصنع', unit.year?.toString()),
            _dataRow('رقم اللوحة', unit.plateNumber),
            _dataRow('رقم الهيكل', unit.chassisNumber),
            _dataRow('نوع الهيكل', unit.bodyType),
            _dataRow('حالة التحقق', unit.verificationStatus == null ? null : _unitStatus(unit.verificationStatus!)),
          ],
          if (trailer != null) ...[
            const SizedBox(height: 8),
            Text('المقطورة', style: AppTypography.cairo(fontWeight: FontWeight.w800)),
            _dataRow('نوع المقطورة', trailer.trailerType),
            _dataRow('الماركة والموديل', [trailer.manufacturer, trailer.model].whereType<String>().where((value) => value.isNotEmpty).join(' ')),
            _dataRow('سنة الصنع', trailer.year?.toString()),
            _dataRow('رقم اللوحة', trailer.plateNumber),
            _dataRow('رقم الهيكل', trailer.chassisNumber),
            _dataRow('نوع الهيكل', trailer.bodyType),
            _dataRow('حالة التحقق', trailer.verificationStatus == null ? null : _unitStatus(trailer.verificationStatus!)),
          ],
          if (vehicle == null) Text('لم تُضف بيانات المركبة بعد.', style: AppTypography.cairo(color: Theme.of(context).colorScheme.onSurfaceVariant)),
          Align(alignment: Alignment.centerLeft, child: TextButton.icon(onPressed: widget.onVerifyVehicle, icon: const Icon(Icons.local_shipping_outlined), label: Text('إدارة بيانات المركبة', style: AppTypography.cairo()))),
        ]),
        const SizedBox(height: 12),
        _section('المساعدة', [
          ListTile(contentPadding: EdgeInsets.zero, leading: const Icon(Icons.support_agent_outlined, color: AppColors.info), title: Text('الدعم والمساعدة', style: AppTypography.cairo(fontSize: 13, fontWeight: FontWeight.w700)), trailing: const Icon(Icons.chevron_left_rounded), onTap: widget.onSupport),
        ]),
        const SizedBox(height: 12),
        OutlinedButton.icon(onPressed: _logout, icon: const Icon(Icons.logout_rounded, color: AppColors.errorText), label: Text('تسجيل الخروج', style: AppTypography.cairo(color: AppColors.errorText, fontWeight: FontWeight.w700))),
      ],
    );
  }

  String _unitStatus(String value) => switch (value) {
        'Approved' => 'معتمد',
        'Submitted' || 'UnderReview' => 'قيد المراجعة',
        'Rejected' => 'مرفوض',
        'ClarificationRequested' => 'يتطلب استكمال بيانات',
        _ => value,
      };

  Widget _section(String title, List<Widget> children) => Card(
        elevation: 0,
        child: Padding(padding: const EdgeInsets.all(16), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [Text(title, style: AppTypography.cairo(fontSize: 15, fontWeight: FontWeight.w800)), const Divider(height: 20), ...children])),
      );

  Widget _dataRow(String title, String? value) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 5),
        child: Row(children: [Expanded(child: Text(title, style: AppTypography.cairo(fontSize: 13, color: Theme.of(context).colorScheme.onSurfaceVariant)),), const SizedBox(width: 8), Flexible(child: Text(value?.isNotEmpty == true ? value! : '—', style: AppTypography.cairo(fontSize: 13, fontWeight: FontWeight.w700), textAlign: TextAlign.left))]),
      );

  Widget _note(String text) => Container(padding: const EdgeInsets.all(14), decoration: BoxDecoration(color: AppColors.goldLighter, borderRadius: BorderRadius.circular(12)), child: Text(text, style: AppTypography.cairo(fontSize: 13, fontWeight: FontWeight.w600)));

  Widget _errorBanner() => Container(margin: const EdgeInsets.only(bottom: 12), padding: const EdgeInsets.all(12), decoration: BoxDecoration(color: AppColors.errorBg, borderRadius: BorderRadius.circular(12)), child: Text(_error!, style: AppTypography.cairo(color: AppColors.errorText)));
}
