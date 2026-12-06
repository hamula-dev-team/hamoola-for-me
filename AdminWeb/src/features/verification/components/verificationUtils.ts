import type { UserProfileType, VerificationStatus, ProfileDocumentType, TransportUnitType } from '../types';

export function getProfileTypeLabel(type: UserProfileType): string {
  switch (type) {
    case 'Driver':
      return 'سائق شاحنة';
    case 'CommercialRequester':
      return 'تاجر / منشأة تجارية';
    case 'IndividualRequester':
      return 'مواطن / أفراد';
    case 'TransportOffice':
      return 'مكتب نقل بري';
    default:
      return type;
  }
}

export function getVerificationStatusInfo(status: VerificationStatus): {
  label: string;
  variant: 'success' | 'warning' | 'error' | 'info' | 'amber' | 'neutral';
} {
  switch (status) {
    case 'Submitted':
      return { label: 'بانتظار المراجعة', variant: 'info' };
    case 'UnderReview':
      return { label: 'قيد المراجعة', variant: 'warning' };
    case 'ClarificationRequested':
      return { label: 'مطلوب استيضاح', variant: 'amber' };
    case 'Approved':
      return { label: 'معتمد رسمياً', variant: 'success' };
    case 'Rejected':
      return { label: 'مرفوض', variant: 'error' };
    case 'Draft':
    default:
      return { label: 'مسودة', variant: 'neutral' };
  }
}

export function getDocumentTypeLabel(type: ProfileDocumentType): string {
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
    case 'DriverLicenseFront':
      return 'رخصة القيادة — الوجه الأمامي';
    case 'DriverLicenseBack':
      return 'رخصة القيادة — الوجه الخلفي';
    case 'VehicleFront':
    case 'TractorFront':
    case 'TrailerFront':
      return 'المركبة — صورة أمامية';
    case 'VehicleBack':
    case 'TractorBack':
    case 'TrailerBack':
      return 'المركبة — صورة خلفية';
    case 'VehicleSide':
    case 'TractorSide':
    case 'TrailerSide':
      return 'المركبة — صورة جانبية';
    case 'VehiclePlate':
    case 'TractorPlate':
    case 'TrailerPlate':
      return 'المركبة — صورة اللوحة';
    case 'VehicleRegistrationFront':
    case 'TractorRegistrationFront':
    case 'TrailerRegistrationFront':
      return 'كرت التسجيل — الوجه الأمامي';
    case 'VehicleRegistrationBack':
    case 'TractorRegistrationBack':
    case 'TrailerRegistrationBack':
      return 'كرت التسجيل — الوجه الخلفي';
    case 'VehicleOwnership':
    case 'TractorOwnership':
    case 'TrailerOwnership':
      return 'إثبات الملكية';
    case 'TransportLicenseDocument':
      return 'ترخيص مزاولة نشاط النقل';
    case 'CommercialRegistry':
      return 'السجل التجاري';
    case 'NationalId':
      return 'الهوية الوطنية / البطاقة الشخصية';
    case 'DriverLicense':
      return 'رخصة القيادة الرسمية';
    case 'VehicleRegistration':
      return 'كرت تسجيل المركبة';
    case 'TransportOfficeLicense':
      return 'ترخيص هيئة النقل';
    case 'Other':
    default:
      return 'وثيقة داعمة';
  }
}

export function getVerificationHistoryEventLabel(type: string, unitType?: TransportUnitType | null): string {
  const unitLabel = unitType === 'Tractor' ? 'القاطرة' : unitType === 'Trailer' ? 'المقطورة' : 'المركبة';
  switch (type) {
    case 'Submitted': return 'إرسال طلب التوثيق';
    case 'Approved': return 'اعتماد الملف';
    case 'Rejected': return 'رفض الطلب';
    case 'ClarificationRequested': return 'طلب استكمال بيانات';
    case 'Reopened': return 'إعادة فتح الطلب';
    case 'DraftedAfterApprovedChange': return 'تعديل بيانات معتمدة';
    case 'TransportUnitApproved': return `اعتماد ${unitLabel}`;
    case 'TransportUnitRejected': return `رفض ${unitLabel} وطلب تصحيحه`;
    case 'TransportUnitClarificationRequested': return `طلب استكمال ${unitLabel}`;
    case 'TransportUnitResubmitted': return `إعادة تقديم ${unitLabel}`;
    default: return type;
  }
}

export function getVerificationTargetFieldLabel(path: string, unitType?: TransportUnitType | null): string {
  const key = path.split('.').pop() ?? path;
  const unitLabel = unitType === 'Tractor' ? 'القاطرة' : unitType === 'Trailer' ? 'المقطورة' : 'المركبة';
  const labels: Record<string, string> = {
    FullName: 'الاسم الكامل', DocumentType: 'نوع الهوية', Nationality: 'الجنسية', DocumentNumber: 'رقم الهوية',
    IssuingAuthority: 'جهة الإصدار', IssueDate: 'تاريخ الإصدار', ExpiryDate: 'تاريخ الانتهاء', BirthPlace: 'مكان الميلاد',
    BirthDate: 'تاريخ الميلاد', BusinessName: 'اسم المنشأة', RegistrationNumber: 'رقم السجل التجاري', LegalForm: 'الشكل القانوني',
    BusinessActivity: 'النشاط التجاري', RegisteredAddress: 'العنوان المسجل', RenewalOrExpiryDate: 'تاريخ التجديد أو الانتهاء',
    TaxNumber: 'الرقم الضريبي', LicenseNumber: 'رقم الرخصة', LicenseType: 'نوع الرخصة', LicenseStatus: 'حالة الرخصة',
    VehicleType: 'نوع المركبة', MaximumCapacityKg: 'الحمولة القصوى', VolumeM3: 'السعة الحجمية', TrailerType: 'نوع المقطورة',
    Manufacturer: `ماركة ${unitLabel}`, Model: `موديل ${unitLabel}`, Year: `سنة صنع ${unitLabel}`, PlateNumber: `لوحة ${unitLabel}`,
    ChassisNumber: `شاصي ${unitLabel}`, Color: `لون ${unitLabel}`, BodyType: `هيكل ${unitLabel}`,
    RegistrationCardNumber: `رقم كرت تسجيل ${unitLabel}`, RegistrationIssueDate: `تاريخ إصدار كرت ${unitLabel}`,
    RegistrationExpiryDate: `تاريخ انتهاء كرت ${unitLabel}`, RegistrationIssuingAuthority: `جهة إصدار كرت ${unitLabel}`,
    OfficeName: 'اسم المكتب',
  };
  return labels[key] ?? path;
}
