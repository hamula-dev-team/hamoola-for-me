import 'package:material_ui/material_ui.dart';

import '../../domain/models/cargo_bid_opportunity.dart';

/// Presents the current availability state for submitting a driver offer.
class DriverSubmitBidSheet {
  const DriverSubmitBidSheet._();

  static Future<bool?> show(
    BuildContext context, {
    required CargoBidOpportunity cargo,
  }) async {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('تقديم العروض غير متاح حالياً.')),
    );
    return null;
  }
}
