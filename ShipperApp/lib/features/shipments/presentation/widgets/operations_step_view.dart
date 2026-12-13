import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/shipments/domain/shipment_models.dart';
import 'package:shipper_app/features/shipments/presentation/controllers/create_shipment_controller.dart';
import 'package:shipper_app/features/shipments/presentation/widgets/shipment_l10n_mapper.dart';

/// Step 3 of the shipment creation wizard: Progressive truck specs, schedule, and pricing.
class OperationsStepView extends StatelessWidget {
  const OperationsStepView({
    super.key,
    required this.controller,
    required this.fieldKeys,
    this.showDeclaredCargoValue = true,
  });

  final CreateShipmentController controller;
  final Map<CreateShipmentValidationField, GlobalKey> fieldKeys;
  final bool showDeclaredCargoValue;

  Future<void> _pickDateTime(
    BuildContext context, {
    required String? initialIso,
    required ValueChanged<DateTime> onSelected,
  }) async {
    final initial = initialIso != null
        ? (DateTime.tryParse(initialIso) ?? DateTime.now())
        : DateTime.now().add(const Duration(hours: 4));

    final pickedDate = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime.now().subtract(const Duration(days: 1)),
      lastDate: DateTime.now().add(const Duration(days: 365)),
    );
    if (pickedDate == null || !context.mounted) return;

