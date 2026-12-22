import 'package:material_ui/material_ui.dart';

/// Account verification lifecycle states for a Shipper account.
enum ShipperAccountStatus {
  unverified,
  underReview,
  active,
}

/// Holds local shipper session state across auth and home shell screens.
class ShipperSessionController extends ChangeNotifier {
  ShipperAccountStatus _accountStatus = ShipperAccountStatus.unverified;
  String? _shipperName;
  String _accountId = 'shipper-default-account';

  ShipperAccountStatus get accountStatus => _accountStatus;
  String? get shipperName => _shipperName;
  String get accountId => _accountId;

  bool get isActive => _accountStatus == ShipperAccountStatus.active;

  void setAccountId(String accountId) {
    final trimmed = accountId.trim();
    if (trimmed.isEmpty || _accountId == trimmed) return;
    _accountId = trimmed;
    notifyListeners();
  }

  void setPendingShipperName(String name) {
    final trimmed = name.trim();
    if (trimmed.isEmpty) return;
    _shipperName = trimmed;
    notifyListeners();
  }

  /// Marks account creation as complete and starts in [ShipperAccountStatus.unverified].
  void completeAccountCreation({String? shipperName}) {
    final trimmed = shipperName?.trim();
    if (trimmed != null && trimmed.isNotEmpty) {
      _shipperName = trimmed;
    }
    _accountStatus = ShipperAccountStatus.unverified;
    notifyListeners();
  }

  void setAccountStatus(ShipperAccountStatus status) {
    if (_accountStatus == status) return;
    _accountStatus = status;
    notifyListeners();
  }

  /// Resets auth/verification state without deleting local SQLite drafts (DB-PH01-012).
  void resetSession() {
    _accountStatus = ShipperAccountStatus.unverified;
    _shipperName = null;
    notifyListeners();
  }
}
