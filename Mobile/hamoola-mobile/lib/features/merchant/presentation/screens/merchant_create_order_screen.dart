import 'package:material_ui/material_ui.dart';
import 'package:flutter_application/core/theme/app_typography.dart';

import '../../../../core/constants/app_strings.dart';
import '../../../../core/responsive/breakpoints.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/centered_error_overlay.dart';
import '../../domain/models/cargo_card_item.dart';
import '../../domain/models/merchant_simulation_store.dart';
import '../../domain/models/transport_order_draft.dart';
import 'merchant_create_cargo_screen.dart';

/// Screen representing the single continuous scrollable Transport Order Creation form
/// Strictly titled «إضافة طلب» matching the Hamoola application specifications and approved design.
class MerchantCreateOrderScreen extends StatefulWidget {
  final VoidCallback? onBack;
  final VoidCallback? onAddNewCargo;
  final VoidCallback? onSelectDriver;
  final ValueChanged<TransportOrderDraft>? onSubmitOrder;
  final VoidCallback? onOrderPublishedHome;
  final VoidCallback? onOrderPublishedOffers;
  final DriverProfile? initialDriver;
  final CargoCardItem? initialCargo;

  const MerchantCreateOrderScreen({
    super.key,
    this.onBack,
    this.onAddNewCargo,
    this.onSelectDriver,
    this.onSubmitOrder,
    this.onOrderPublishedHome,
    this.onOrderPublishedOffers,
    this.initialDriver,
    this.initialCargo,
  });

  @override
  State<MerchantCreateOrderScreen> createState() =>
      _MerchantCreateOrderScreenState();
}

class _MerchantCreateOrderScreenState extends State<MerchantCreateOrderScreen> {
  final _formKey = GlobalKey<FormState>();
  final _scrollController = ScrollController();

  // Section 1: Locations
  late final TextEditingController _originCityController;
  late final TextEditingController _destCityController;
  late final TextEditingController _originDetailAddressController;
  late final TextEditingController _destDetailAddressController;
  double? _originLat;
  double? _originLng;
  double? _destLat;
  double? _destLng;

  String get _originCity => _originCityController.text.trim();
  String get _destCity => _destCityController.text.trim();

  // Section 2: Cargo selection
  late List<CargoCardItem> _availableCargos;
  CargoCardItem? _selectedCargo;
  String? _cargoError;

  // Section 3: Requirements
  String _vehicleType = 'HeavyTruck';
  final _loadingDateController = TextEditingController();
  String? _loadingTime;
  ScheduleFlexibility _flexibility = ScheduleFlexibility.plusMinus6Hours;

  // Section 4: Budget
  final _minBudgetController = TextEditingController();
  final _maxBudgetController = TextEditingController();
  static const String _budgetCurrency = 'ريال سعودي';
  String? _budgetError;

  // Section 5: Notes (Optional, with 0/500 char limit & NO contact fields)
  final _notesController = TextEditingController();
  static const int _maxNotesLength = 500;

  // Validation feedback
  String? _generalValidationError;

  static const Map<String, String> _vehicleTypes =
      TransportOrderDraft.vehicleTypeLabels;

  static const List<String> _loadingTimes = [
    '08:00 صباحاً',
    '12:00 ظهراً',
    '04:00 عصراً',
    '08:00 مساءً',
  ];