    final pickedTime = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(initial),
    );
    if (pickedTime == null) return;

    onSelected(
      DateTime(
        pickedDate.year,
        pickedDate.month,
        pickedDate.day,
        pickedTime.hour,
        pickedTime.minute,
      ),
    );
  }

  String _formatDateTime(BuildContext context, String? iso) {
    if (iso == null) return '—';
    final dt = DateTime.tryParse(iso);
    if (dt == null) return '—';
    final locale = Localizations.localeOf(context).languageCode;
    return DateFormat('yyyy/MM/dd · HH:mm', locale).format(dt);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final draft = controller.draft;
    final allowedBodies = ShipmentDraft.allowedBodiesForTruck(draft.truckType);
    final showTrailer = ShipmentDraft.showsTrailerDropdown(draft.truckType);
    final showBody = ShipmentDraft.showsMatchingBodyDropdown(draft.truckType);
    final showCustomVehicle =
        ShipmentDraft.showsCustomVehicleInput(draft.truckType);

    final truckError = ShipmentL10nMapper.validationErrorMessage(
      l10n,
      controller.errorFor(CreateShipmentValidationField.truckType),
    );
    final trailerError = ShipmentL10nMapper.validationErrorMessage(
      l10n,
      controller.errorFor(CreateShipmentValidationField.trailerOrBody),
    );
    final customVehicleError = ShipmentL10nMapper.validationErrorMessage(
      l10n,
      controller.errorFor(CreateShipmentValidationField.customVehicle),
    );
    final loadingDateError = ShipmentL10nMapper.validationErrorMessage(
      l10n,
      controller.errorFor(CreateShipmentValidationField.loadingDate),
    );
    final deliveryDateError = ShipmentL10nMapper.validationErrorMessage(
      l10n,
      controller.errorFor(CreateShipmentValidationField.deliveryDate),
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // 1. Required Truck Specifications Card
        _OperationsCard(
          title: l10n.screenCreateShipmentTruckSpecsTitle,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              DropdownButtonFormField<TruckTypeOption>(
                key: fieldKeys[CreateShipmentValidationField.truckType],
                initialValue: draft.truckType,
                isExpanded: true,
                decoration: InputDecoration(
                  labelText: l10n.screenCreateShipmentTruckTypeLabel,
                  errorText: truckError,
                ),
                items: TruckTypeOption.values
                    .map(
                      (truck) => DropdownMenuItem<TruckTypeOption>(
                        value: truck,
                        child: Text(
                          ShipmentL10nMapper.truckTypeLabel(l10n, truck),
                        ),
                      ),
                    )
                    .toList(),
                onChanged: (value) {
                  if (value != null) {
                    controller.setTruckType(value);
                  }
                },
              ),
              if (showTrailer || showBody) ...[
                const SizedBox(height: 12),
                DropdownButtonFormField<TrailerOrBodyOption>(
                  key: fieldKeys[CreateShipmentValidationField.trailerOrBody],
                  initialValue: allowedBodies.contains(draft.trailerOrBodyType)
                      ? draft.trailerOrBodyType
                      : null,
                  isExpanded: true,
                  decoration: InputDecoration(
                    labelText: showTrailer
                        ? l10n.screenCreateShipmentTrailerTypeLabel
                        : l10n.screenCreateShipmentBodyTypeLabel,
                    errorText: trailerError,
                  ),
                  items: allowedBodies
                      .map(
                        (body) => DropdownMenuItem<TrailerOrBodyOption>(
                          value: body,
                          child: Text(
                            ShipmentL10nMapper.trailerOrBodyLabel(l10n, body),
                          ),
                        ),
                      )
                      .toList(),
                  onChanged: (value) {
                    if (value != null) {
                      controller.setTrailerOrBody(value);
                    }
                  },
                ),
              ],
              if (showCustomVehicle) ...[
                const SizedBox(height: 12),
                TextField(
                  key: fieldKeys[CreateShipmentValidationField.customVehicle],
                  controller: controller.customVehicleController,
                  focusNode: controller.customVehicleFocusNode,
                  decoration: InputDecoration(
                    labelText: l10n.screenCreateShipmentCustomVehicleLabel,
                    hintText: l10n.screenCreateShipmentCustomVehicleHint,
                    errorText: customVehicleError,
                  ),
                ),
              ],
              const SizedBox(height: 12),
              InkWell(
                onTap: () => controller.toggleAllowAlternativeVehicle(
                  !draft.allowAlternativeVehicle,
                ),
                borderRadius: BorderRadius.circular(10),
                child: Padding(
                  padding: const EdgeInsetsDirectional.symmetric(vertical: 6),
                  child: Row(
                    children: [
                      Container(
                        width: 22,
                        height: 22,
                        decoration: BoxDecoration(
                          color: draft.allowAlternativeVehicle
                              ? ShipperColors.primary
                              : ShipperColors.surface,
                          borderRadius: BorderRadius.circular(6),
                          border: Border.all(
                            color: draft.allowAlternativeVehicle
                                ? ShipperColors.primary
                                : ShipperColors.borderDefault,
                            width: 1.5,
                          ),
                        ),
                        alignment: AlignmentDirectional.center,
                        child: draft.allowAlternativeVehicle
                            ? const AppIcon(
                                AppIconName.check,
                                size: AppIconSize.xs,
                                color: Colors.white,
                              )
                            : null,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          l10n.screenCreateShipmentAllowAltVehicle,
                          style: const TextStyle(
                            fontFamily: ShipperTheme.fontFamily,
                            fontSize: 13.5,
                            fontWeight: FontWeight.w600,
                            color: ShipperColors.textPrimary,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 2. Schedule & Delivery Card
        _OperationsCard(
          title: l10n.screenCreateShipmentScheduleTitle,
          child: LayoutBuilder(
            builder: (context, constraints) {
              final stackVertically = constraints.maxWidth < 330;
              final loadingTile = _DatePickerTile(
                key: fieldKeys[CreateShipmentValidationField.loadingDate],
                label: l10n.screenCreateShipmentLoadingDateLabel,
                value: _formatDateTime(context, draft.loadingDateTimeIso),
                errorText: loadingDateError,
                onTap: () => _pickDateTime(
                  context,
                  initialIso: draft.loadingDateTimeIso,
                  onSelected: controller.setLoadingDateTime,
                ),
              );
              final deliveryTile = _DatePickerTile(
                key: fieldKeys[CreateShipmentValidationField.deliveryDate],
                label: l10n.screenCreateShipmentDeliveryDateLabel,
                value: _formatDateTime(context, draft.deliveryDeadlineIso),
                errorText: deliveryDateError,
                onTap: () => _pickDateTime(
                  context,
                  initialIso: draft.deliveryDeadlineIso,
                  onSelected: controller.setDeliveryDeadline,
                ),
              );

              if (stackVertically) {
                return Column(
                  children: [
                    loadingTile,
                    const SizedBox(height: 10),
                    deliveryTile,
                  ],
                );
              }
              return Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(child: loadingTile),
                  const SizedBox(width: 10),
                  Expanded(child: deliveryTile),
                ],
              );
            },
          ),
        ),
        const SizedBox(height: 14),

        // 3. Pricing Mode & Currency Card
        _OperationsCard(
          title: l10n.screenCreateShipmentPricingTitle,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              LayoutBuilder(
                builder: (context, constraints) {
                  final stackVertically = constraints.maxWidth < 330;
                  final currencyField = DropdownButtonFormField<CurrencyOption>(
                    initialValue: draft.currency,
                    isExpanded: true,
                    decoration: InputDecoration(
                      labelText: l10n.screenCreateShipmentCurrencyLabel,
                    ),
                    items: CurrencyOption.values
                        .map(
                          (curr) => DropdownMenuItem<CurrencyOption>(
                            value: curr,
                            child: Text(
                              ShipmentL10nMapper.currencyLabel(l10n, curr),
                            ),
                          ),
                        )
                        .toList(),
                    onChanged: (value) {
                      if (value != null) {
                        controller.setCurrency(value);
                      }
                    },
                  );
                  final pricingField =
                      DropdownButtonFormField<PricingModeOption>(
                    initialValue: draft.pricingMode,
                    isExpanded: true,
                    decoration: InputDecoration(
                      labelText: l10n.screenCreateShipmentPricingModeLabel,
                    ),
                    items: PricingModeOption.values
                        .map(
                          (mode) => DropdownMenuItem<PricingModeOption>(
                            value: mode,
                            child: Text(
                              ShipmentL10nMapper.pricingModeLabel(l10n, mode),
                            ),
                          ),
                        )
                        .toList(),
                    onChanged: (value) {
                      if (value != null) {
                        controller.setPricingMode(value);
                      }
                    },
                  );

                  if (stackVertically) {
                    return Column(
                      children: [
                        currencyField,
                        const SizedBox(height: 10),
                        pricingField,
                      ],
                    );
                  }
                  return Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(child: currencyField),
                      const SizedBox(width: 10),
                      Expanded(child: pricingField),
                    ],
                  );
                },
              ),
              if (showDeclaredCargoValue) ...[
                const SizedBox(height: 12),
                TextField(
                  controller: controller.declaredValueController,
                  keyboardType: const TextInputType.numberWithOptions(
                    decimal: true,
                  ),
                  decoration: InputDecoration(
                    labelText: l10n.screenCreateShipmentDeclaredValueLabel,
                    hintText: l10n.screenCreateShipmentDeclaredValueHint,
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

class _DatePickerTile extends StatelessWidget {
  const _DatePickerTile({
    super.key,
    required this.label,
    required this.value,
    required this.onTap,
    this.errorText,
  });

  final String label;
  final String value;
  final VoidCallback onTap;
  final String? errorText;

  @override
  Widget build(BuildContext context) {
    final borderRadius = BorderRadius.circular(12);
    return Material(
      color: ShipperColors.background,
      shape: RoundedRectangleBorder(
        borderRadius: borderRadius,
        side: BorderSide(
          color: errorText != null
              ? ShipperColors.error
              : ShipperColors.borderDefault,
          width: 1.2,
        ),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: borderRadius,
        child: Padding(
          padding: const EdgeInsetsDirectional.symmetric(
            horizontal: 12,
            vertical: 12,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const AppIcon(
                    AppIconName.calendar,
                    size: AppIconSize.sm,
                    color: ShipperColors.primary,
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontFamily: ShipperTheme.fontFamily,
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: ShipperColors.textSecondary,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                value,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 13,
                  fontWeight: FontWeight.w700,
                  color: ShipperColors.textPrimary,
                ),
              ),
              if (errorText != null) ...[
                const SizedBox(height: 4),
                Text(
                  errorText!,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 11.5,
                    color: ShipperColors.error,
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _OperationsCard extends StatelessWidget {
  const _OperationsCard({
    required this.title,
    required this.child,
  });

  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsetsDirectional.all(16),
      decoration: BoxDecoration(
        color: ShipperColors.surface,
        borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
        border: Border.all(
          color: ShipperColors.borderSubtle,
          width: 1.2,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            title,
            style: Theme.of(context).textTheme.titleMedium,
          ),
          const SizedBox(height: 12),
          child,
        ],
      ),
    );
  }
}
