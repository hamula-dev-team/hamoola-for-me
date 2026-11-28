import 'package:flutter/material.dart';
import 'package:flutter_application/core/theme/app_typography.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../auth/data/models/profile_dtos.dart';
import '../../../auth/data/repositories/auth_repository.dart';
import '../../../auth/data/repositories/profile_repository.dart';
import '../../../auth/domain/models/auth_user.dart';

class MerchantAccountScreen extends StatefulWidget {
  final VoidCallback? onBack;
  final VoidCallback? onHome;
  final VoidCallback? onOrders;
  final VoidCallback? onCargos;
  final VoidCallback? onMap;
  final VoidCallback? onWallet;
  final VoidCallback? onVerification;
  final VoidCallback? onSettings;
  final VoidCallback? onSupport;
  final VoidCallback? onTerms;
  final VoidCallback? onLogout;
  final VoidCallback? onFab;
  final String? userName;
  final String? organizationName;
  final String? phoneNumber;
  final int? completedTrips;
  final double? rating;
  final int? commitmentPercent;
  final double? walletBalance;
  final AccountVerificationStatus? verificationStatus;

  const MerchantAccountScreen({
    super.key,
    this.onBack,
    this.onHome,
    this.onOrders,
    this.onCargos,
    this.onMap,
    this.onWallet,
    this.onVerification,
    this.onSettings,
    this.onSupport,
    this.onTerms,
    this.onLogout,
    this.onFab,
    this.userName,
    this.organizationName,
    this.phoneNumber,
    this.completedTrips,
    this.rating,
    this.commitmentPercent,
    this.walletBalance,
    this.verificationStatus,
  });

  @override
  State<MerchantAccountScreen> createState() => _MerchantAccountScreenState();
}

class _MerchantAccountScreenState extends State<MerchantAccountScreen> {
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