  @override
  void initState() {
    super.initState();
    _originCityController = TextEditingController();
    _destCityController = TextEditingController();
    _originDetailAddressController = TextEditingController();
    _destDetailAddressController = TextEditingController();

    final storeCargos = MerchantSimulationStore.instance.cargos;
    _availableCargos = List.from(storeCargos);

    if (widget.initialCargo != null) {
      final existingIndex = _availableCargos.indexWhere(
        (c) => c.id == widget.initialCargo!.id,
      );
      if (existingIndex >= 0) {
        _selectedCargo = _availableCargos[existingIndex];
      } else {
        _availableCargos.insert(0, widget.initialCargo!);
        _selectedCargo = widget.initialCargo;
      }
    } else {
      _selectedCargo = _availableCargos.isNotEmpty
          ? _availableCargos.first
          : null;
    }

    _notesController.addListener(() {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _originCityController.dispose();
    _destCityController.dispose();
    _originDetailAddressController.dispose();
    _destDetailAddressController.dispose();
    _loadingDateController.dispose();
    _minBudgetController.dispose();
    _maxBudgetController.dispose();
    _notesController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  // --- Add Cargo Flow (Preserves all entered data) ---
  Future<void> _openAddCargoFlow() async {
    final result = await Navigator.of(context).push<CargoCardItem>(
      MaterialPageRoute(
        builder: (_) => MerchantCreateCargoScreen(
          onBack: () => Navigator.of(context).pop(),
          onSubmitCargo: (cargo) {
            Navigator.of(context).pop(cargo);
          },
        ),
      ),
    );

    if (result != null && mounted) {
      setState(() {
        if (!_availableCargos.any((c) => c.id == result.id)) {
          _availableCargos.insert(0, result);
        }
        _selectedCargo = result;
        _cargoError = null;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'تمت إضافة الحمولة بنجاح: ${result.name} وتم تحديدها للطلب',
          ),
          duration: const Duration(seconds: 2),
        ),
      );
    }
  }

  // --- Validation ---
  bool _validateForm() {
    String? error;
    String? cargoErr;
    String? budgetErr;

    if (_selectedCargo == null) {
      cargoErr = 'يرجى اختيار الحمولة المطلوب نقلها أو إضافة حمولة جديدة.';
      error = cargoErr;
    }

    if (_originCity.isEmpty ||
        _destCity.isEmpty ||
        _originDetailAddressController.text.trim().isEmpty ||
        _destDetailAddressController.text.trim().isEmpty) {
      error ??= 'أدخل مدينة وعنوان التحميل والتسليم.';
    }

    if (_loadingDateController.text.trim().isEmpty || _loadingTime == null) {
      error ??= 'حدد موعد التحميل.';
    }

    final minBudget = double.tryParse(
      _minBudgetController.text.replaceAll(',', ''),
    );
    final maxBudget = double.tryParse(
      _maxBudgetController.text.replaceAll(',', ''),
    );

    if (minBudget != null && maxBudget != null && minBudget > maxBudget) {
      budgetErr = 'الحد الأدنى للميزانية لا يمكن أن يتجاوز الحد الأعلى.';
      error = budgetErr;
    }

    setState(() {
      _cargoError = cargoErr;
      _budgetError = budgetErr;
      _generalValidationError = error;
    });

    return error == null;
  }

  // --- Button 1: Save Draft ---
  void _handleSaveDraft() {
    final minBudgetText = _minBudgetController.text.trim();
    final maxBudgetText = _maxBudgetController.text.trim();
    final double? budgetVal = double.tryParse(
      minBudgetText.replaceAll(',', ''),
    );

    final draftOrder = MerchantSimulationStore.instance.createDraftOrder(
      cargo: _selectedCargo,
      originCity: _originCity,
      destinationCity: _destCity,
      originAddressDetail: _originDetailAddressController.text.trim(),
      destAddressDetail: _destDetailAddressController.text.trim(),
      vehicleType: _vehicleType,
      loadingDate: _loadingDateController.text.trim(),
      loadingTime: _loadingTime ?? '',
      flexibility: _flexibility.name,
      minBudget: minBudgetText,
      maxBudget: maxBudgetText,
      expectedPrice: budgetVal,
      notes: _notesController.text.trim(),
    );

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          'تم حفظ مسودة الطلب بنجاح برقم: ${draftOrder.id} في شاشة طلباتي',
        ),
        duration: const Duration(seconds: 3),
        action: SnackBarAction(
          label: 'عرض المسودات',
          onPressed: () => widget.onOrderPublishedOffers?.call(),
        ),
      ),
    );

