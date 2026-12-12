import 'package:material_ui/material_ui.dart';

/// Account verification lifecycle states for a Driver account.
enum DriverAccountStatus {
  unverified,
  underReview,
  active,
}

/// Holds local driver session state across auth and home screens.
class DriverSessionController extends ChangeNotifier {
  DriverAccountStatus _accountStatus = DriverAccountStatus.unverified;
  String? _driverName;

  DriverAccountStatus get accountStatus => _accountStatus;
  String? get driverName => _driverName;
  bool get isActive => _accountStatus == DriverAccountStatus.active;

  /// Marks driver account creation as complete and starts in [DriverAccountStatus.unverified].
  void completeAccountCreation({String? driverName}) {
    final trimmed = driverName?.trim();
    if (trimmed != null && trimmed.isNotEmpty) {
      _driverName = trimmed;
    }
    _accountStatus = DriverAccountStatus.unverified;
    notifyListeners();
  }

  void setAccountStatus(DriverAccountStatus status) {
    if (_accountStatus == status) return;
    _accountStatus = status;
    notifyListeners();
  }

  void resetSession() {
    _accountStatus = DriverAccountStatus.unverified;
    _driverName = null;
    notifyListeners();
  }
}
