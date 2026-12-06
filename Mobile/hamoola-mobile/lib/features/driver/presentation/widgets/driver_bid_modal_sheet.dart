import 'package:material_ui/material_ui.dart';

import '../../domain/models/cargo_bid_opportunity.dart';

/// Presents the current availability state for submitting a driver offer.
class DriverBidModalSheet {
  const DriverBidModalSheet._();

  static void show(BuildContext context, {required CargoBidOpportunity cargo}) {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('تقديم العروض غير متاح حالياً.')),
    );
  }
}
