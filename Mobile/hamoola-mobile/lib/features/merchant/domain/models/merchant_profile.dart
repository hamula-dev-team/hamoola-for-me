import 'package:flutter/foundation.dart';

/// Domain model and in-memory state for the Merchant Profile
class MerchantProfile with ChangeNotifier {
  String companyName;
  String contactName;
  String accountType;
  bool isVerified;
  String accountNumber;
  String phoneNumber;
  String email;
  String address;
  String avatarPath;
  int completedTrips;

  MerchantProfile({
    this.companyName = '',
    this.contactName = '',
    this.accountType = 'حساب تجاري',
    this.isVerified = false,
    this.accountNumber = '',
    this.phoneNumber = '',
    this.email = '',
    this.address = '',
    this.avatarPath = '',
    this.completedTrips = 0,
  });

  int get registeredCargosCount => 0;

  int get activeOrdersCount => 0;

  int get completedTripsCount => completedTrips;

  void updateProfile({
    String? companyName,
    String? contactName,
    String? email,
    String? phoneNumber,
    String? address,
    String? avatarPath,
    bool? isVerified,
  }) {
    if (companyName != null && companyName.trim().isNotEmpty) {
      this.companyName = companyName.trim();
    }
    if (contactName != null && contactName.trim().isNotEmpty) {
      this.contactName = contactName.trim();
    }
    if (phoneNumber != null && phoneNumber.trim().isNotEmpty) {
      this.phoneNumber = phoneNumber.trim();
    }
    if (email != null && email.trim().isNotEmpty) {
      this.email = email.trim();
    }
    if (address != null && address.trim().isNotEmpty) {
      this.address = address.trim();
    }
    if (avatarPath != null && avatarPath.trim().isNotEmpty) {
      this.avatarPath = avatarPath.trim();
    }
    if (isVerified != null) {
      this.isVerified = isVerified;
    }
    notifyListeners();
  }

  void updateCompanyDetails({String? companyName, String? contactName}) {
    updateProfile(companyName: companyName, contactName: contactName);
  }

  static final MerchantProfile instance = MerchantProfile();
}
