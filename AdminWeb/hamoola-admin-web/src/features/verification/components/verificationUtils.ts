import type {
  AccountType,
  DocumentAuditStatus,
  DraftSubjectType,
  ParsedSnapshotPayload,
  VerificationCaseStatus,
  VerificationDecisionType,
  VerificationDocumentType,
  VerificationProcessingStatus,
} from '../types';

export function getAccountTypeLabel(type: AccountType | string): string {
  switch (type) {
    case 'Customer':
      return 'عميل فرد';
    case 'IndividualMerchant':
      return 'تاجر فرد';
    case 'CompanyMerchant':
      return 'شركة تجارية';
    case 'Driver':
      return 'سائق شاحنة';
    case 'TransportOffice':
      return 'مكتب نقل بري';
    case 'TransportCompany':
      return 'شركة نقل';
    default:
      return type;
  }
}

export function getDraftSubjectTypeLabel(type?: DraftSubjectType | null): string | null {
  if (!type) return null;
  switch (type) {
    case 'PersonalIdentity':
      return 'الهوية الشخصية';
    case 'DriverLicense':
      return 'رخصة القيادة';
    case 'VehicleIntegrated':
      return 'مركبة متكاملة';
    case 'VehicleTractor':
      return 'قاطرة';
    case 'VehicleTrailer':
      return 'مقطورة';
    case 'IndividualMerchantCommercial':
      return 'السجل التجاري (تاجر فرد)';
    case 'CompanyMerchantCommercial':
      return 'السجل التجاري (شركة)';
    case 'TransportOfficeFoundation':
      return 'تأسيس مكتب نقل';
    case 'TransportOfficeCargoOfficeLicense':
      return 'ترخيص مكتب شحن';
    case 'TransportOfficeCargoAgencyLicense':
      return 'ترخيص وكالة شحن';
    case 'TransportCompanyFoundation':
      return 'تأسيس شركة نقل';
    case 'TransportCompanyLicense':
      return 'ترخيص شركة نقل';
    default:
      return type;
  }
}

export function getCaseStatusInfo(status: VerificationCaseStatus): {
  label: string;
  variant: 'success' | 'warning' | 'error' | 'info' | 'amber' | 'neutral';
} {
  switch (status) {
    case 'Open':
      return { label: 'مفتوحة للمراجعة', variant: 'info' };
    case 'Claimed':
      return { label: 'مستلمة — قيد المراجعة', variant: 'warning' };
    case 'Completed':
      return { label: 'معتمدة ومكتملة', variant: 'success' };
    case 'RejectedWaitingAction':
      return { label: 'مرفوضة — بانتظار المستخدم', variant: 'error' };
    case 'Reopened':
      return { label: 'أعيد فتحها', variant: 'amber' };
    default:
      return { label: status, variant: 'neutral' };
  }
}

export function getDocumentAuditStatusInfo(status: DocumentAuditStatus): {
  label: string;
  variant: 'success' | 'warning' | 'error' | 'info' | 'amber' | 'neutral';
} {
  switch (status) {
    case 'Accepted':
      return { label: 'مقبول', variant: 'success' };
    case 'Rejected':
      return { label: 'مرفوض', variant: 'error' };
    case 'RequiresResubmissionOrClarification':
      return { label: 'يتطلب إعادة رفع / توضيح', variant: 'amber' };
    case 'PendingReview':
    default:
      return { label: 'بانتظار الفحص', variant: 'neutral' };
  }
}

export function getDecisionTypeLabel(type: VerificationDecisionType): string {
  return type === 'IdentityApproved' ? 'اعتماد التوثيق' : 'رفض التوثيق وإعادة الفتح';
}

export function getProcessingStatusLabel(status: VerificationProcessingStatus): string {
  switch (status) {
    case 'PendingPromotion':
      return 'قيد الترقية والتفعيل';
    case 'Completed':
      return 'مكتمل التنفيذ';
    case 'PromotionFailed':
      return 'تعذر إتمام الترقية';
    case 'PendingDraftReopen':
      return 'قيد إعادة فتح المسودة';
    case 'DraftReopenFailed':
      return 'تعذر إعادة فتح المسودة';
    case 'RetryingUnderAdminOverride':
      return 'إعادة المحاولة بتجاوز إداري';
    default:
      return status;
  }
}

