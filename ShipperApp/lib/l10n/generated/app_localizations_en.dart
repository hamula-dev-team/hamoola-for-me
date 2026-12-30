// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'Hamoula Shipper';

  @override
  String get appBrandName => 'Hamoula';

  @override
  String get screenRegisterLanguageSwitch => 'عربي / EN';

  @override
  String get screenRegisterLanguageSwitchSemantics =>
      'Switch language between Arabic and English';

  @override
  String get screenRegisterHeroTitle => 'Welcome to Hamoula';

  @override
  String get screenRegisterHeroSubtitle => 'Create your account now';

  @override
  String get screenRegisterIdentitySectionTitle =>
      'Enter your name as shown on your ID';

  @override
  String get screenRegisterFirstNameLabel => 'First Name';

  @override
  String get screenRegisterFirstNameHint => 'First Name';

  @override
  String get screenRegisterSecondNameLabel => 'Second Name';

  @override
  String get screenRegisterSecondNameHint => 'Second Name';

  @override
  String get screenRegisterThirdNameLabel => 'Third Name';

  @override
  String get screenRegisterThirdNameHint => 'Third Name';

  @override
  String get screenRegisterLastNameLabel => 'Last Name';

  @override
  String get screenRegisterLastNameHint => 'Last Name / Family Name';

  @override
  String get screenRegisterPhoneLabel => 'Mobile Number';

  @override
  String get screenRegisterPhoneHint => '77X XXX XXX';

  @override
  String get screenRegisterCountrySelectorSemantics =>
      'Select country dial code';

  @override
  String get screenRegisterCountrySheetTitle => 'Select Country Code';

  @override
  String get screenRegisterCountryYemen => 'Yemen';

  @override
  String get screenRegisterCountrySaudi => 'Saudi Arabia';

  @override
  String get screenRegisterCountryUae => 'United Arab Emirates';

  @override
  String get screenRegisterCountryOman => 'Oman';

  @override
  String get screenRegisterTermsPrefix => 'I agree to the ';

  @override
  String get screenRegisterTermsLink => 'Terms & Conditions';

  @override
  String get screenRegisterTermsToggleSemantics =>
      'Agree to Terms and Conditions';

  @override
  String get screenRegisterTermsModalTitle => 'Terms & Conditions';

  @override
  String get screenRegisterTermsModalBody =>
      'By creating a Hamoula Shipper account, you confirm that your identity details and mobile number are accurate and belong to you. Shipments, carrier bookings, and electronic waybills are subject to Hamoula platform verification, safety standards, and applicable transport regulations.';

  @override
  String get screenRegisterTermsModalAcceptBtn => 'Agree & Close';

  @override
  String get screenRegisterTermsModalCloseBtn => 'Close';

  @override
  String get screenRegisterSubmitBtn => 'Create Account';

  @override
  String get screenRegisterValidationReadyMessage =>
      'All details are valid. Proceeding to create your account.';

  @override
  String get screenRegisterLoginPrompt => 'Already have an account? ';

  @override
  String get screenRegisterLoginLink => 'Sign In';

  @override
  String get screenRegisterSupportDivider => 'Or contact support';

  @override
  String get screenRegisterSupportTollFree => 'Toll-Free Number';

  @override
  String get screenRegisterSupportWhatsapp => 'WhatsApp';

  @override
  String get screenRegisterSupportLaunchFailed =>
      'Unable to open the support channel on this device.';

  @override
  String get screenLoginHeroTitle => 'Welcome back to Hamoula';

  @override
  String get screenLoginHeroSubtitle =>
      'Sign in to continue and manage your shipments';

  @override
  String get screenLoginPasswordLabel => 'Password';

  @override
  String get screenLoginPasswordHint => 'Enter your password';

  @override
  String get screenLoginPasswordShowSemantics => 'Show password';

  @override
  String get screenLoginPasswordHideSemantics => 'Hide password';

  @override
  String get screenLoginForgotPassword => 'Forgot Password?';

  @override
  String get screenLoginSubmitBtn => 'Sign In';

  @override
  String get screenLoginRegisterPrompt => 'Don\'t have an account? ';

  @override
  String get screenLoginRegisterLink => 'Create New Account';

  @override
  String get screenLoginValidationReadyMessage =>
      'Credentials verified. Proceeding to sign in.';

  @override
  String get screenPasswordResetTitle => 'Reset Password';

  @override
  String get screenPasswordResetSubtitle =>
      'We will send a verification code (OTP) to reset your password.';

  @override
  String screenPasswordResetPhonePreview(String phone) {
    return 'Target mobile number: $phone';
  }

  @override
  String get screenPasswordResetNoPhoneHint =>
      'Enter your registered mobile number to receive an OTP.';

  @override
  String get screenPasswordResetBackToLoginBtn => 'Back to Sign In';

  @override
  String get screenOtpRegistrationHeading => 'Verify Mobile Number';

  @override
  String get screenOtpPasswordResetHeading => 'Reset Password';

  @override
  String get screenOtpSubtitle =>
      'Enter the 6-digit verification code sent to your number';

  @override
  String screenOtpResendCountdown(String time) {
    return 'Resend code in $time';
  }

  @override
  String get screenOtpResendBtn => 'Resend Code';

  @override
  String get screenOtpResendSuccess => 'A new verification code has been sent.';

  @override
  String get screenOtpRegistrationCta => 'Verify Code';

  @override
  String get screenOtpPasswordResetCta => 'Verify & Continue';

  @override
  String get screenOtpIncompleteError =>
      'Please enter the complete 6-digit verification code';

  @override
  String get screenOtpVerifiedSuccess => 'Verification code confirmed.';

  @override
  String screenOtpDigitSemantics(int index) {
    return 'Verification code digit $index';
  }

  @override
  String get screenSetPasswordCreateHeading => 'Set Password';

  @override
  String get screenSetPasswordCreateSubtitle =>
      'Create a strong password to protect your Hamoula account';

  @override
  String get screenSetPasswordCreateCta => 'Save & Continue';

  @override
  String get screenSetPasswordResetHeading => 'Set New Password';

  @override
  String get screenSetPasswordResetSubtitle =>
      'Enter a new password for your account and confirm it to continue';

  @override
  String get screenSetPasswordResetCta => 'Save New Password';

  @override
  String get screenSetPasswordLabel => 'Password';

  @override
  String get screenSetPasswordHint => 'Enter your password';

  @override
  String get screenSetPasswordConfirmLabel => 'Confirm Password';

  @override
  String get screenSetPasswordConfirmHint => 'Re-enter your password';

  @override
  String get screenSetPasswordHelper =>
      '• At least 8 characters (letters and numbers)';

  @override
  String get screenSetPasswordResetSuccess =>
      'Your new password has been saved. Please sign in.';

  @override
  String get screenHomeGreetingPrefix => 'Hello, ';

  @override
  String get screenHomeDefaultShipperName => 'Shipper';

  @override
  String get screenHomeNotificationsSemantics => 'Notifications';

  @override
  String get screenHomeNotificationsEmpty => 'No new notifications right now.';

  @override
  String get screenHomeUnverifiedTitle => 'Your account is not verified yet';

  @override
  String get screenHomeUnverifiedBody =>
      'Complete your personal identity details to create shipment requests and receive offers.';

  @override
  String get screenHomeUnverifiedBtn => 'Verify Your Account Now';

  @override
  String get screenHomeUnderReviewTitle => 'Verification Request Under Review';

  @override
  String get screenHomeUnderReviewBody =>
      'Your identity verification request is currently under review. You will be notified once activated.';

  @override
  String get screenHomeActionNewShipment => 'New Shipment Request';

  @override
  String get screenHomeActionMyShipments => 'My Active Shipments';

  @override
  String get screenHomeActivityTitle => 'Activity Summary';

  @override
  String get screenHomeEmptyTitle => 'No shipments currently';

  @override
  String get screenHomeEmptySubtitle =>
      'Your latest shipments and their live statuses will appear here';

  @override
  String get screenHomeUnverifiedGuardTitle => 'Account Verification Required';

  @override
  String get screenHomeUnverifiedGuardBody =>
      'Please verify your personal identity first to create shipment requests and receive carrier offers.';

  @override
  String get screenHomeUnverifiedGuardUnderReviewBody =>
      'Your verification request is under review. You will be able to create shipment requests as soon as it is approved.';

  @override
  String get screenHomeUnverifiedGuardVerifyBtn => 'Verify Now';

  @override
  String get screenHomeUnverifiedGuardLaterBtn => 'Later';

  @override
  String get screenHomeVerifiedCreateReady =>
      'Opening new shipment request flow.';

  @override
  String get navTabHome => 'Home';

  @override
  String get navTabShipments => 'My Shipments';

  @override
  String get navTabWallet => 'Wallet';

  @override
  String get navTabAccount => 'My Account';

  @override
  String get screenShipmentsEmptySubtitle =>
      'Active and past shipments will be listed here once created.';

  @override
  String get screenWalletBalanceLabel => 'Available Balance';

  @override
  String get screenWalletBalanceZero => '0.00 YER';

  @override
  String get screenWalletEmptySubtitle =>
      'Your shipment payments and wallet transactions will appear here.';

  @override
  String get screenAccountLanguageLabel => 'App Language';

  @override
  String get screenAccountStatusLabel => 'Account Status';

  @override
  String get screenAccountStatusUnverified => 'Unverified';

  @override
  String get screenAccountStatusUnderReview => 'Under Review';

  @override
  String get screenAccountStatusActive => 'Verified & Active';

  @override
  String get screenAccountSignOutBtn => 'Sign Out';

  @override
  String get screenVerifyIdentityTitle => 'Identity Verification';

  @override
  String get screenVerifyIdentitySubtitle =>
      'Upload your personal identity details here to activate shipment creation.';

  @override
  String get screenVerifyIdentityBackBtn => 'Back to Home';

  @override
  String get errorValidationFieldRequired => 'This field is required.';

  @override
  String get errorValidationNameTooShort => 'Enter at least 2 characters.';

  @override
  String get errorValidationNameTooLong =>
      'Name must not exceed 50 characters.';

  @override
  String get errorValidationPhoneRequired => 'Please enter your mobile number.';

  @override
  String get errorValidationYemenPhoneInvalid =>
      'Enter a valid 9-digit Yemeni number starting with 70, 71, 73, 77, or 78.';

  @override
  String get errorValidationPhoneInvalid =>
      'Enter a valid mobile number (8 to 12 digits).';

  @override
  String get errorValidationTermsRequired =>
      'Please agree to the Terms & Conditions to continue.';

  @override
  String get errorValidationPasswordRequired => 'Please enter your password.';

  @override
  String get errorValidationPasswordTooShort =>
      'Password must be at least 6 characters.';

  @override
  String get errorValidationPasswordStrength =>
      'Password must be at least 8 characters using English letters or numbers.';

  @override
  String get errorValidationConfirmPasswordRequired =>
      'Please confirm your password.';

  @override
  String get errorValidationPasswordsDoNotMatch => 'Passwords do not match.';

  @override
  String get errorNetworkOffline =>
      'No internet connection. Please check your network and try again.';

  @override
  String get errorNetworkTimeout => 'The request timed out. Please try again.';

  @override
  String get errorHttpUnauthorized =>
      'Your session has expired. Please sign in again.';

  @override
  String get errorHttpForbidden =>
      'You do not have permission to perform this action.';

  @override
  String get errorHttpNotFound => 'The requested resource could not be found.';

  @override
  String get errorHttpConflict =>
      'A data conflict occurred. Please refresh and try again.';

  @override
  String get errorRateLimited =>
      'Too many attempts. Please wait a moment and try again.';

  @override
  String get errorHttpServerError =>
      'A server error occurred. Please try again shortly.';

  @override
  String get errorUnknown => 'An unexpected error occurred. Please try again.';

  @override
  String get screenShipmentsTitle => 'My Shipments';

  @override
  String get screenShipmentsSubtitle => 'Manage and track all your shipments';

  @override
  String get screenShipmentsRequestBtn => '+ Request Shipment';

  @override
  String get screenShipmentsSearchSemantics => 'Search shipments';

  @override
  String get screenShipmentsDraftsPortalTitle => 'Shipment Drafts';

  @override
  String screenShipmentsDraftsPortalCount(int count) {
    return '$count unpublished drafts';
  }

  @override
  String screenShipmentsFilterAll(int count) {
    return 'All ($count)';
  }

  @override
  String screenShipmentsFilterInMarket(int count) {
    return 'In Market ($count)';
  }

  @override
  String screenShipmentsFilterAwaitingEscrow(int count) {
    return 'Awaiting Escrow ($count)';
  }

  @override
  String screenShipmentsFilterPreparing(int count) {
    return 'Preparing ($count)';
  }

  @override
  String screenShipmentsFilterInTransit(int count) {
    return 'In Transit ($count)';
  }

  @override
  String screenShipmentsFilterCompleted(int count) {
    return 'Completed ($count)';
  }

  @override
  String get screenShipmentsSearchHint =>
      'Search by cargo or shipment number...';

  @override
  String screenShipmentsCardTitle(String number) {
    return 'Shipment #$number';
  }

  @override
  String screenShipmentsDistanceLabel(int km) {
    return '$km km';
  }

  @override
  String screenShipmentsWeightTonsLabel(String weight) {
    return '$weight Ton';
  }

  @override
  String get screenShipmentsStatusInMarket => 'In Market';

  @override
  String get screenShipmentsStatusAwaitingEscrow => 'Awaiting Escrow';

  @override
  String get screenShipmentsStatusPreparing => 'Preparing';

  @override
  String get screenShipmentsStatusInTransit => 'In Transit';

  @override
  String get screenShipmentsStatusCompleted => 'Completed';

  @override
  String screenShipmentsBannerNewOffers(int count) {
    return '● $count new price offers';
  }

  @override
  String screenShipmentsBannerEscrowTimer(String time) {
    return '⏱ Remaining to confirm escrow: ${time}h';
  }

  @override
  String get screenShipmentsBannerPreparing =>
      'Driver assigned · Heading to load';

  @override
  String screenShipmentsBannerTransitRemaining(int km) {
    return 'Truck en route - remaining: $km km';
  }

  @override
  String get screenShipmentsActionReviewOffers => 'Review Offers';

  @override
  String get screenShipmentsActionConfirmEscrow => 'Confirm Escrow';

  @override
  String get screenShipmentsActionTrackTrip => 'Track Trip';

  @override
  String get screenShipmentsActionViewDetails => 'View Details';

  @override
  String screenShipmentsActionPreviewMessage(String number) {
    return 'Opened preview for shipment #$number';
  }

  @override
  String get screenShipmentsEmptyFilteredTitle => 'No matching shipments';

  @override
  String get screenShipmentsEmptyFilteredSubtitle =>
      'Try changing the status filter or search query';

  @override
  String get screenShipmentsResetFilterBtn => 'Reset Filter';

  @override
  String get screenShipmentsEmptyAllTitle => 'No shipments yet';

  @override
  String get screenShipmentsEmptyAllSubtitle =>
      'Start by requesting your first shipment to receive carrier offers';

  @override
  String get screenShipmentsErrorTitle => 'Unable to load shipments';

  @override
  String get screenShipmentsErrorSubtitle =>
      'A connection error occurred. Please try again.';

  @override
  String get screenShipmentsOfflineBanner =>
      'You are offline · You can continue working on local drafts';

  @override
  String get screenDraftsTitle => 'Shipment Drafts';

  @override
  String get screenDraftsSubtitle => 'Manage and edit unpublished drafts';

  @override
  String get screenDraftsSearchHint =>
      'Search by cargo name or shipment number...';

  @override
  String get screenDraftsFilterSemantics => 'Filter drafts';

  @override
  String get screenDraftsFilterAll => 'All';

  @override
  String get screenDraftsFilterSavedLocally => 'Saved Locally';

  @override
  String get screenDraftsFilterOfficialDrafts => 'Official Drafts';

  @override
  String get screenDraftsFilterPendingEdits => 'Pending Edits';

  @override
  String get screenDraftsResetFilterBtn => 'Reset';

  @override
  String get screenDraftsNoMatchTitle => 'No matching drafts';

  @override
  String get screenDraftsNoMatchSubtitle =>
      'Try changing the filter or search query';

  @override
  String get screenDraftsOfflineBanner => 'Offline · Local drafts available';

  @override
  String get screenDraftsServerErrorTitle => 'Unable to connect to server';

  @override
  String screenDraftsLocalSectionTitle(int count) {
    return 'Saved Locally ($count)';
  }

  @override
  String get screenDraftsOfficialSectionTitle => 'Official Drafts';

  @override
  String get screenDraftsLocalBadge => 'Saved Locally';

  @override
  String get screenDraftsOfficialBadge => 'Official Draft';

  @override
  String get screenDraftsUnsentEditsBadge => 'Pending Edits';

  @override
  String get screenDraftsCategoryDisabledBadge => 'Category Disabled';

  @override
  String get screenDraftsEmptyDraftTitle => 'Empty Draft';

  @override
  String get screenDraftsCityUnspecified => 'Unspecified';

  @override
  String screenDraftsRouteSummary(String origin, String destination) {
    return '$origin → $destination';
  }

  @override
  String screenDraftsLastLocalEdit(String time) {
    return 'Last edited: $time';
  }

  @override
  String screenDraftsLastOfficialSave(String time, int version) {
    return 'Last saved: $time · Version $version';
  }

  @override
  String get screenDraftsTimeJustNow => 'Just now';

  @override
  String screenDraftsTimeMinutesAgo(int minutes) {
    return '${minutes}m ago';
  }

  @override
  String screenDraftsTimeHoursAgo(int hours) {
    return '${hours}h ago';
  }

  @override
  String get screenDraftsTimeYesterday => 'Yesterday';

  @override
  String screenDraftsVersionLabel(int version) {
    return 'Version $version';
  }

  @override
  String get screenDraftPendingSheetTitle => 'Pending Local Edits';

  @override
  String get screenDraftPendingContinueEditBtn => 'Continue Editing';

  @override
  String get screenDraftPendingSystemCopyBtn => 'System Copy';

  @override
  String get screenDraftPendingDiscardBtn => 'Discard Edits';

  @override
  String get screenDraftsResumeBtn => 'Open Draft';

  @override
  String get screenDraftsOpenBtn => 'View Draft';

  @override
  String get screenDraftsDeleteBtn => 'Delete';

  @override
  String get screenDraftsDeleteConfirmTitle => 'Delete draft?';

  @override
  String get screenDraftsDeleteConfirmBody =>
      'This draft will be permanently removed and cannot be recovered.';

  @override
  String get screenDraftsDeleteOfficialConfirmBody =>
      'This draft will be permanently deleted from the system and cannot be recovered.';

  @override
  String get screenDraftsDeleteSuccessToast => 'Draft deleted successfully';

  @override
  String get screenDraftsDeleteConfirmBtn => 'Delete';

  @override
  String get screenDraftsCancelBtn => 'Cancel';

  @override
  String get screenDraftsLocalActionTitle => 'Resume Local Draft';

  @override
  String get screenDraftsLocalActionBody =>
      'This draft is stored only on your device and has not been submitted yet.';

  @override
  String get screenDraftsRestoreBtn => 'Restore Draft';

  @override
  String get screenDraftsDiscardDeleteBtn => 'Discard & Delete';

  @override
  String get screenDraftsConflictTitle => 'Pending Local Edits Found';

  @override
  String get screenDraftsConflictBody =>
      'This official draft has unsent changes stored on your device. How would you like to proceed?';

  @override
  String get screenDraftsRestoreLocalEditsBtn => 'Restore Local Edits';

  @override
  String get screenDraftsAdoptServerBtn => 'Adopt Server Version';

  @override
  String get screenDraftsDiscardLocalBtn => 'Discard Local Edits';

  @override
  String get screenDraftsDiscardLocalToast => 'Pending local edits discarded';

  @override
  String get screenDraftsPrevPageBtn => 'Previous';

  @override
  String get screenDraftsNextPageBtn => 'Next';

  @override
  String screenDraftsPageIndicator(int current, int total) {
    return 'Page $current of $total';
  }

  @override
  String get screenDraftsEmptyTitle => 'No drafts yet';

  @override
  String get screenDraftsEmptySubtitle =>
      'You can save any shipment request as a draft to complete and publish later';

  @override
  String get screenDraftsCreateNewBtn => '+ Create New Draft';

  @override
  String get screenDraftsUntitledCargo => 'Shipment in progress';

  @override
  String get screenDraftDetailsTitle => 'Draft Details';

  @override
  String screenDraftDetailsNumberTitle(String number) {
    return 'Draft #$number';
  }

  @override
  String get screenEditDraftTitle => 'Edit Draft';

  @override
  String get screenDraftActionSave => 'Save';

  @override
  String get screenDraftActionEdit => 'Edit';

  @override
  String get screenDraftActionDelete => 'Delete';

  @override
  String get screenDraftActionPublish => 'Publish';

  @override
  String get screenDraftActionCancel => 'Cancel';

  @override
  String get screenDraftActionNext => 'Next';

  @override
  String get screenDraftActionPrevious => 'Previous';

  @override
  String screenDraftDetailsLocalStatus(int version) {
    return '● Saved Locally · Version $version';
  }

  @override
  String screenDraftDetailsLocalSubtitle(String time) {
    return 'Last saved: $time · Not published to market yet';
  }

  @override
  String screenDraftDetailsOfficialStatus(int version) {
    return 'Official Draft · Version $version';
  }

  @override
  String screenDraftDetailsOfficialSubtitle(String time) {
    return 'Last saved: $time';
  }

  @override
  String get screenDraftDetailsPendingBanner =>
      'There are unsaved local edits not synced to the server';

  @override
  String get screenDraftDetailsDisabledCategoryBanner =>
      'This category has been disabled by administration; please select an alternative category before publishing';

  @override
  String get screenEditDraftSavedLocallyStatus => '● Saved Locally';

  @override
  String get screenEditDraftUnsavedChangesStatus => 'Unsaved changes';

  @override
  String get screenDraftDetailsCargoTitle => 'Cargo Details';

  @override
  String get screenDraftDetailsCargoEmpty =>
      'Cargo details have not been entered yet';

  @override
  String screenDraftDetailsCategoryLine(String category) {
    return 'Category: $category';
  }

  @override
  String screenDraftDetailsItemsSummaryLine(String items) {
    return 'Quantity: $items';
  }

  @override
  String screenDraftDetailsTotalWeightLine(String weight) {
    return 'Total Weight: $weight';
  }

  @override
  String screenDraftDetailsDeclaredValueLine(String value) {
    return 'Declared Value: $value';
  }

  @override
  String get screenDraftDetailsRouteTitle => 'Route & Contacts';

  @override
  String screenDraftDetailsOriginLabel(String location) {
    return 'Loading Location: $location';
  }

  @override
  String screenDraftDetailsDestLabel(String location) {
    return 'Unloading Location: $location';
  }

  @override
  String screenDraftDetailsApproxDistance(int km) {
    return 'Estimated Distance: $km km';
  }

  @override
  String get screenDraftDetailsOpsTitle => 'Operations & Pricing';

  @override
  String screenDraftDetailsLoadingScheduleLine(String date) {
    return 'Loading Date: $date';
  }

  @override
  String screenDraftDetailsPricingSummaryLine(String mode, String currency) {
    return 'Pricing: $mode · $currency';
  }

  @override
  String screenDraftDetailsAttachmentsTitle(int count) {
    return 'Attachments ($count)';
  }

  @override
  String get screenDraftDetailsAttachmentsEmpty => 'No attachments';

  @override
  String get screenDraftDetailsPublishReadyToast =>
      'Draft is ready for publishing';

  @override
  String get screenDraftDetailsPublishIncompleteError =>
      'Please complete required fields via Edit before publishing';

  @override
  String get screenDraftDetailsNotFoundTitle => 'Draft not found';

  @override
  String get screenDraftDeleteSheetTitle => 'Delete Draft';

  @override
  String get screenDraftDeleteSheetBody =>
      'Are you sure you want to permanently delete this draft? This action cannot be undone.';

  @override
  String get screenDraftConflictSheetTitle => 'Draft Revision Conflict';

  @override
  String get screenDraftConflictSheetBody =>
      'This draft was updated on the server from another session. Choose whether to update your copy or keep your edits.';

  @override
  String get screenDraftConflictRefreshBtn => 'Update Copy';

  @override
  String get screenDraftConflictKeepMineBtn => 'Keep My Edits';

  @override
  String get screenDraftConflictUpdatedToast =>
      'Draft updated to latest server copy';

  @override
  String get screenCreateShipmentTitle => 'New Shipment Request';

  @override
  String get screenCreateShipmentPreviewTitle => 'Draft Preview';

  @override
  String get screenCreateShipmentEditDraftBtn => 'Edit Draft';

  @override
  String get screenCreateShipmentReadOnlyBanner => 'Read-only preview mode';

  @override
  String get screenCreateShipmentSaveDraftBtn => 'Save as Draft';

  @override
  String get screenCreateShipmentSavedLocally => 'Saved locally';

  @override
  String get screenCreateShipmentSavingLocally => 'Saving locally...';

  @override
  String get screenCreateShipmentDraftSavedToast => 'Draft saved successfully';

  @override
  String get screenCreateShipmentStepCargo => '1. Cargo';

  @override
  String get screenCreateShipmentStepLocations => '2. Locations';

  @override
  String get screenCreateShipmentStepOperations => '3. Operations';

  @override
  String get screenCreateShipmentStepAttachments => '4. Attachments';

  @override
  String get screenCreateShipmentPrevBtn => 'Previous';

  @override
  String get screenCreateShipmentCancelBtn => 'Cancel';

  @override
  String get screenCreateShipmentNextLocationsBtn => 'Next: Locations';

  @override
  String get screenCreateShipmentNextOperationsBtn => 'Continue to Operations';

  @override
  String get screenCreateShipmentNextAttachmentsBtn => 'Next: Attachments';

  @override
  String get screenCreateShipmentSaveReviewBtn => 'Save & Review Shipment';

  @override
  String get screenCreateShipmentReadySuccess =>
      'Shipment saved and ready for review';

  @override
  String get screenCreateShipmentCargoCategoryTitle => 'Cargo Category';

  @override
  String get screenCreateShipmentCategoryFood => 'Food & Beverages';

  @override
  String get screenCreateShipmentCategoryConstruction =>
      'Construction Materials';

  @override
  String get screenCreateShipmentCategoryCommercial =>
      'General Commercial Goods';

  @override
  String get screenCreateShipmentCategoryEquipment => 'Equipment & Machinery';

  @override
  String get screenCreateShipmentCategoryOther => 'Other';

  @override
  String get screenCreateShipmentCargoDetailsTitle => 'Cargo Details & Items';

  @override
  String get screenCreateShipmentDescriptionLabel => 'Description';

  @override
  String get screenCreateShipmentDescriptionHint =>
      'e.g., Bottled water and packaged juices on pallets';

  @override
  String get screenCreateShipmentAddItemBtn => '+ Add Another Item';

  @override
  String get screenCreateShipmentItemSheetTitle => 'Add Cargo Item';

  @override
  String get screenCreateShipmentItemEditSheetTitle => 'Edit Cargo Item';

  @override
  String get screenCreateShipmentItemNameLabel => 'Item Name';

  @override
  String get screenCreateShipmentItemNameHint => 'e.g., Bottled water (cases)';

  @override
  String get screenCreateShipmentItemQtyLabel => 'Quantity';

  @override
  String get screenCreateShipmentItemUnitLabel => 'Quantity Unit';

  @override
  String get screenCreateShipmentItemSaveBtn => 'Save Item';

  @override
  String get screenCreateShipmentUnitCarton => 'Carton';

  @override
  String get screenCreateShipmentUnitPallet => 'Pallet';

  @override
  String get screenCreateShipmentUnitBag => 'Bag';

  @override
  String get screenCreateShipmentUnitBarrel => 'Barrel';

  @override
  String get screenCreateShipmentUnitPiece => 'Piece';

  @override
  String get screenCreateShipmentUnitOther => 'Other';

  @override
  String get screenCreateShipmentTotalWeightTitle => 'Total Weight & Mode';

  @override
  String get screenCreateShipmentWeightLabel => 'Weight';

  @override
  String get screenCreateShipmentWeightHint => '18.5';

  @override
  String get screenCreateShipmentWeightUnitTon => 'Ton';

  @override
  String get screenCreateShipmentWeightUnitKg => 'Kg';

  @override
  String get screenCreateShipmentWeightEstimated => 'Estimated Weight';

  @override
  String get screenCreateShipmentWeightExact => 'Exact Weight (Scale)';

  @override
  String get screenCreateShipmentLocationSearchHint =>
      'Search city, governorate, or area...';

  @override
  String get screenCreateShipmentAssignOriginChip => 'Set as Loading Point';

  @override
  String get screenCreateShipmentAssignDestChip => 'Set as Unloading Point';

  @override
  String screenCreateShipmentMapDistance(int km) {
    return 'Distance: ~$km km';
  }

  @override
  String get screenCreateShipmentLocateMeBtn => 'Use Current Location';

  @override
  String get screenCreateShipmentLocateMeToast =>
      'Loading point updated to your current location';

  @override
  String get screenCreateShipmentOriginTitle => 'Loading Location (Origin)';

  @override
  String get screenCreateShipmentDestTitle =>
      'Unloading Location (Destination)';

  @override
  String get screenCreateShipmentAddressPlaceholder =>
      'Tap to set detailed address and contact';

  @override
  String screenCreateShipmentContactLabel(String name, String phone) {
    return 'Contact: $name · $phone';
  }

  @override
  String get screenCreateShipmentAddStopBtn => '+ Add Extra Stop';

  @override
  String screenCreateShipmentExtraStopTitle(int index) {
    return 'Extra Stop #$index';
  }

  @override
  String get screenCreateShipmentEditLocationTitle => 'Edit Location Details';

  @override
  String get screenCreateShipmentCityLabel => 'City';

  @override
  String get screenCreateShipmentAddressLabel => 'Detailed Address & Landmark';

  @override
  String get screenCreateShipmentContactNameLabel => 'Contact Person Name';

  @override
  String get screenCreateShipmentContactPhoneLabel => 'Mobile Number';

  @override
  String get screenCreateShipmentSaveLocationBtn => 'Save Location';

  @override
  String get screenCreateShipmentTruckSpecsTitle =>
      'Required Truck Specifications';

  @override
  String get screenCreateShipmentTruckTypeLabel => 'Truck Type';

  @override
  String get screenCreateShipmentTruckPickup => 'Utility Truck (Light)';

  @override
  String get screenCreateShipmentTruckDyna => 'Light Truck (Dyna)';

  @override
  String get screenCreateShipmentTruckMedium => 'Medium Truck (Lorry)';

  @override
  String get screenCreateShipmentTruckHeavy => 'Heavy Truck';

  @override
  String get screenCreateShipmentTruckTrailer => 'Tractor Trailer';

  @override
  String get screenCreateShipmentTruckOther => 'Other';

  @override
  String get screenCreateShipmentTrailerTypeLabel => 'Trailer / Body Type';

  @override
  String get screenCreateShipmentBodyTypeLabel => 'Matching Body Type';

  @override
  String get screenCreateShipmentCustomVehicleLabel =>
      'Custom Vehicle Description';

  @override
  String get screenCreateShipmentCustomVehicleHint =>
      'Describe the required vehicle...';

  @override
  String get screenCreateShipmentBodyFlatbed => '13.6m Open Flatbed';

  @override
  String get screenCreateShipmentBodyReefer => 'Refrigerated (Reefer)';

  @override
  String get screenCreateShipmentBodyCurtain => 'Curtain Sider';

  @override
  String get screenCreateShipmentBodyTipper => 'Tipper / Dump';

  @override
  String get screenCreateShipmentBodyTanker => 'Tanker';

  @override
  String get screenCreateShipmentBodyLowbed => 'Lowbed';

  @override
  String get screenCreateShipmentBodyClosedBox => 'Closed Box';

  @override
  String get screenCreateShipmentBodyOpenBox => 'Open Box';

  @override
  String get screenCreateShipmentBodyRefrigerated => 'Refrigerated';

  @override
  String get screenCreateShipmentAllowAltVehicle =>
      'Allow carriers to propose an alternative vehicle';

  @override
  String get screenCreateShipmentScheduleTitle => 'Schedule & Delivery';

  @override
  String get screenCreateShipmentLoadingDateLabel => 'Loading Date & Time';

  @override
  String get screenCreateShipmentDeliveryDateLabel => 'Delivery Deadline';

  @override
  String get screenCreateShipmentPricingTitle => 'Pricing Mode & Currency';

  @override
  String get screenCreateShipmentCurrencyLabel => 'Currency';

  @override
  String get screenCreateShipmentCurrencyYer => 'Yemeni Rial (YER)';

  @override
  String get screenCreateShipmentCurrencySar => 'Saudi Riyal (SAR)';

  @override
  String get screenCreateShipmentCurrencyUsd => 'US Dollar (USD)';

  @override
  String get screenCreateShipmentPricingModeLabel => 'Pricing Mode';

  @override
  String get screenCreateShipmentPricingOpenBidding =>
      'Open Bidding Marketplace';

  @override
  String get screenCreateShipmentPricingFixedPrice => 'Fixed Price';

  @override
  String get screenCreateShipmentDeclaredValueLabel =>
      'Declared Cargo Value (Optional)';

  @override
  String get screenCreateShipmentDeclaredValueHint => 'Enter estimated value';

  @override
  String get screenCreateShipmentVerifyBannerText =>
      'Publishing to the marketplace requires completing account verification';

  @override
  String get screenCreateShipmentVerifyNowBtn => 'Verify Now';

  @override
  String get screenCreateShipmentPhotosTitle => 'Cargo Photos - Required';

  @override
  String get screenCreateShipmentPhotosHint =>
      'Up to 4 photos · JPG, PNG formats up to 5 MB';

  @override
  String get screenCreateShipmentAddPhotoBtn => 'Add Photo';

  @override
  String screenCreateShipmentPhotoSampleName(int index) {
    return 'Cargo Photo #$index';
  }

  @override
  String get screenCreateShipmentDocsTitle => 'Supporting Documents - Optional';

  @override
  String get screenCreateShipmentDocsDropzoneTitle =>
      'Attach document (manifest, invoice, loading permit...)';

  @override
  String get screenCreateShipmentDocsHint => 'PDF, JPG formats up to 10 MB';

  @override
  String screenCreateShipmentDocSampleName(int index) {
    return 'Shipment_Manifest_$index.pdf';
  }

  @override
  String get screenCreateShipmentReadinessTitle => 'Readiness Summary';

  @override
  String get screenCreateShipmentReadinessCargoOk => 'Cargo details completed';

  @override
  String get screenCreateShipmentReadinessCargoPending =>
      'Cargo details not completed yet';

  @override
  String get screenCreateShipmentReadinessRouteOk =>
      'Loading & unloading route selected';

  @override
  String get screenCreateShipmentReadinessRoutePending =>
      'Route stops not completed yet';

  @override
  String get screenCreateShipmentReadinessTruckOk =>
      'Truck specifications completed';

  @override
  String get screenCreateShipmentReadinessTruckPending =>
      'Truck specifications not completed yet';

  @override
  String get errorCreateShipmentSelectCategory =>
      'Please select a cargo category';

  @override
  String get errorCreateShipmentCargoDetails =>
      'Please enter a cargo description or add at least one item';

  @override
  String get errorCreateShipmentWeight =>
      'Please enter a valid total weight greater than zero';

  @override
  String get errorCreateShipmentOriginStop =>
      'Please select the loading location';

  @override
  String get errorCreateShipmentDestStop =>
      'Please select the unloading location';

  @override
  String get errorCreateShipmentTruckType =>
      'Please select the required truck type';

  @override
  String get errorCreateShipmentTrailerOrBody =>
      'Please select the matching trailer or body type';

  @override
  String get errorCreateShipmentCustomVehicle =>
      'Please describe the custom vehicle';

  @override
  String get errorCreateShipmentLoadingDate =>
      'Please choose the loading date and time';

  @override
  String get errorCreateShipmentDeliveryDate =>
      'Please choose the delivery deadline';

  @override
  String get errorCreateShipmentPhotos =>
      'Please attach at least one cargo photo';

  @override
  String get screenCreateShipmentRegionLabel => 'Governorate / Region';

  @override
  String get screenCreateShipmentDistrictLabel => 'District / Zone (Optional)';

  @override
  String get screenCreateShipmentNoDistrictOption => 'No specific district';

  @override
  String get screenCreateShipmentCustomLocationLabel =>
      'Custom City / District Name';

  @override
  String get screenCreateShipmentCustomLocationHint =>
      'Enter exact town, port, or industrial zone name';

  @override
  String get screenCreateShipmentCountryLabel => 'Country';

  @override
  String get screenCreateShipmentLocationKindLabel => 'Location Scope';

  @override
  String get screenCreateShipmentLocationKindCities => 'Cities & Settlements';

  @override
  String get screenCreateShipmentLocationKindHubs => 'Major Logistics Hubs';

  @override
  String get screenCreateShipmentLogisticsHubLabel =>
      'Logistics Hub (Port / Crossing / Industrial Zone)';

  @override
  String get screenCreateShipmentHubPortBadge => 'Port';

  @override
  String get screenCreateShipmentHubBorderBadge => 'Border Crossing';

  @override
  String get screenCreateShipmentHubIndustrialBadge => 'Industrial Zone';

  @override
  String get screenCreateShipmentLocateFallbackToast =>
      'Default city applied because device GPS permission is unavailable';

  @override
  String get screenHomeShellNavHome => 'Home';

  @override
  String get screenHomeShellNavShipments => 'My Shipments';

  @override
  String get screenHomeShellNavWallet => 'Wallet';

  @override
  String get screenHomeShellNavAccount => 'My Account';

  @override
  String get screenAccountRoleShipper => 'Shipper';

  @override
  String get screenAccountPhoneLabel => 'Phone Number';

  @override
  String get screenAccountPhoneCopied => 'Phone number copied';

  @override
  String get screenAccountSectionInfo => 'Account Info';

  @override
  String get screenAccountShipperProfile => 'Shipper Profile';

  @override
  String get screenAccountAddressLocation => 'Address & Location';

  @override
  String get screenAccountSectionOps => 'Hamoula Operations';

  @override
  String get screenAccountMyLoads => 'My Loads';

  @override
  String get screenAccountMyWallet => 'My Wallet';

  @override
  String get screenAccountPrivacyTitle => 'Privacy & Security';

  @override
  String get screenAccountChangePassword => 'Change Password';

  @override
  String get screenAccountBiometricLogin => 'Use biometric sign-in';

  @override
  String get screenAccountBiometricPayment => 'Use biometric payment approval';

  @override
  String get screenAccountTerms => 'Terms & Conditions';

  @override
  String get screenAccountPrivacyPolicy => 'Privacy Policy';

  @override
  String get screenAccountSupportTitle => 'Support & Help';

  @override
  String get screenAccountCustomerService => 'Customer Support';

  @override
  String get screenAccountSocialMedia => 'Social Channels';

  @override
  String get screenAccountTollFree => 'Toll-Free Support';

  @override
  String get screenAccountServicePoints => 'Service Points';

  @override
  String get screenAccountCustomization => 'App Preferences';

  @override
  String get screenAccountShareApp => 'Share Hamoula App';

  @override
  String get screenAccountFeatureSoon =>
      'This feature will be available shortly.';

  @override
  String get screenAccountPrivacyPolicyBody =>
      'Hamoula protects your personal identity records and verification images under strict confidentiality. Uploaded documents are used solely for identity verification and never exposed publicly.';

  @override
  String get screenVerifyAccountTitle => 'Account Verification';

  @override
  String get screenVerifySectionHeading => 'Personal Identity Details';

  @override
  String get screenVerifyFullNameCardTitle => 'Full Name';

  @override
  String get screenVerifyIdCardSectionTitle => 'National ID Details';

  @override
  String get screenVerifyDocTypeLabel => 'Document Type';

  @override
  String get screenVerifyDocTypeValue => 'National ID';

  @override
  String get screenVerifyNationalityLabel => 'Nationality';

  @override
  String get screenVerifyNationalityPlaceholder => 'Select Nationality';

  @override
  String get screenVerifyIdNumberHint => 'National ID Number';

  @override
  String get screenVerifyIssuingAuthorityHint => 'Issuing Authority';

  @override
  String get screenVerifyIssueDateLabel => 'Issue Date';

  @override
  String get screenVerifyExpiryDateLabel => 'Expiry Date';

  @override
  String get screenVerifyPlaceOfBirthHint => 'Place of Birth';

  @override
  String get screenVerifyBirthDateLabel => 'Date of Birth';

  @override
  String get screenVerifyPhotosSectionTitle => 'National ID Photos';

  @override
  String get screenVerifyPhotoFrontTitle => 'ID Card Front Photo';

  @override
  String get screenVerifyPhotoFrontHint =>
      'Capture a clear front photo of your ID card';

  @override
  String get screenVerifyPhotoBackTitle => 'ID Card Back Photo';

  @override
  String get screenVerifyPhotoBackHint =>
      'Capture a clear back photo of your ID card';

  @override
  String get screenVerifyPhotoSelfieTitle => 'Selfie with ID Card';

  @override
  String get screenVerifyPhotoSelfieHint =>
      'Take a clear photo of your face while holding the ID card';

  @override
  String get screenVerifyPhotoAttachedLabel =>
      'Photo selected — tap to replace';

  @override
  String get screenVerifyPhotoSourceTitle => 'Choose Photo Source';

  @override
  String get screenVerifyPhotoSourceCamera => 'Take Photo with Camera';

  @override
  String get screenVerifyPhotoSourceGallery => 'Choose from Gallery';

  @override
  String get screenVerifyPhotoPickError =>
      'Could not process the selected photo. Please choose a valid image and try again.';

  @override
  String get screenVerifyPhotoProcessingLabel => 'Optimizing photo...';

  @override
  String get screenVerifySubmitBtn => 'Submit';

  @override
  String get screenVerifySubmittedToast =>
      'Identity verification submitted for review.';

  @override
  String get screenVerifyPhotoRequiredError =>
      'Please attach this photo to continue.';

  @override
  String get screenVerifyNationalityYemen => 'Yemen';

  @override
  String get screenVerifyNationalitySaudi => 'Saudi Arabia';

  @override
  String get screenVerifyNationalityUae => 'United Arab Emirates';

  @override
  String get screenVerifyNationalityOman => 'Oman';

  @override
  String get screenConnectivityBannerOfflineTitle => 'No internet connection';

  @override
  String get screenConnectivityBannerOfflineSubtitle =>
      'Your work stays saved. Updates will resume once connected.';

  @override
  String get screenConnectivityBannerRestoredMessage =>
      'Internet connection restored.';

  @override
  String get screenReauthSheetTitle => 'Session Expired';

  @override
  String get screenReauthSheetSubtitle =>
      'Enter your password to verify your identity and continue without losing your current work.';

  @override
  String get screenReauthSheetPhoneLabel => 'Registered Mobile Number';

  @override
  String get screenReauthSheetPasswordLabel => 'Password';

  @override
  String get screenReauthSheetPasswordHint => 'Enter your password';

  @override
  String get screenReauthSheetVerifyBtn => 'Verify & Continue';

  @override
  String get screenReauthSheetSignOutBtn => 'Sign Out';

  @override
  String get screenReauthSheetSuccessMessage =>
      'Session restored successfully.';

  @override
  String get screenLoginSessionExpiredNotice =>
      'Your session has expired. Please sign in again to continue.';

  @override
  String get screenPasswordResetSendOtpBtn => 'Send Verification Code';

  @override
  String screenOtpDevPreviewHint(String code) {
    return 'Development verification code: $code';
  }

  @override
  String screenOtpSubtitleDynamic(int count) {
    return 'Enter the $count-digit verification code sent to your mobile number';
  }

  @override
  String screenOtpIncompleteErrorDynamic(int count) {
    return 'Please enter the complete $count-digit verification code';
  }

  @override
  String get screenAccountCustomerCodeLabel => 'Customer Code';

  @override
  String get screenAccountCustomerCodeCopied => 'Customer code copied';

  @override
  String get screenRegisterTermsLoadingError =>
      'Unable to load active terms right now; please check your connection and try again.';

  @override
  String errorValidationPasswordMinLengthDynamic(int min) {
    return 'Password must be at least $min characters and include uppercase, lowercase letters, and a digit.';
  }

  @override
  String get screenOtpDeviceTitle => 'Verify New Device';

  @override
  String get screenOtpDeviceSubtitle =>
      'A sign-in from a new device was detected. Enter the verification code sent to your phone.';

  @override
  String get screenAccountSessionsMenu => 'Manage Devices';

  @override
  String get screenAccountDeleteMenu => 'Delete Account';

  @override
  String get screenSecurityBlockBackToLogin => 'Back to Sign In';

  @override
  String get screenSecurityBlockForgotPassword => 'Forgot Password?';

  @override
  String get screenSecurityBlockCreateAccount => 'Create New Account';

  @override
  String get screenSecurityBlockLockedTitle => 'Sign-In Temporarily Restricted';

  @override
  String get screenSecurityBlockLockedSubtitle =>
      'Sign-in attempts have been temporarily paused for security. Please try again later or reset your password.';

  @override
  String screenSecurityBlockLockedCountdown(int minutes) {
    return 'Time remaining: $minutes min';
  }

  @override
  String get screenSecurityBlockBannedTitle => 'Account Restricted';

  @override
  String get screenSecurityBlockBannedSubtitle =>
      'Access to this account has been restricted. Please contact support for assistance.';

  @override
  String get screenSecurityBlockSuspendedTitle => 'Portal Access Suspended';

  @override
  String get screenSecurityBlockSuspendedSubtitle =>
      'Access to this portal is temporarily suspended. Please contact support.';

  @override
  String get screenSecurityBlockRevokedTitle => 'Portal Access Revoked';

  @override
  String get screenSecurityBlockRevokedSubtitle =>
      'This account is no longer authorized to access this portal.';

  @override
  String get screenSecurityBlockDeletedTitle => 'Account Inactive';

  @override
  String get screenSecurityBlockDeletedSubtitle =>
      'This account is no longer available for sign-in. You can create a new account anytime.';

  @override
  String get screenPendingDeletionBadge => 'Pending Deletion';

  @override
  String get screenPendingDeletionTitle => 'Account Deletion Under Review';

  @override
  String get screenPendingDeletionSubtitle =>
      'Your account deletion request has been received and is under administrative review. You may cancel the request to restore access immediately.';

  @override
  String get screenPendingDeletionCancelBtn =>
      'Cancel Deletion & Restore Account';

  @override
  String get screenPendingDeletionSignOutBtn => 'Sign Out';

  @override
  String get screenChangePasswordTitle => 'Change Password';

  @override
  String get screenChangePasswordSubtitle =>
      'Use a strong password to protect your account.';

  @override
  String get screenChangePasswordCurrentLabel => 'Current Password';

  @override
  String get screenChangePasswordNewLabel => 'New Password';

  @override
  String get screenChangePasswordConfirmLabel => 'Confirm New Password';

  @override
  String get screenChangePasswordSubmitBtn => 'Save New Password';

  @override
  String get screenChangePasswordSuccess => 'Your password has been updated.';

  @override
  String get screenSessionsTitle => 'Manage Devices';

  @override
  String get screenSessionsSubtitle =>
      'Your primary device is protected and cannot be removed directly; you may set this device as primary or remove other devices.';

  @override
  String get screenSessionsEmpty => 'No trusted devices found.';

  @override
  String get screenSessionsPrimaryBadge => 'Primary Device';

  @override
  String get screenSessionsCurrentDeviceBadge => 'Current Device';

  @override
  String get screenSessionsActiveBadge => 'Active';

  @override
  String get screenSessionsLastLoginLabel => 'Last login';

  @override
  String get screenSessionsPlatformAndroid => 'Android';

  @override
  String get screenSessionsPlatformIos => 'iPhone';

  @override
  String get screenSessionsPlatformWeb => 'Web';

  @override
  String get screenSessionsPlatformOther => 'Device';

  @override
  String get screenSessionsRemoveBtn => 'Remove Device';

  @override
  String get screenSessionsRemoveTitle => 'Remove Device';

  @override
  String get screenSessionsRemoveSubtitle =>
      'Enter your current password to confirm removing this device from trusted devices.';

  @override
  String get screenSessionsLogoutOthersBtn => 'Log out from all other devices';

  @override
  String get screenSessionsPromoteBtn => 'Set as Primary Device';

  @override
  String get screenSessionsPromoteTitle => 'Set Primary Device';

  @override
  String get screenSessionsPromoteSubtitle =>
      'Enter your current password to confirm setting this device as your primary device.';

  @override
  String get screenSessionsCancelBtn => 'Cancel';

  @override
  String get screenSessionsConfirmBtn => 'Confirm';

  @override
  String get screenSessionsRemovedSuccess => 'Device removed successfully.';

  @override
  String get screenSessionsLogoutOthersSuccess =>
      'Logged out from all other devices successfully.';

  @override
  String get screenSessionsPromotedSuccess =>
      'This device has been set as your primary device.';

  @override
  String get screenAccountDeletionTitle => 'Request Account Deletion';

  @override
  String get screenAccountDeletionWarning =>
      'Operations will be paused immediately upon submission pending admin review until cancelled or permanently approved.';

  @override
  String get screenAccountDeletionReasonLabel => 'Deletion Reason (Optional)';

  @override
  String get screenAccountDeletionReasonHint =>
      'Share your reason if you wish...';

  @override
  String get screenAccountDeletionPasswordLabel => 'Confirm Current Password';

  @override
  String get screenAccountDeletionSubmitBtn => 'Submit Deletion Request';

  @override
  String get screenAccountDeletionSuccess =>
      'Your account deletion request has been submitted.';

  @override
  String get errorValidationActionSuccessFallback =>
      'Action completed successfully.';

  @override
  String get screenHomeRejectedTitle => 'Account Verification Rejected';

  @override
  String get screenHomeRejectedTapHint =>
      'Tap here to view details in Notifications';

  @override
  String screenHomeApprovedGreeting(String firstName) {
    return 'Welcome $firstName, your account is verified';
  }

  @override
  String get screenHomeRejectedBodyFallback =>
      'Please review your details and attachments, then resubmit.';

  @override
  String get screenHomeRejectedBtn => 'Edit & Resubmit';

  @override
  String get screenAccountTypeIndividual => 'Individual Shipper';

  @override
  String get screenAccountTypeBusiness => 'Business Shipper';

  @override
  String get screenAccountUpgradeBusinessTitle => 'Upgrade to Business Shipper';

  @override
  String get screenAccountUpgradeBusinessSubtitle =>
      'Verify commercial registration & tax card';

  @override
  String get screenAccountProfileDocumentsTitle => 'My Profile & Documents';

  @override
  String get screenAccountProfileDocumentsSubtitle =>
      'View approved documents & submit renewals';

  @override
  String get screenUpgradeBusinessTitle => 'Upgrade to Business Shipper';

  @override
  String get screenUpgradeBusinessEnterpriseLabel =>
      'Enterprise / Company Name';

  @override
  String get screenUpgradeBusinessEnterpriseHint =>
      'Enter enterprise name as in commercial registration';

  @override
  String get screenUpgradeBusinessCrNumberLabel =>
      'Commercial Registration Number';

  @override
  String get screenUpgradeBusinessCrExpiryLabel => 'CR Expiry Date';

  @override
  String get screenUpgradeBusinessDocsSectionTitle =>
      'Required Company Documents';

  @override
  String get screenUpgradeBusinessCrModeLabel =>
      'Commercial Registration Format';

  @override
  String get screenUpgradeBusinessCrModeImages => 'Images (Front & Back)';

  @override
  String get screenUpgradeBusinessCrModePdf => 'PDF File';

  @override
  String get screenUpgradeBusinessCrFrontLabel =>
      'Commercial Registration (Front)';

  @override
  String get screenUpgradeBusinessCrBackLabel =>
      'Commercial Registration (Back)';

  @override
  String get screenUpgradeBusinessCrPdfLabel => 'Commercial Registration (PDF)';

  @override
  String get screenUpgradeBusinessTaxCardLabel => 'Tax Card';

  @override
  String get screenUpgradeBusinessSubmitBtn => 'Submit Upgrade Request';

  @override
  String get screenUpgradeBusinessResubmitBtn => 'Resubmit Upgrade Request';

  @override
  String get screenUpgradeBusinessSubmitSuccess =>
      'Business upgrade request submitted for review.';

  @override
  String get screenProfileDocsTitle => 'My Profile & Documents';

  @override
  String get screenProfileDocsPersonalIdTitle => 'National ID';

  @override
  String get screenProfileDocsCompanyTitle => 'Company Documents';

  @override
  String get screenProfileDocsStatusVerified => 'Verified';

  @override
  String get screenProfileDocsStatusExpiringSoon => 'Expiring Soon';

  @override
  String get screenProfileDocsStatusExpired => 'Expired';

  @override
  String get screenProfileDocsStatusRejected => 'Rejected';

  @override
  String get screenProfileDocsUpdateBtn => 'Update Document';

  @override
  String get screenProfileDocsUpgradeHint =>
      'You can upgrade to Business Shipper after Personal ID approval.';

  @override
  String get errorValidationCompanyEnterpriseRequired =>
      'Please enter the enterprise name.';

  @override
  String get errorValidationCompanyCrNumberRequired =>
      'Please enter the commercial registration number.';

  @override
  String get errorValidationCompanyCrExpiryRequired =>
      'Please select the CR expiry date.';

  @override
  String get errorValidationCompanyCrExpired =>
      'Commercial registration expiry date cannot be in the past.';

  @override
  String get errorValidationCompanyCrFrontRequired =>
      'Please attach the commercial registration (front) photo.';

  @override
  String get errorValidationCompanyCrBackRequired =>
      'Please attach the commercial registration (back) photo.';

  @override
  String get errorValidationCompanyTaxCardRequired =>
      'Please attach the tax card photo.';

  @override
  String get errorValidationNoChangesToSubmit =>
      'No changes were made to the data or attachments.';

  @override
  String get dialogOfflineMessage => 'You are offline';

  @override
  String get dialogDataFetchErrorMessage => 'Unable to fetch data';

  @override
  String get dialogRetryBtn => 'Try again';

  @override
  String get dialogAcknowledgeBtn => 'OK';

  @override
  String get toastVerificationRejectedGeneral =>
      'Verification request rejected — check notifications';

  @override
  String get toastVerificationExpiringSoonGeneral =>
      'One of your documents is expiring soon — please update';

  @override
  String get toastVerificationExpiredGeneral =>
      'One of your documents has expired — please update';

  @override
  String toastSectionUpdateRejected(String sectionLabel) {
    return 'Update rejected for $sectionLabel — check notifications';
  }

  @override
  String toastSectionUpdateApproved(String sectionLabel) {
    return 'Update approved for $sectionLabel';
  }

  @override
  String get dialogSignOutConfirmTitle => 'Do you want to sign out?';

  @override
  String get dialogSignOutBackBtn => 'Back';

  @override
  String get dialogSignOutConfirmBtn => 'Confirm';

  @override
  String get dialogBackToHomeBtn => 'Back to Home';

  @override
  String get dialogDataUpdatedSuccess => 'Data updated successfully';

  @override
  String get dialogRequestUnderReview => 'The request is under review';

  @override
  String get screenVerifyUpdateDataBtn => 'Update Data';

  @override
  String get screenVerifyDateDay => 'Day';

  @override
  String get screenVerifyDateMonth => 'Month';

  @override
  String get screenVerifyDateYear => 'Year';

  @override
  String get screenVerifyDateCancel => 'Cancel';

  @override
  String get screenVerifyDateConfirm => 'Confirm';

  @override
  String get errorValidationInvalidIdNumber =>
      'ID number must contain only letters, digits, or \'-\'.';

  @override
  String get errorValidationUnderAge =>
      'Applicant must be at least 18 years old.';

  @override
  String get errorValidationIssueBeforeBirth =>
      'Issue date must be after birth date and not in the future.';

  @override
  String get errorValidationIssueInFuture =>
      'Issue date cannot be in the future.';

  @override
  String get errorValidationExpiryBeforeIssue =>
      'Expiry date must be after issue date.';

  @override
  String get errorValidationDocumentExpired =>
      'Document expiry date cannot be in the past.';

  @override
  String get screenAccountNationalId => 'National ID';

  @override
  String get screenAccountBusinessDocs => 'Business Documents';

  @override
  String get screenReauthDeviceOtpTitle => 'Device Verification';

  @override
  String get screenReauthDeviceOtpSubtitle =>
      'This device is no longer trusted. Enter the verification code sent to your mobile number to continue.';
}