  Future<void> _editProfile() async {
    final companyController = TextEditingController(text: _draft?.commercialRegistryData?.businessName ?? '');
    final ownerController = TextEditingController(text: _draft?.fullName ?? '');
    final values = await showModalBottomSheet<(String, String)?>(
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
              Text('بيانات المنشأة', style: AppTypography.cairo(fontSize: 18, fontWeight: FontWeight.w800)),
              const SizedBox(height: 16),
              TextField(controller: companyController, decoration: const InputDecoration(labelText: 'الاسم التجاري', border: OutlineInputBorder())),
              const SizedBox(height: 12),
              TextField(controller: ownerController, decoration: const InputDecoration(labelText: 'اسم صاحب الحساب أو المفوض', border: OutlineInputBorder())),
              const SizedBox(height: 14),
              FilledButton(
                onPressed: () => Navigator.pop(context, (companyController.text.trim(), ownerController.text.trim())),
                child: Text('حفظ', style: AppTypography.cairo(fontWeight: FontWeight.w800)),
              ),
            ],
          ),
        ),
      ),
    );
    companyController.dispose();
    ownerController.dispose();
    if (values == null || _draft == null) return;
    await _saveProfile(values.$1, values.$2);
  }

  Future<void> _saveProfile(String businessName, String ownerName) async {
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final current = _draft!;
      final old = current.commercialRegistryData;
      final updatedCompany = CommercialRegistryDataDto(
        businessName: businessName,
        registrationNumber: old?.registrationNumber,
        legalForm: old?.legalForm,
        businessActivity: old?.businessActivity,
        issuingOffice: old?.issuingOffice,
        registrationDate: old?.registrationDate,
        renewalOrExpiryDate: old?.renewalOrExpiryDate,
        registeredAddress: old?.registeredAddress,
        businessDescription: old?.businessDescription,
        taxNumber: old?.taxNumber,
        taxCardDocumentId: old?.taxCardDocumentId,
        applicantIsRegisteredOwnerOrManager: old?.applicantIsRegisteredOwnerOrManager,
        registryFrontDocumentId: old?.registryFrontDocumentId,
        registryBackDocumentId: old?.registryBackDocumentId,
        registryPdfDocumentId: old?.registryPdfDocumentId,
      );
      final repository = ProfileRepository.instance;
      final outcome = await repository.saveDraft(current.copyWith(
        fullName: ownerName,
        commercialRegistryData: updatedCompany,
      ));
      if (outcome.state == ProfileDraftSaveState.conflict) {
        final keepLocal = await _resolveConflict();
        if (keepLocal == null) return;
        if (!keepLocal) {
          _draft = await repository.reloadLatestDraft();
        } else {
          final rebased = await repository.keepLocalDraft();
          final retry = await repository.saveDraft(rebased.copyWith(
            fullName: ownerName,
            commercialRegistryData: updatedCompany,
          ));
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
            FilledButton(onPressed: () => Navigator.pop(context, true), child: Text('الاحتفاظ بتعديلاتي', style: AppTypography.cairo())),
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
        appBar: AppBar(title: Text('حساب المنشأة', style: AppTypography.cairo(fontWeight: FontWeight.w800)), centerTitle: true, leading: IconButton(onPressed: widget.onBack, icon: const Icon(Icons.arrow_forward_rounded))),
        body: _loading
            ? const Center(child: CircularProgressIndicator())
            : _error != null && _profile == null
                ? _retryState()
                : RefreshIndicator(onRefresh: _load, child: _accountBody(isDark)),
        floatingActionButton: widget.onFab == null ? null : FloatingActionButton(onPressed: widget.onFab, child: const Icon(Icons.add_rounded)),
        bottomNavigationBar: NavigationBar(
          selectedIndex: 4,
          onDestinationSelected: (index) {
            if (index == 0) widget.onHome?.call();
            if (index == 1) widget.onOrders?.call();
            if (index == 2) widget.onCargos?.call();
            if (index == 3) widget.onWallet?.call();
          },
          destinations: const [
            NavigationDestination(icon: Icon(Icons.home_outlined), label: 'الرئيسية'),
            NavigationDestination(icon: Icon(Icons.receipt_long_outlined), label: 'طلباتي'),
            NavigationDestination(icon: Icon(Icons.inventory_2_outlined), label: 'حمولاتي'),
            NavigationDestination(icon: Icon(Icons.account_balance_wallet_outlined), label: 'المحفظة'),
            NavigationDestination(icon: Icon(Icons.storefront_outlined), label: 'حسابي'),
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

  Widget _accountBody(bool isDark) => ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(18, 18, 18, 28),
        children: [
          if (_error != null) _errorBanner(),
          Card(
            elevation: 0,
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                CircleAvatar(radius: 38, backgroundColor: AppColors.infoBg, child: const Icon(Icons.storefront_outlined, color: AppColors.info, size: 34)),
                const SizedBox(height: 12),
                Text(_draft?.commercialRegistryData?.businessName?.isNotEmpty == true ? _draft!.commercialRegistryData!.businessName! : 'اسم المنشأة غير مسجل', textAlign: TextAlign.center, style: AppTypography.cairo(fontSize: 18, fontWeight: FontWeight.w800)),
                const SizedBox(height: 5),
                Text(_draft?.fullName.isNotEmpty == true ? 'صاحب الحساب: ${_draft!.fullName}' : 'صاحب الحساب غير مسجل', textAlign: TextAlign.center, style: AppTypography.cairo(fontSize: 13, color: Theme.of(context).colorScheme.onSurfaceVariant)),
                const SizedBox(height: 8),
                Center(child: Chip(avatar: Icon(_verification?.isApproved == true ? Icons.verified_rounded : Icons.info_outline, color: _statusColor, size: 18), label: Text(_statusText, style: AppTypography.cairo(fontWeight: FontWeight.w700)), side: BorderSide(color: _statusColor.withValues(alpha: .35)))),
                const SizedBox(height: 8),
                Text('معرّف الملف: ${_profile?.profileId ?? '—'}', textAlign: TextAlign.center, textDirection: TextDirection.ltr, style: AppTypography.cairo(fontSize: 11, color: Theme.of(context).colorScheme.onSurfaceVariant)),
                const SizedBox(height: 14),
                OutlinedButton.icon(onPressed: _saving ? null : _editProfile, icon: const Icon(Icons.edit_outlined), label: Text(_saving ? 'جارٍ الحفظ…' : 'تعديل بيانات المنشأة', style: AppTypography.cairo(fontWeight: FontWeight.w700))),
              ]),
            ),
          ),
          if (_verification?.publicNotes?.trim().isNotEmpty == true) ...[
            const SizedBox(height: 12),
            _note(_verification!.publicNotes!),
          ],
          const SizedBox(height: 16),
          _section('السجل التجاري', [
            _dataRow('رقم السجل', _draft?.commercialRegistryData?.registrationNumber),
            _dataRow('الشكل القانوني', _draft?.commercialRegistryData?.legalForm),
            _dataRow('النشاط التجاري', _draft?.commercialRegistryData?.businessActivity),
            _dataRow('جهة الإصدار', _draft?.commercialRegistryData?.issuingOffice),
            _dataRow('تاريخ الإصدار', _draft?.commercialRegistryData?.registrationDate),
            _dataRow('تاريخ الانتهاء أو التجديد', _draft?.commercialRegistryData?.renewalOrExpiryDate),
            _dataRow('العنوان المسجل', _draft?.commercialRegistryData?.registeredAddress),
            if (_draft?.commercialRegistryData == null)
              Text('لم تُضف بيانات السجل التجاري بعد.', style: AppTypography.cairo(color: Theme.of(context).colorScheme.onSurfaceVariant)),
            Align(alignment: Alignment.centerLeft, child: TextButton.icon(onPressed: widget.onVerification, icon: const Icon(Icons.badge_outlined), label: Text('إدارة التوثيق التجاري', style: AppTypography.cairo()))),
          ]),
          const SizedBox(height: 12),
          _section('الحساب', [
            _action(Icons.receipt_long_outlined, 'طلباتي', widget.onOrders),
            _action(Icons.inventory_2_outlined, 'حمولاتي', widget.onCargos),
            _action(Icons.map_outlined, 'الخريطة', widget.onMap),
            _action(Icons.account_balance_wallet_outlined, 'المحفظة', widget.onWallet),
            _action(Icons.settings_outlined, 'الإعدادات', widget.onSettings),
            _action(Icons.support_agent_outlined, 'الدعم والمساعدة', widget.onSupport),
            _action(Icons.description_outlined, 'الشروط والأحكام', widget.onTerms),
          ]),
          const SizedBox(height: 12),
          OutlinedButton.icon(onPressed: _logout, icon: const Icon(Icons.logout_rounded, color: AppColors.errorText), label: Text('تسجيل الخروج', style: AppTypography.cairo(color: AppColors.errorText, fontWeight: FontWeight.w700))),
        ],
      );

  Widget _section(String title, List<Widget> children) => Card(
        elevation: 0,
        child: Padding(padding: const EdgeInsets.all(16), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [Text(title, style: AppTypography.cairo(fontSize: 15, fontWeight: FontWeight.w800)), const Divider(height: 20), ...children])),
      );

  Widget _dataRow(String title, String? value) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 5),
        child: Row(children: [Expanded(child: Text(title, style: AppTypography.cairo(fontSize: 13, color: Theme.of(context).colorScheme.onSurfaceVariant)),), const SizedBox(width: 8), Flexible(child: Text(value?.isNotEmpty == true ? value! : '—', style: AppTypography.cairo(fontSize: 13, fontWeight: FontWeight.w700), textAlign: TextAlign.left))]),
      );

  Widget _action(IconData icon, String title, VoidCallback? onTap) => ListTile(contentPadding: EdgeInsets.zero, leading: Icon(icon, color: AppColors.info), title: Text(title, style: AppTypography.cairo(fontSize: 13, fontWeight: FontWeight.w700)), trailing: const Icon(Icons.chevron_left_rounded), onTap: onTap);

  Widget _note(String text) => Container(padding: const EdgeInsets.all(14), decoration: BoxDecoration(color: AppColors.goldLighter, borderRadius: BorderRadius.circular(12)), child: Text(text, style: AppTypography.cairo(fontSize: 13, fontWeight: FontWeight.w600)));

  Widget _errorBanner() => Container(margin: const EdgeInsets.only(bottom: 12), padding: const EdgeInsets.all(12), decoration: BoxDecoration(color: AppColors.errorBg, borderRadius: BorderRadius.circular(12)), child: Text(_error!, style: AppTypography.cairo(color: AppColors.errorText)));
}
