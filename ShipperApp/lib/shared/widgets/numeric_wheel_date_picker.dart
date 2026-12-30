import 'package:material_ui/material_ui.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';

/// Shows a 3-wheel numeric date picker bottom sheet (Day on right, Month in center, Year on left in RTL).
Future<DateTime?> showShipperNumericWheelDatePicker({
  required BuildContext context,
  required DateTime initialDate,
  required int minYear,
  required int maxYear,
}) {
  return showModalBottomSheet<DateTime>(
    context: context,
    backgroundColor: ShipperColors.surface,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
    ),
    builder: (sheetCtx) => _NumericWheelDateSheet(
      initialDate: initialDate,
      minYear: minYear,
      maxYear: maxYear,
    ),
  );
}

class _NumericWheelDateSheet extends StatefulWidget {
  const _NumericWheelDateSheet({
    required this.initialDate,
    required this.minYear,
    required this.maxYear,
  });

  final DateTime initialDate;
  final int minYear;
  final int maxYear;

  @override
  State<_NumericWheelDateSheet> createState() => _NumericWheelDateSheetState();
}

class _NumericWheelDateSheetState extends State<_NumericWheelDateSheet> {
  late int _year;
  late int _month;
  late int _day;

  late final FixedExtentScrollController _dayCtrl;
  late final FixedExtentScrollController _monthCtrl;
  late final FixedExtentScrollController _yearCtrl;

  @override
  void initState() {
    super.initState();
    _year = widget.initialDate.year.clamp(widget.minYear, widget.maxYear);
    _month = widget.initialDate.month.clamp(1, 12);
    _day = widget.initialDate.day.clamp(1, _daysInMonth(_year, _month));
    _dayCtrl = FixedExtentScrollController(initialItem: _day - 1);
    _monthCtrl = FixedExtentScrollController(initialItem: _month - 1);
    _yearCtrl = FixedExtentScrollController(initialItem: _year - widget.minYear);
  }

  @override
  void dispose() {
    _dayCtrl.dispose();
    _monthCtrl.dispose();
    _yearCtrl.dispose();
    super.dispose();
  }

  int _daysInMonth(int year, int month) => DateUtils.getDaysInMonth(year, month);

  void _clampDayIfNeeded() {
    final maxDays = _daysInMonth(_year, _month);
    if (_day > maxDays) {
      _day = maxDays;
      _dayCtrl.jumpToItem(_day - 1);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final maxDays = _daysInMonth(_year, _month);
    final yearCount = widget.maxYear - widget.minYear + 1;

    return SafeArea(
      child: Padding(
        padding: const EdgeInsetsDirectional.fromSTEB(16, 14, 16, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 36,
              height: 4,
              margin: const EdgeInsetsDirectional.only(bottom: 14),
              decoration: BoxDecoration(
                color: ShipperColors.borderDefault,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            Directionality(
              textDirection: TextDirection.rtl,
              child: Column(
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          l10n.screenVerifyDateDay,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            color: ShipperColors.textSecondary,
                          ),
                        ),
                      ),
                      Expanded(
                        child: Text(
                          l10n.screenVerifyDateMonth,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            color: ShipperColors.textSecondary,
                          ),
                        ),
                      ),
                      Expanded(
                        child: Text(
                          l10n.screenVerifyDateYear,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            color: ShipperColors.textSecondary,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  SizedBox(
                    height: 176,
                    child: Stack(
                      alignment: Alignment.center,
                      children: [
                        IgnorePointer(
                          child: Container(
                            height: 40,
                            decoration: BoxDecoration(
                              color: ShipperColors.softBlueBadgeBg,
                              borderRadius: BorderRadius.circular(10),
                              border: Border.all(
                                color: ShipperColors.primary
                                    .withValues(alpha: 0.4),
                              ),
                            ),
                          ),
                        ),
                        Row(
                          children: [
                            // Day on the Right (first in RTL Row)
                            Expanded(
                              child: _NumericWheelColumn(
                                controller: _dayCtrl,
                                count: maxDays,
                                labelForIndex: (idx) =>
                                    (idx + 1).toString().padLeft(2, '0'),
                                selectedIndex: _day - 1,
                                onChanged: (idx) {
                                  setState(() => _day = idx + 1);
                                },
                              ),
                            ),
                            // Month in the Middle
                            Expanded(
                              child: _NumericWheelColumn(
                                controller: _monthCtrl,
                                count: 12,
                                labelForIndex: (idx) =>
                                    (idx + 1).toString().padLeft(2, '0'),
                                selectedIndex: _month - 1,
                                onChanged: (idx) {
                                  setState(() {
                                    _month = idx + 1;
                                    _clampDayIfNeeded();
                                  });
                                },
                              ),
                            ),
                            // Year on the Left (last in RTL Row)
                            Expanded(
                              child: _NumericWheelColumn(
                                controller: _yearCtrl,
                                count: yearCount,
                                labelForIndex: (idx) =>
                                    '${widget.minYear + idx}',
                                selectedIndex: _year - widget.minYear,
                                onChanged: (idx) {
                                  setState(() {
                                    _year = widget.minYear + idx;
                                    _clampDayIfNeeded();
                                  });
                                },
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
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: SizedBox(
                    height: 44,
                    child: OutlinedButton(
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size(0, 44),
                      ),
                      onPressed: () => Navigator.of(context).pop(),
                      child: Text(l10n.screenVerifyDateCancel),
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  flex: 2,
                  child: SizedBox(
                    height: 44,
                    child: ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        minimumSize: const Size(0, 44),
                      ),
                      onPressed: () => Navigator.of(context)
                          .pop(DateTime(_year, _month, _day)),
                      child: Text(l10n.screenVerifyDateConfirm),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _NumericWheelColumn extends StatelessWidget {
  const _NumericWheelColumn({
    required this.controller,
    required this.count,
    required this.labelForIndex,
    required this.selectedIndex,
    required this.onChanged,
  });

  final FixedExtentScrollController controller;
  final int count;
  final String Function(int index) labelForIndex;
  final int selectedIndex;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    return ListWheelScrollView.useDelegate(
      controller: controller,
      itemExtent: 40,
      physics: const FixedExtentScrollPhysics(),
      perspective: 0.003,
      diameterRatio: 1.5,
      onSelectedItemChanged: onChanged,
      childDelegate: ListWheelChildBuilderDelegate(
        childCount: count,
        builder: (context, idx) {
          final isSelected = idx == selectedIndex;
          return Center(
            child: Text(
              labelForIndex(idx),
              style: TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: isSelected ? 19 : 15,
                fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                color: isSelected
                    ? ShipperColors.primary
                    : ShipperColors.textSecondary,
              ),
            ),
          );
        },
      ),
    );
  }
}