    widget.onSubmitOrder?.call(
      TransportOrderDraft(
        originCity: _originCity,
        destCity: _destCity,
        originAddressDetail: _originDetailAddressController.text.trim(),
        destAddressDetail: _destDetailAddressController.text.trim(),
        originLatitude: _originLat,
        originLongitude: _originLng,
        destLatitude: _destLat,
        destLongitude: _destLng,
        cargo: _selectedCargo,
        vehicleType: _vehicleType,
        loadingDate: _loadingDateController.text.trim(),
        loadingTime: _loadingTime ?? '',
        flexibility: _flexibility,
        minBudget: minBudgetText,
        maxBudget: maxBudgetText,
        isBudgetNegotiable: false,
        target: PublishTarget.allDrivers,
        notes: _notesController.text.trim(),
      ),
    );
  }

  // Publishing remains unavailable until the backend workflow is connected.
  void _handlePublishOrder() {
    if (!_validateForm()) {
      CenteredErrorOverlay.showMissingFields(context);
      _scrollController.animateTo(
        0,
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeOut,
      );
      return;
    }

    ScaffoldMessenger.of(
      context,
    ).showSnackBar(const SnackBar(content: Text('نشر الطلب غير متاح حالياً')));
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(
        backgroundColor: isDark
            ? AppColors.navyDark
            : AppColors.backgroundLight,
        body: SafeArea(
          bottom: false,
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(
                maxWidth: AppBreakpoints.compactMax,
              ),
              child: Column(
                children: [
                  // 1. Strict Screen Header: «إضافة طلب»
                  _buildHeader(isDark),

                  // 2. Single Continuous Scrollable Form
                  Expanded(
                    child: SingleChildScrollView(
                      controller: _scrollController,
                      physics: const BouncingScrollPhysics(),
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                      child: Form(
                        key: _formKey,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            // Inline Validation Banner
                            if (_generalValidationError != null) ...[
                              _buildValidationBanner(_generalValidationError!),
                              const SizedBox(height: 12),
                            ],

                            // Card 1: مواقع النقل
                            _buildLocationsCard(isDark),
                            const SizedBox(height: 14),

                            // Card 2: الحمولة المطلوب نقلها
                            _buildCargoCard(isDark),
                            const SizedBox(height: 14),

                            // Card 3: متطلبات النقل
                            _buildRequirementsCard(isDark),
                            const SizedBox(height: 14),

                            // Card 4: الميزانية المتوقعة (اختياري)
                            _buildBudgetCard(isDark),
                            const SizedBox(height: 14),

                            // Card 5: ملاحظات إضافية (اختياري)
                            _buildNotesCard(isDark),
                            const SizedBox(height: 20),
                          ],
                        ),
                      ),
                    ),
                  ),

                  // 3. Bottom Sticky Action Bar matching Image 2
                  _buildBottomActionButtons(isDark),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  // --- Strict Header ---
  Widget _buildHeader(bool isDark) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: isDark ? AppColors.navyDark : Colors.white,
        border: Border(
          bottom: BorderSide(
            color: isDark
                ? Colors.white.withValues(alpha: 0.08)
                : AppColors.borderLight,
          ),
        ),
      ),
      child: Row(
        children: [
          IconButton(
            icon: const Icon(Icons.arrow_forward_ios_rounded, size: 20),
            color: isDark
                ? AppColors.textWhite
                : Theme.of(context).colorScheme.onSurface,
            onPressed: widget.onBack,
            tooltip: AppStrings.back,
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  AppStrings.createOrderTitle, // Strict: «إضافة طلب»
                  style: AppTypography.cairo(
                    fontSize: 16.5,
                    fontWeight: FontWeight.w800,
                    color: isDark
                        ? AppColors.textWhite
                        : Theme.of(context).colorScheme.onSurface,
                  ),
                ),
                Text(
                  AppStrings.createOrderSubtitle,
                  style: AppTypography.cairo(
                    fontSize: 11.5,
                    color: isDark
                        ? Theme.of(context).colorScheme.onSurfaceVariant
                        : Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
                ),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.all(7),
            decoration: BoxDecoration(
              color: AppColors.primaryGold.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(10),
            ),
            child: const Icon(
              Icons.note_add_rounded,
              color: AppColors.primaryGold,
              size: 20,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildValidationBanner(String message) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: AppColors.error.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.error.withValues(alpha: 0.3)),
      ),
      child: Row(
        children: [
          const Icon(
            Icons.error_outline_rounded,
            size: 20,
            color: AppColors.error,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              message,
              style: AppTypography.cairo(
                fontSize: 12.5,
                fontWeight: FontWeight.w700,
                color: AppColors.error,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCardContainer({
    required String title,
    required String subtitle,
    required int stepNumber,
    required IconData icon,
    required Widget child,
    required bool isDark,
  }) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: isDark ? AppColors.navyMedium : Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: isDark
              ? Colors.white.withValues(alpha: 0.08)
              : AppColors.borderLight,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.02),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              Icon(icon, size: 20, color: AppColors.info),
              const SizedBox(width: 8),
              Expanded(
                child: Row(
                  children: [
                    Text(
                      '$stepNumber. $title',
                      style: AppTypography.cairo(
                        fontSize: 14.5,
                        fontWeight: FontWeight.w800,
                        color: isDark
                            ? AppColors.textWhite
                            : Theme.of(context).colorScheme.onSurface,
                      ),
                    ),
                    if (subtitle.isNotEmpty) ...[
                      const SizedBox(width: 6),
                      Expanded(
                        child: Text(
                          subtitle,
                          style: AppTypography.cairo(
                            fontSize: 11,
                            fontWeight: FontWeight.w500,
                            color: isDark
                                ? Theme.of(context).colorScheme.onSurfaceVariant
                                : Theme.of(
                                    context,
                                  ).colorScheme.onSurfaceVariant,
                          ),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          child,
        ],
      ),
    );
  }

  // =========================================================================
  // CARD 1: مواقع النقل
  // =========================================================================
  Widget _buildLocationsCard(bool isDark) {
    return _buildCardContainer(
      title: 'مواقع النقل',
      subtitle: 'أدخل المدينة والعنوان بالتفصيل',
      stepNumber: 1,
      icon: Icons.location_on_rounded,
      isDark: isDark,
      child: Column(
        children: [
          _buildLocationInputField(
            label: 'موقع التحميل',
            cityController: _originCityController,
            detailController: _originDetailAddressController,
            isOrigin: true,
            isDark: isDark,
          ),
          const SizedBox(height: 12),
          _buildLocationInputField(
            label: 'موقع التسليم',
            cityController: _destCityController,
            detailController: _destDetailAddressController,
            isOrigin: false,
            isDark: isDark,
          ),
        ],
      ),
    );
  }

  Widget _buildLocationInputField({
    required String label,
    required TextEditingController cityController,
    required TextEditingController detailController,
    required bool isOrigin,
    required bool isDark,
  }) {
    final accentColor = isOrigin ? AppColors.success : AppColors.primaryGold;
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: isDark ? const Color(0x660F172A) : AppColors.backgroundLight,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: isDark
              ? Colors.white.withValues(alpha: 0.08)
              : AppColors.borderLight,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 8,
                height: 8,
                decoration: BoxDecoration(
                  color: accentColor,
                  shape: BoxShape.circle,
                ),
              ),
              const SizedBox(width: 8),
              Text(
                label,
                style: AppTypography.cairo(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          TextField(
            controller: cityController,
            textInputAction: TextInputAction.next,
            decoration: const InputDecoration(
              labelText: 'المدينة',
              hintText: 'اكتب اسم المدينة',
            ),
          ),
          const SizedBox(height: 8),
          TextField(
            controller: detailController,
            minLines: 2,
            maxLines: 3,
            decoration: const InputDecoration(
              labelText: 'العنوان بالتفصيل',
              hintText: 'اكتب عنوان الموقع أو أقرب معلم',
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCargoCard(bool isDark) {
    return _buildCardContainer(
      title: 'الحمولة المطلوب نقلها',
      subtitle: 'اختر حمولة من حمولاتك المسجلة أو أضف حمولة جديدة',
      stepNumber: 2,
      icon: Icons.inventory_2_rounded,
      isDark: isDark,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Cargo Dropdown with (+) Add Cargo Button
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                      decoration: BoxDecoration(
                        color: isDark ? AppColors.navyMedium : Colors.white,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(
                          color: _cargoError != null
                              ? AppColors.error
                              : (isDark
                                    ? Colors.white12
                                    : AppColors.borderLight),
                        ),
                      ),
                      child: DropdownButtonHideUnderline(
                        child: DropdownButton<CargoCardItem>(
                          isExpanded: true,
                          value: _selectedCargo,
                          hint: Text(
                            'اختر الحمولة',
                            style: AppTypography.cairo(
                              fontSize: 13,
                              color: isDark
                                  ? Theme.of(
                                      context,
                                    ).colorScheme.onSurfaceVariant
                                  : Theme.of(
                                      context,
                                    ).colorScheme.onSurfaceVariant,
                            ),
                          ),
                          dropdownColor: isDark
                              ? AppColors.navyMedium
                              : Colors.white,
                          style: AppTypography.cairo(
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                            color: isDark
                                ? AppColors.textWhite
                                : Theme.of(context).colorScheme.onSurface,
                          ),
                          items: _availableCargos.map((cargo) {
                            return DropdownMenuItem(
                              value: cargo,
                              child: Text('${cargo.name} — ${cargo.weight}'),
                            );
                          }).toList(),
                          onChanged: (val) {
                            setState(() {
                              _selectedCargo = val;
                              _cargoError = null;
                            });
                          },
                        ),
                      ),
                    ),
                    if (_cargoError != null) ...[
                      const SizedBox(height: 4),
                      Text(
                        _cargoError!,
                        style: AppTypography.cairo(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: AppColors.error,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(width: 8),

              // Button (+) إضافة حمولة
              Tooltip(
                message: 'إضافة حمولة',
                child: Material(
                  color: Colors.transparent,
                  child: InkWell(
                    onTap: _openAddCargoFlow,
                    borderRadius: BorderRadius.circular(10),
                    child: Container(
                      height: 48,
                      padding: const EdgeInsets.symmetric(horizontal: 10),
                      decoration: BoxDecoration(
                        color: AppColors.primaryGold.withValues(alpha: 0.15),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(
                          color: AppColors.primaryGold.withValues(alpha: 0.4),
                        ),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            Icons.add_rounded,
                            size: 20,
                            color: AppColors.primaryGold,
                          ),
                          const SizedBox(width: 4),
                          Text(
                            'إضافة حمولة',
                            style: AppTypography.cairo(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w800,
                              color: AppColors.primaryGold,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Rich Preview of Selected Cargo
          if (_selectedCargo != null) ...[
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: isDark
                    ? const Color(0x660F172A)
                    : AppColors.backgroundLight,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: isDark
                      ? Colors.white.withValues(alpha: 0.08)
                      : AppColors.borderLight,
                ),
              ),
              child: Row(
                children: [
                  ClipRRect(
                    borderRadius: BorderRadius.circular(10),
                    child: Container(
                      width: 56,
                      height: 56,
                      color: isDark ? AppColors.navyMedium : Colors.white,
                      child: _selectedCargo!.imageAsset != null
                          ? Image.asset(
                              _selectedCargo!.imageAsset!,
                              fit: BoxFit.cover,
                              errorBuilder: (context, error, stackTrace) =>
                                  const Icon(
                                    Icons.inventory_2_rounded,
                                    color: AppColors.primaryGold,
                                    size: 28,
                                  ),
                            )
                          : const Icon(
                              Icons.inventory_2_rounded,
                              color: AppColors.primaryGold,
                              size: 28,
                            ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          _selectedCargo!.name,
                          style: AppTypography.cairo(
                            fontSize: 13.5,
                            fontWeight: FontWeight.w800,
                            color: isDark
                                ? AppColors.textWhite
                                : Theme.of(context).colorScheme.onSurface,
                          ),
                        ),
                        Text(
                          '${_selectedCargo!.category} • ${_selectedCargo!.packagingType}',
                          style: AppTypography.cairo(
                            fontSize: 11,
                            color: isDark
                                ? Theme.of(context).colorScheme.onSurfaceVariant
                                : Theme.of(
                                    context,
                                  ).colorScheme.onSurfaceVariant,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 6,
                                vertical: 1,
                              ),
                              decoration: BoxDecoration(
                                color: AppColors.primaryGold.withValues(
                                  alpha: 0.15,
                                ),
                                borderRadius: BorderRadius.circular(6),
                              ),
                              child: Text(
                                _selectedCargo!.weight,
                                style: AppTypography.cairo(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.primaryGold,
                                ),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Text(
                              _selectedCargo!.quantity,
                              style: AppTypography.cairo(
                                fontSize: 11,
                                color: isDark
                                    ? Theme.of(
                                        context,
                                      ).colorScheme.onSurfaceVariant
                                    : Theme.of(
                                        context,
                                      ).colorScheme.onSurfaceVariant,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ] else ...[
            // Empty State
            Container(
              padding: const EdgeInsets.symmetric(vertical: 18, horizontal: 16),
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: isDark
                    ? const Color(0x330F172A)
                    : AppColors.backgroundLight,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(
                  style: BorderStyle.solid,
                  color: isDark ? Colors.white10 : AppColors.borderLight,
                ),
              ),
              child: Column(
                children: [
                  Icon(Icons.inventory_2_outlined, size: 28, color: null),
                  const SizedBox(height: 6),
                  Text(
                    'لم تقم بتحديد أي حمولة لهذا الطلب بعد',
                    style: AppTypography.cairo(
                      fontSize: 12,
                      color: isDark
                          ? Theme.of(context).colorScheme.onSurfaceVariant
                          : Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  // =========================================================================
  // CARD 3: متطلبات النقل
  // =========================================================================
  Widget _buildRequirementsCard(bool isDark) {
    return _buildCardContainer(
      title: 'متطلبات النقل',
      subtitle: 'حدد نوع المركبة وموعد التحميل المناسب',
      stepNumber: 3,
      icon: Icons.local_shipping_rounded,
      isDark: isDark,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              // Vehicle Type Dropdown
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'نوع المركبة المطلوبة *',
                      style: AppTypography.cairo(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        color: isDark
                            ? AppColors.textWhite
                            : Theme.of(context).colorScheme.onSurface,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10),
                      decoration: BoxDecoration(
                        color: isDark ? AppColors.navyMedium : Colors.white,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(
                          color: isDark
                              ? Colors.white12
                              : AppColors.borderLight,
                        ),
                      ),
                      child: DropdownButtonHideUnderline(
                        child: DropdownButton<String>(
                          value: _vehicleType,
                          isExpanded: true,
                          dropdownColor: isDark
                              ? AppColors.navyMedium
                              : Colors.white,
                          style: AppTypography.cairo(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            color: isDark
                                ? AppColors.textWhite
                                : Theme.of(context).colorScheme.onSurface,
                          ),
                          items: _vehicleTypes.entries.map((entry) {
                            return DropdownMenuItem(
                              value: entry.key,
                              child: Text(entry.value),
                            );
                          }).toList(),
                          onChanged: (val) {
                            if (val != null) setState(() => _vehicleType = val);
                          },
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 10),

              // Loading Date Picker Field
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'تاريخ التحميل *',
                      style: AppTypography.cairo(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        color: isDark
                            ? AppColors.textWhite
                            : Theme.of(context).colorScheme.onSurface,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10),
                      decoration: BoxDecoration(
                        color: isDark ? AppColors.navyMedium : Colors.white,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(
                          color: isDark
                              ? Colors.white12
                              : AppColors.borderLight,
                        ),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: _loadingDateController,
                              style: AppTypography.cairo(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w700,
                                color: isDark
                                    ? AppColors.textWhite
                                    : Theme.of(context).colorScheme.onSurface,
                              ),
                              decoration: const InputDecoration(
                                isDense: true,
                                border: InputBorder.none,
                                contentPadding: EdgeInsets.symmetric(
                                  vertical: 8,
                                ),
                              ),
                            ),
                          ),
                          InkWell(
                            onTap: () async {
                              final picked = await showDatePicker(
                                context: context,
                                initialDate: DateTime.now(),
                                firstDate: DateTime.now(),
                                lastDate: DateTime.now().add(
                                  const Duration(days: 90),
                                ),
                              );
                              if (picked != null) {
                                setState(() {
                                  _loadingDateController.text =
                                      '${picked.year}/${picked.month.toString().padLeft(2, '0')}/${picked.day.toString().padLeft(2, '0')}';
                                });
                              }
                            },
                            child: const Icon(
                              Icons.calendar_today_rounded,
                              size: 16,
                              color: AppColors.info,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Loading Time & Flexibility Row
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Preferred Time Dropdown
              Expanded(
                flex: 4,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'وقت التحميل المفضل *',
                      style: AppTypography.cairo(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        color: isDark
                            ? AppColors.textWhite
                            : Theme.of(context).colorScheme.onSurface,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10),
                      decoration: BoxDecoration(
                        color: isDark ? AppColors.navyMedium : Colors.white,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(
                          color: isDark
                              ? Colors.white12
                              : AppColors.borderLight,
                        ),
                      ),
                      child: DropdownButtonHideUnderline(
                        child: DropdownButton<String>(
                          value: _loadingTime,
                          isExpanded: true,
                          dropdownColor: isDark
                              ? AppColors.navyMedium
                              : Colors.white,
                          style: AppTypography.cairo(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: isDark
                                ? AppColors.textWhite
                                : Theme.of(context).colorScheme.onSurface,
                          ),
                          items: _loadingTimes.map((t) {
                            return DropdownMenuItem(value: t, child: Text(t));
                          }).toList(),
                          onChanged: (val) {
                            if (val != null) setState(() => _loadingTime = val);
                          },
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 10),

              // Schedule Flexibility Pills
              Expanded(
                flex: 6,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'مرونة وقت التحميل *',
                      style: AppTypography.cairo(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        color: isDark
                            ? AppColors.textWhite
                            : Theme.of(context).colorScheme.onSurface,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Row(
                      children: [
                        Expanded(
                          child: _buildFlexibilityChip(
                            label: 'دقيق في الوقت',
                            flex: ScheduleFlexibility.exact,
                            isDark: isDark,
                          ),
                        ),
                        const SizedBox(width: 4),
                        Expanded(
                          child: _buildFlexibilityChip(
                            label: '± 6 ساعات',
                            flex: ScheduleFlexibility.plusMinus6Hours,
                            isDark: isDark,
                          ),
                        ),
                        const SizedBox(width: 4),
                        Expanded(
                          child: _buildFlexibilityChip(
                            label: '± 12 ساعة',
                            flex: ScheduleFlexibility.plusMinus12Hours,
                            isDark: isDark,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildFlexibilityChip({
    required String label,
    required ScheduleFlexibility flex,
    required bool isDark,
  }) {
    final isSelected = _flexibility == flex;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: () => setState(() => _flexibility = flex),
        borderRadius: BorderRadius.circular(8),
        child: Container(
          height: 38,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: isSelected
                ? (isDark
                      ? AppColors.brandOrangeSoftShadow
                      : AppColors.goldLight)
                : (isDark ? AppColors.navyMedium : AppColors.statusNeutralBg),
            borderRadius: BorderRadius.circular(8),
            border: Border.all(
              color: isSelected
                  ? AppColors.primaryGold
                  : (isDark ? Colors.white10 : AppColors.borderLight),
              width: isSelected ? 1.5 : 1.0,
            ),
          ),
          child: Text(
            label,
            textAlign: TextAlign.center,
            style: AppTypography.cairo(
              fontSize: 10,
              fontWeight: isSelected ? FontWeight.w800 : FontWeight.w600,
              color: isSelected
                  ? AppColors.brandOrangeText
                  : (isDark
                        ? AppColors.textWhite
                        : Theme.of(context).colorScheme.onSurface),
            ),
          ),
        ),
      ),
    );
  }

  // =========================================================================
  // CARD 4: الميزانية المتوقعة (اختياري)
  // =========================================================================
  Widget _buildBudgetCard(bool isDark) {
    return _buildCardContainer(
      title: 'الميزانية المتوقعة (اختياري)',
      subtitle: 'حدد نطاق الميزانية المتوقع لعرض الطلب',
      stepNumber: 4,
      icon: Icons.account_balance_wallet_rounded,
      isDark: isDark,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              // Min Budget
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'الحد الأدنى المتوقع',
                      style: AppTypography.cairo(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        color: isDark
                            ? AppColors.textWhite
                            : Theme.of(context).colorScheme.onSurface,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Container(
                      height: 42,
                      padding: const EdgeInsets.symmetric(horizontal: 10),
                      decoration: BoxDecoration(
                        color: isDark ? AppColors.navyMedium : Colors.white,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(
                          color: _budgetError != null
                              ? AppColors.error
                              : (isDark
                                    ? Colors.white12
                                    : AppColors.borderLight),
                        ),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: _minBudgetController,
                              keyboardType: TextInputType.number,
                              textDirection: TextDirection.ltr,
                              textAlign: TextAlign.left,
                              style: AppTypography.cairo(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w700,
                                color: isDark
                                    ? AppColors.textWhite
                                    : Theme.of(context).colorScheme.onSurface,
                              ),
                              decoration: const InputDecoration(
                                isDense: true,
                                border: InputBorder.none,
                              ),
                            ),
                          ),
                          const SizedBox(width: 4),
                          Text(
                            _budgetCurrency,
                            style: AppTypography.cairo(
                              fontSize: 10,
                              fontWeight: FontWeight.w600,
                              color: isDark
                                  ? Theme.of(
                                      context,
                                    ).colorScheme.onSurfaceVariant
                                  : Theme.of(
                                      context,
                                    ).colorScheme.onSurfaceVariant,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 10),

              // Max Budget
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'الحد الأعلى المتوقع',
                      style: AppTypography.cairo(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        color: isDark
                            ? AppColors.textWhite
                            : Theme.of(context).colorScheme.onSurface,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Container(
                      height: 42,
                      padding: const EdgeInsets.symmetric(horizontal: 10),
                      decoration: BoxDecoration(
                        color: isDark ? AppColors.navyMedium : Colors.white,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(
                          color: _budgetError != null
                              ? AppColors.error
                              : (isDark
                                    ? Colors.white12
                                    : AppColors.borderLight),
                        ),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: _maxBudgetController,
                              keyboardType: TextInputType.number,
                              textDirection: TextDirection.ltr,
                              textAlign: TextAlign.left,
                              style: AppTypography.cairo(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w700,
                                color: isDark
                                    ? AppColors.textWhite
                                    : Theme.of(context).colorScheme.onSurface,
                              ),
                              decoration: const InputDecoration(
                                isDense: true,
                                border: InputBorder.none,
                              ),
                            ),
                          ),
                          const SizedBox(width: 4),
                          Text(
                            _budgetCurrency,
                            style: AppTypography.cairo(
                              fontSize: 10,
                              fontWeight: FontWeight.w600,
                              color: isDark
                                  ? Theme.of(
                                      context,
                                    ).colorScheme.onSurfaceVariant
                                  : Theme.of(
                                      context,
                                    ).colorScheme.onSurfaceVariant,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),

          if (_budgetError != null) ...[
            const SizedBox(height: 6),
            Text(
              _budgetError!,
              style: AppTypography.cairo(
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: AppColors.error,
              ),
            ),
          ],

          const SizedBox(height: 10),
          // Info Note
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: isDark ? const Color(0x330284C7) : AppColors.infoBg,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(
                  Icons.info_outline_rounded,
                  size: 15,
                  color: AppColors.info,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'الميزانية المتوقعة تساعد في الحصول على عروض مناسبة، والسعر النهائي سيكون ضمن العروض المقدمة من السائقين أو مكاتب النقل.',
                    style: AppTypography.cairo(
                      fontSize: 11,
                      height: 1.45,
                      color: AppColors.infoDarkBorder,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // =========================================================================
  // CARD 5: ملاحظات إضافية (اختياري)
  // =========================================================================
  Widget _buildNotesCard(bool isDark) {
    final currentLength = _notesController.text.length;

    return _buildCardContainer(
      title: 'ملاحظات إضافية (اختياري)',
      subtitle: 'أضف أي متطلبات أو تعليمات خاصة بالنقل',
      stepNumber: 5,
      icon: Icons.edit_note_rounded,
      isDark: isDark,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: isDark ? AppColors.navyMedium : Colors.white,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: isDark ? Colors.white12 : AppColors.borderLight,
              ),
            ),
            child: Column(
              children: [
                TextField(
                  controller: _notesController,
                  maxLines: 4,
                  maxLength: _maxNotesLength,
                  style: AppTypography.cairo(
                    fontSize: 12.5,
                    color: isDark
                        ? AppColors.textWhite
                        : Theme.of(context).colorScheme.onSurface,
                  ),
                  decoration: InputDecoration(
                    border: InputBorder.none,
                    counterText: '',
                    hintText:
                        'مثال: يرجى التأكد من سلامة التغليف، واستخدام رافعة عند التحميل...',
                    hintStyle: AppTypography.cairo(
                      fontSize: 11.5,
                      color: isDark
                          ? Theme.of(context).colorScheme.onSurfaceVariant
                          : Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                  ),
                ),
                Align(
                  alignment: Alignment.centerLeft,
                  child: Text(
                    '$currentLength/$_maxNotesLength',
                    style: AppTypography.cairo(
                      fontSize: 10.5,
                      color: currentLength >= _maxNotesLength
                          ? AppColors.error
                          : (isDark
                                ? Theme.of(context).colorScheme.onSurfaceVariant
                                : Theme.of(
                                    context,
                                  ).colorScheme.onSurfaceVariant),
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),

          // Publishing is unavailable until the backend endpoint is connected.
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: isDark ? const Color(0x331E40AF) : AppColors.infoBg,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: isDark ? Colors.white10 : AppColors.infoBorder,
              ),
            ),
            child: Row(
              children: [
                const Icon(Icons.info_outline_rounded, color: AppColors.info),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'النشر غير متاح حالياً.',
                    style: AppTypography.cairo(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: AppColors.infoDarkBorder,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // =========================================================================
  // BOTTOM ACTION BUTTONS: حفظ الطلب (Draft) + نشر الطلب (Publish)
  // =========================================================================
  Widget _buildBottomActionButtons(bool isDark) {
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 20),
      decoration: BoxDecoration(
        color: isDark ? AppColors.navyDark : Colors.white,
        border: Border(
          top: BorderSide(
            color: isDark
                ? Colors.white.withValues(alpha: 0.08)
                : AppColors.borderLight,
          ),
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: isDark ? 0.3 : 0.04),
            blurRadius: 10,
            offset: const Offset(0, -3),
          ),
        ],
      ),
      child: Row(
        children: [
          // Button 1 (Right in RTL): حفظ الطلب (Dark button with subtitle)
          Expanded(
            child: Material(
              color: Colors.transparent,
              child: InkWell(
                onTap: _handleSaveDraft,
                borderRadius: BorderRadius.circular(14),
                child: Container(
                  height: 56,
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 6,
                  ),
                  decoration: BoxDecoration(
                    color: isDark ? AppColors.navyMedium : AppColors.navyDark,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(
                      color: isDark ? Colors.white12 : AppColors.slateMedium,
                    ),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.bookmark_border_rounded,
                        color: Colors.white,
                        size: 20,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'حفظ الطلب',
                              style: AppTypography.cairo(
                                fontSize: 13,
                                fontWeight: FontWeight.w800,
                                color: Colors.white,
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                            Text(
                              'سيتم حفظ الطلب في طلباتي',
                              style: AppTypography.cairo(
                                fontSize: 9.0,
                                color: Theme.of(
                                  context,
                                ).colorScheme.onSurfaceVariant,
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
          const SizedBox(width: 10),

          // Button 2 (Left in RTL): نشر الطلب (White / Primary outlined button matching Image 2)
          Expanded(
            child: Material(
              color: Colors.transparent,
              child: InkWell(
                onTap: _handlePublishOrder,
                borderRadius: BorderRadius.circular(14),
                child: Container(
                  height: 56,
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 6,
                  ),
                  decoration: BoxDecoration(
                    color: isDark ? AppColors.navyDark : Colors.white,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: AppColors.info, width: 1.5),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.send_rounded,
                        color: AppColors.info,
                        size: 18,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'نشر الطلب',
                              style: AppTypography.cairo(
                                fontSize: 13,
                                fontWeight: FontWeight.w800,
                                color: AppColors.info,
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                            Text(
                              'اختر الجهة التي تريد نشر الطلب لها',
                              style: AppTypography.cairo(
                                fontSize: 9.0,
                                color: isDark
                                    ? Theme.of(
                                        context,
                                      ).colorScheme.onSurfaceVariant
                                    : Theme.of(
                                        context,
                                      ).colorScheme.onSurfaceVariant,
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
