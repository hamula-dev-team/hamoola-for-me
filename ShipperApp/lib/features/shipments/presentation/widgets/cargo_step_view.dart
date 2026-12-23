import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/shipments/domain/shipment_models.dart';
import 'package:shipper_app/features/shipments/presentation/controllers/create_shipment_controller.dart';
import 'package:shipper_app/features/shipments/presentation/widgets/shipment_l10n_mapper.dart';

/// Step 1 of the shipment creation wizard: Cargo category, items, and weight.
class CargoStepView extends StatelessWidget {
  const CargoStepView({
    super.key,
    required this.controller,
    required this.fieldKeys,
    this.showDeclaredCargoValue = false,
  });

  final CreateShipmentController controller;
  final Map<CreateShipmentValidationField, GlobalKey> fieldKeys;
  final bool showDeclaredCargoValue;

  Future<void> _openItemSheet(
    BuildContext context, {
    CargoItemDraft? existing,
  }) async {
    final l10n = context.l10n;
    final nameController = TextEditingController(text: existing?.name ?? '');
    final qtyController = TextEditingController(
      text: existing != null ? '${existing.quantity}' : '1',
    );
    var selectedUnit = existing?.unit ?? CargoItemUnit.carton;

    final saved = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: ShipperColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(18)),
      ),
      builder: (sheetContext) {
        return StatefulBuilder(
          builder: (sheetContext, setSheetState) {
            return Padding(
              padding: EdgeInsetsDirectional.fromSTEB(
                20,
                16,
                20,
                20 + MediaQuery.viewInsetsOf(sheetContext).bottom,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    existing == null
                        ? l10n.screenCreateShipmentItemSheetTitle
                        : l10n.screenCreateShipmentItemEditSheetTitle,
                    style: Theme.of(sheetContext).textTheme.titleMedium,
                  ),
                  const SizedBox(height: 14),
                  TextField(
                    controller: nameController,
                    decoration: InputDecoration(
                      labelText: l10n.screenCreateShipmentItemNameLabel,
                      hintText: l10n.screenCreateShipmentItemNameHint,
                    ),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: qtyController,
                          keyboardType: TextInputType.number,
                          decoration: InputDecoration(
                            labelText: l10n.screenCreateShipmentItemQtyLabel,
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: DropdownButtonFormField<CargoItemUnit>(
                          initialValue: selectedUnit,
                          isExpanded: true,
                          decoration: InputDecoration(
                            labelText: l10n.screenCreateShipmentItemUnitLabel,
                          ),
                          items: CargoItemUnit.values
                              .map(
                                (unit) => DropdownMenuItem<CargoItemUnit>(
                                  value: unit,
                                  child: Text(
                                    ShipmentL10nMapper.cargoItemUnitLabel(
                                      l10n,
                                      unit,
                                    ),
                                  ),
                                ),
                              )
                              .toList(),
                          onChanged: (value) {
                            if (value == null) return;
                            setSheetState(() {
                              selectedUnit = value;
                            });
                          },
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 18),
                  ElevatedButton(
                    onPressed: () {
                      if (nameController.text.trim().isEmpty) return;
                      Navigator.of(sheetContext).pop(true);
                    },
                    child: Text(l10n.screenCreateShipmentItemSaveBtn),
                  ),
                ],
              ),
            );
          },
        );
      },
    );

    if (saved == true) {
      final parsedQty = int.tryParse(qtyController.text.trim()) ?? 1;
      final safeQty = parsedQty > 0 ? parsedQty : 1;
      if (existing == null) {
        controller.addCargoItem(
          name: nameController.text,
          quantity: safeQty,
          unit: selectedUnit,
        );
      } else {
        controller.updateCargoItem(
          existing.copyWith(
            name: nameController.text.trim(),
            quantity: safeQty,
            unit: selectedUnit,
          ),
        );
      }
    }

    nameController.dispose();
    qtyController.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final draft = controller.draft;

    final categoryError = ShipmentL10nMapper.validationErrorMessage(
      l10n,
      controller.errorFor(CreateShipmentValidationField.category),
    );
    final cargoDetailsError = ShipmentL10nMapper.validationErrorMessage(
      l10n,
      controller.errorFor(CreateShipmentValidationField.cargoDetails),
    );
    final weightError = ShipmentL10nMapper.validationErrorMessage(
      l10n,
      controller.errorFor(CreateShipmentValidationField.weight),
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (draft.isCategoryDisabled) ...[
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
                    l10n.screenDraftDetailsDisabledCategoryBanner,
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
          ),
          const SizedBox(height: 14),
        ],

        // 1. Cargo Category Card
        _StepSectionCard(
          key: fieldKeys[CreateShipmentValidationField.category],
          title: l10n.screenCreateShipmentCargoCategoryTitle,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              DropdownButtonFormField<CargoCategory>(
                initialValue: draft.category,
                isExpanded: true,
                decoration: InputDecoration(
                  errorText: categoryError,
                ),
                items: CargoCategory.values
                    .map(
                      (cat) => DropdownMenuItem<CargoCategory>(
                        value: cat,
                        child: Text(
                          ShipmentL10nMapper.cargoCategoryLabel(l10n, cat),
                        ),
                      ),
                    )
                    .toList(),
                onChanged: (value) {
                  if (value != null) {
                    controller.setCategory(value);
                  }
                },
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 2. Cargo Details & Dynamic Items Card
        _StepSectionCard(
          key: fieldKeys[CreateShipmentValidationField.cargoDetails],
          title: l10n.screenCreateShipmentCargoDetailsTitle,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextField(
                controller: controller.descriptionController,
                focusNode: controller.descriptionFocusNode,
                maxLines: 2,
                decoration: InputDecoration(
                  labelText: l10n.screenCreateShipmentDescriptionLabel,
                  hintText: l10n.screenCreateShipmentDescriptionHint,
                  errorText: cargoDetailsError,
                ),
              ),
              if (draft.items.isNotEmpty) ...[
                const SizedBox(height: 12),
                for (int i = 0; i < draft.items.length; i++) ...[
                  _CargoItemRow(
                    item: draft.items[i],
                    onEdit: () =>
                        _openItemSheet(context, existing: draft.items[i]),
                    onDelete: () =>
                        controller.removeCargoItem(draft.items[i].id),
                  ),
                  if (i < draft.items.length - 1) const SizedBox(height: 8),
                ],
              ],
              const SizedBox(height: 12),
              OutlinedButton(
                onPressed: () => _openItemSheet(context),
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(double.infinity, 46),
                  side: const BorderSide(
                    color: ShipperColors.primary,
                    width: 1.2,
                  ),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                child: Text(
                  l10n.screenCreateShipmentAddItemBtn,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                    color: ShipperColors.primary,
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 3. Total Weight & Precision Mode Card
        _StepSectionCard(
          key: fieldKeys[CreateShipmentValidationField.weight],
          title: l10n.screenCreateShipmentTotalWeightTitle,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              LayoutBuilder(
                builder: (context, constraints) {
                  final stackVertically = constraints.maxWidth < 310;
                  final weightField = TextField(
                    controller: controller.weightController,
                    focusNode: controller.weightFocusNode,
                    keyboardType: const TextInputType.numberWithOptions(
                      decimal: true,
                    ),
                    decoration: InputDecoration(
                      labelText: l10n.screenCreateShipmentWeightLabel,
                      hintText: l10n.screenCreateShipmentWeightHint,
                      errorText: weightError,
                    ),
                  );
                  final unitField = DropdownButtonFormField<WeightUnit>(
                    initialValue: draft.weightUnit,
                    isExpanded: true,
                    decoration: const InputDecoration(),
                    items: WeightUnit.values
                        .map(
                          (unit) => DropdownMenuItem<WeightUnit>(
                            value: unit,
                            child: Text(
                              ShipmentL10nMapper.weightUnitLabel(l10n, unit),
                            ),
                          ),
                        )
                        .toList(),
                    onChanged: (value) {
                      if (value != null) {
                        controller.setWeightUnit(value);
                      }
                    },
                  );

                  if (stackVertically) {
                    return Column(
                      children: [
                        weightField,
                        const SizedBox(height: 10),
                        unitField,
                      ],
                    );
                  }

                  return Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(flex: 3, child: weightField),
                      const SizedBox(width: 10),
                      Expanded(flex: 2, child: unitField),
                    ],
                  );
                },
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: _WeightModePill(
                      label: l10n.screenCreateShipmentWeightEstimated,
                      selected: draft.weightPrecisionMode ==
                          WeightPrecisionMode.estimated,
                      onTap: () => controller.setWeightPrecisionMode(
                        WeightPrecisionMode.estimated,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _WeightModePill(
                      label: l10n.screenCreateShipmentWeightExact,
                      selected:
                          draft.weightPrecisionMode == WeightPrecisionMode.exact,
                      onTap: () => controller.setWeightPrecisionMode(
                        WeightPrecisionMode.exact,
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        if (showDeclaredCargoValue) ...[
          const SizedBox(height: 14),
          _StepSectionCard(
            title: l10n.screenCreateShipmentDeclaredValueLabel,
            child: TextField(
              controller: controller.declaredValueController,
              keyboardType: const TextInputType.numberWithOptions(
                decimal: true,
              ),
              decoration: InputDecoration(
                hintText: l10n.screenCreateShipmentDeclaredValueHint,
              ),
            ),
          ),
        ],
      ],
    );
  }
}

class _CargoItemRow extends StatelessWidget {
  const _CargoItemRow({
    required this.item,
    required this.onEdit,
    required this.onDelete,
  });

  final CargoItemDraft item;
  final VoidCallback onEdit;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final unitLabel = ShipmentL10nMapper.cargoItemUnitLabel(l10n, item.unit);

    return Container(
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: 12,
        vertical: 10,
      ),
      decoration: BoxDecoration(
        color: ShipperColors.background,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: ShipperColors.borderSubtle),
      ),
      child: Row(
        children: [
          Expanded(
            child: Text(
              item.name,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 13.5,
                fontWeight: FontWeight.w700,
                color: ShipperColors.textPrimary,
              ),
            ),
          ),
          const SizedBox(width: 8),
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
              '${item.quantity} $unitLabel',
              style: const TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 12,
                fontWeight: FontWeight.w700,
                color: ShipperColors.primary,
              ),
            ),
          ),
          const SizedBox(width: 4),
          IconButton(
            onPressed: onEdit,
            constraints: const BoxConstraints.tightFor(width: 32, height: 32),
            padding: EdgeInsets.zero,
            icon: const AppIcon(
              AppIconName.edit,
              size: AppIconSize.sm,
              color: ShipperColors.textSecondary,
            ),
          ),
          IconButton(
            onPressed: onDelete,
            constraints: const BoxConstraints.tightFor(width: 32, height: 32),
            padding: EdgeInsets.zero,
            icon: const AppIcon(
              AppIconName.trash,
              size: AppIconSize.sm,
              color: ShipperColors.error,
            ),
          ),
        ],
      ),
    );
  }
}

class _WeightModePill extends StatelessWidget {
  const _WeightModePill({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final borderRadius = BorderRadius.circular(10);
    return Material(
      color: selected ? ShipperColors.softBlueBadgeBg : ShipperColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: borderRadius,
        side: BorderSide(
          color: selected ? ShipperColors.primary : ShipperColors.borderDefault,
          width: selected ? 1.5 : 1.0,
        ),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: borderRadius,
        child: Padding(
          padding: const EdgeInsetsDirectional.symmetric(
            horizontal: 10,
            vertical: 10,
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              if (selected) ...[
                const AppIcon(
                  AppIconName.check,
                  size: AppIconSize.xs,
                  color: ShipperColors.primary,
                ),
                const SizedBox(width: 6),
              ],
              Flexible(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 12.5,
                    fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                    color: selected
                        ? ShipperColors.primary
                        : ShipperColors.textSecondary,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _StepSectionCard extends StatelessWidget {
  const _StepSectionCard({
    super.key,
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