export function getDocumentTypeLabel(type: VerificationDocumentType | string): string {
  switch (type) {
    case 'PersonalPhoto':
      return 'الصورة الشخصية';
    case 'IdentityFront':
      return 'الهوية — الوجه الأمامي';
    case 'IdentityBack':
      return 'الهوية — الوجه الخلفي';
    case 'IdentitySelfie':
      return 'صورة التحقق الذاتي';
    case 'CommercialRegistryFront':
      return 'السجل التجاري — الوجه الأمامي';
    case 'CommercialRegistryBack':
      return 'السجل التجاري — الوجه الخلفي';
    case 'CommercialRegistryPdf':
      return 'ملف السجل التجاري';
    case 'TaxCard':
      return 'البطاقة الضريبية';
    case 'RepresentativeAuthorization':
      return 'تفويض الممثل';
    case 'LicenseFrontImage':
      return 'رخصة القيادة — الوجه الأمامي';
    case 'LicenseBackImage':
      return 'رخصة القيادة — الوجه الخلفي';
    case 'VehicleFrontImage':
      return 'المركبة — صورة أمامية';
    case 'VehicleBackImage':
      return 'المركبة — صورة خلفية';
    case 'VehicleSideImage':
      return 'المركبة — صورة جانبية';
    case 'VehiclePlateImage':
      return 'المركبة — صورة اللوحة';
    case 'RegistrationCardFront':
      return 'كرت التسجيل — الوجه الأمامي';
    case 'RegistrationCardBack':
      return 'كرت التسجيل — الوجه الخلفي';
    case 'OwnershipProofDocument':
      return 'إثبات الملكية';
    case 'TransportLicenseDocument':
      return 'ترخيص مزاولة نشاط النقل';
    case 'PrimaryCertificate':
      return 'شهادة الترخيص الأساسية';
    case 'OperationalEndorsement':
      return 'التصديق التشغيلي';
    case 'SupplementaryDocument':
      return 'مستند داعم';
    case 'CorrectionProof':
      return 'إثبات التصحيح';
    case 'Other':
    default:
      return type && type !== 'Other' ? type : 'وثيقة داعمة';
  }
}

function pickRecord(
  obj: Record<string, unknown>,
  ...keys: string[]
): Record<string, unknown> | null {
  for (const key of keys) {
    const val = obj[key];
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      return val as Record<string, unknown>;
    }
  }
  return null;
}

export function parseSnapshotPayload(payload?: string | null): ParsedSnapshotPayload {
  if (!payload || !payload.trim()) {
    return { raw: {} };
  }

  try {
    const parsed = JSON.parse(payload);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { raw: {} };
    }
    const raw = parsed as Record<string, unknown>;
    const vehicleData =
      (pickRecord(raw, 'vehicleData', 'VehicleData') as ParsedSnapshotPayload['vehicleData']) ??
      (raw.plateNumber || raw.chassisNumber || raw.make || raw.vehicleType || raw.trailerType
        ? (raw as ParsedSnapshotPayload['vehicleData'])
        : null);

    return {
      fullName: typeof raw.fullName === 'string' ? raw.fullName : undefined,
      accountType: typeof raw.accountType === 'string' ? raw.accountType : undefined,
      officeName: typeof raw.officeName === 'string' ? raw.officeName : null,
      companyName: typeof raw.companyName === 'string' ? raw.companyName : null,
      identityData: pickRecord(raw, 'identityData', 'IdentityData') as ParsedSnapshotPayload['identityData'],
      commercialRegistryData: pickRecord(
        raw,
        'commercialRegistryData',
        'CommercialRegistryData'
      ) as ParsedSnapshotPayload['commercialRegistryData'],
      representativeData: pickRecord(
        raw,
        'representativeData',
        'RepresentativeData'
      ) as ParsedSnapshotPayload['representativeData'],
      driverLicenseData: pickRecord(
        raw,
        'driverLicenseData',
        'DriverLicenseData'
      ) as ParsedSnapshotPayload['driverLicenseData'],
      vehicleData,
      transportLicenseData: pickRecord(
        raw,
        'transportLicenseData',
        'TransportLicenseData'
      ) as ParsedSnapshotPayload['transportLicenseData'],
      raw,
    };
  } catch {
    return { raw: {} };
  }
}
