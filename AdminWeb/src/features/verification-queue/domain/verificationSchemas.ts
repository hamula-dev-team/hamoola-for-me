import type {
  VerificationRequestItem,
  VerificationSectionType,
} from '../../../shared/admin/types.ts';
import {
  BODY_TYPES,
  LICENSE_CATEGORIES,
  NATIONALITY_OPTIONS,
  UNIT_TYPES,
  type VerifiedFieldOption,
  formatHumanValue,
} from '../../../shared/utils/humanValues.ts';

export {
  BODY_TYPES,
  LICENSE_CATEGORIES,
  NATIONALITY_OPTIONS,
  UNIT_TYPES,
  type VerifiedFieldOption,
  formatHumanValue,
};

export type VerifiedFieldKind = 'text' | 'date' | 'number' | 'select';

export interface VerifiedFieldSpec {
  key: string;
  labelAr: string;
  labelEn: string;
  kind: VerifiedFieldKind;
  locked?: boolean;
  options?: VerifiedFieldOption[];
  dir?: 'ltr' | 'rtl';
}

export interface VerificationStageStep {
  id: string;
  sectionType?: VerificationSectionType;
  titleAr: string;
  titleEn: string;
  cardTitleAr: string;
  cardTitleEn: string;
  docTypes: string[];
  fieldKeys: string[];
  visualCheckHintAr?: string;
  visualCheckHintEn?: string;
}

export function formatRequestTypeTitle(
  item: Pick<VerificationRequestItem, 'requestType' | 'subRoleLabel'>,
  isAr: boolean,
): string {
  if (item.requestType === 'DOSSIER') {
    const sub = formatHumanValue(item.subRoleLabel, isAr);
    return isAr ? `ملف التوثيق – ${sub}` : `Verification Dossier – ${sub}`;
  }
  if (item.requestType === 'PERSONAL_ID') {
    const role = formatHumanValue(item.subRoleLabel, isAr);
    return isAr ? `هوية شخصية – ${role}` : `Personal ID – ${role}`;
  }
  if (item.requestType === 'DRIVER') {
    const sub = formatHumanValue(item.subRoleLabel, isAr);
    return isAr ? `رخصة قيادة – ${sub}` : `Driver License – ${sub}`;
  }
  if (item.requestType === 'COMPANY') {
    const sub = formatHumanValue(item.subRoleLabel, isAr);
    return isAr ? `منشأة – ${sub}` : `Company – ${sub}`;
  }
  return item.requestType;
}

export function formatStatusLabel(
  status: VerificationRequestItem['status'],
  isAr: boolean,
): string {
  if (status === 'APPROVED') return isAr ? 'معتمد' : 'Approved';
  if (status === 'PARTIALLY_REJECTED') return isAr ? 'مرفوض جزئياً' : 'Partially Rejected';
  if (status === 'REJECTED') return isAr ? 'مرفوض' : 'Rejected';
  return isAr ? 'بانتظار المراجعة' : 'Pending Review';
}

export function getVerifiedFieldSpecs(
  item: VerificationRequestItem,
): VerifiedFieldSpec[] {
  if (item.requestType === 'PERSONAL_ID') {
    return [
      { key: 'first_name', labelAr: 'الاسم الأول', labelEn: 'First Name', kind: 'text' },
      { key: 'second_name', labelAr: 'اسم الأب', labelEn: 'Second Name', kind: 'text' },
      { key: 'third_name', labelAr: 'اسم الجد', labelEn: 'Third Name', kind: 'text' },
      { key: 'last_name', labelAr: 'اللقب / العائلة', labelEn: 'Last Name', kind: 'text' },
      {
        key: 'id_document_type',
        labelAr: 'نوع الوثيقة',
        labelEn: 'Document Type',
        kind: 'text',
        locked: true,
      },
      {
        key: 'nationality_code',
        labelAr: 'الجنسية',
        labelEn: 'Nationality',
        kind: 'select',
        options: NATIONALITY_OPTIONS,
      },
      {
        key: 'id_number',
        labelAr: 'رقم الهوية الوطنية',
        labelEn: 'National ID Number',
        kind: 'text',
        dir: 'ltr',
      },
      {
        key: 'id_issuing_authority',
        labelAr: 'جهة الإصدار',
        labelEn: 'Issuing Authority',
        kind: 'text',
      },
      {
        key: 'id_issue_date',
        labelAr: 'تاريخ الإصدار',
        labelEn: 'Issue Date',
        kind: 'date',
        dir: 'ltr',
      },
      {
        key: 'id_expiry_date',
        labelAr: 'تاريخ الانتهاء',
        labelEn: 'Expiry Date',
        kind: 'date',
        dir: 'ltr',
      },
      {
        key: 'place_of_birth',
        labelAr: 'مكان الميلاد',
        labelEn: 'Place of Birth',
        kind: 'text',
      },
      {
        key: 'date_of_birth',
        labelAr: 'تاريخ الميلاد',
        labelEn: 'Date of Birth',
        kind: 'date',
        dir: 'ltr',
      },
    ];
  }

  if (item.requestType === 'DRIVER') {
    return [
      {
        key: 'driver_type',
        labelAr: 'نوع السائق',
        labelEn: 'Driver Type',
        kind: 'text',
        locked: true,
      },
      {
        key: 'license_number',
        labelAr: 'رقم رخصة القيادة',
        labelEn: 'License Number',
        kind: 'text',
        dir: 'ltr',
      },
      {
        key: 'license_category',
        labelAr: 'فئة الرخصة',
        labelEn: 'License Category',
        kind: 'select',
        options: LICENSE_CATEGORIES,
      },
      {
        key: 'license_expiry_date',
        labelAr: 'تاريخ انتهاء الصلاحية',
        labelEn: 'License Expiry Date',
        kind: 'date',
        dir: 'ltr',
      },
    ];
  }

  if (item.requestType === 'COMPANY') {
    const base: VerifiedFieldSpec[] = [
      {
        key: 'company_role',
        labelAr: 'صفة المنشأة',
        labelEn: 'Company Role',
        kind: 'text',
        locked: true,
      },
      {
        key: 'enterprise_name',
        labelAr: 'اسم المنشأة',
        labelEn: 'Enterprise Name',
        kind: 'text',
      },
      {
        key: 'commercial_registration_number',
        labelAr: 'رقم السجل التجاري',
        labelEn: 'Commercial Registration No.',
        kind: 'text',
        dir: 'ltr',
      },
      {
        key: 'cr_expiry_date',
        labelAr: 'تاريخ انتهاء السجل',
        labelEn: 'CR Expiry Date',
        kind: 'date',
        dir: 'ltr',
      },
    ];

    if (item.subRoleLabel === 'TRANSPORT_PARTNER') {
      base.push(
        {
          key: 'transport_license_number',
          labelAr: 'رقم ترخيص النقل',
          labelEn: 'Transport License No.',
          kind: 'text',
          dir: 'ltr',
        },
        {
          key: 'transport_license_expiry_date',
          labelAr: 'تاريخ انتهاء الترخيص',
          labelEn: 'Transport License Expiry',
          kind: 'date',
          dir: 'ltr',
        },
      );
    }

    return base;
  }

  if (item.requestType === 'DOSSIER') {
    const secSet = new Set(item.sections.map((s) => s.sectionType));
    const specs: VerifiedFieldSpec[] = [];
    if (secSet.has('PERSONAL_ID') || item.submittedDraft.id_number) {
      specs.push(...getVerifiedFieldSpecs({ ...item, requestType: 'PERSONAL_ID' }));
    }
    if (secSet.has('DRIVER_LICENSE') || item.submittedDraft.license_number) {
      specs.push(...getVerifiedFieldSpecs({ ...item, requestType: 'DRIVER' }));
    }
    if (secSet.has('COMPANY_DOCS') || item.submittedDraft.enterprise_name) {
      specs.push(
        ...getVerifiedFieldSpecs({
          ...item,
          requestType: 'COMPANY',
          subRoleLabel: item.submittedDraft.company_role ?? item.subRoleLabel,
        }),
      );
    }
    if (
      secSet.has('TRANSPORT_LICENSE') &&
      !specs.some((s) => s.key === 'transport_license_number')
    ) {
      specs.push(
        {
          key: 'transport_license_number',
          labelAr: 'رقم ترخيص النقل',
          labelEn: 'Transport License No.',
          kind: 'text',
          dir: 'ltr',
        },
        {
          key: 'transport_license_expiry_date',
          labelAr: 'تاريخ انتهاء الترخيص',
          labelEn: 'Transport License Expiry',
          kind: 'date',
          dir: 'ltr',
        },
      );
    }
    return specs;
  }

  return [];
}

export function getVerificationStageSteps(
  item: VerificationRequestItem,
): VerificationStageStep[] {
  const existingDocTypes = new Set(item.documents.map((d) => d.documentType));

  if (item.requestType === 'DOSSIER') {
    const activeSectionTypes = new Set<VerificationSectionType>(
      item.sections
        .filter((s) => s.status !== 'NOT_SUBMITTED' && s.status !== 'DRAFT')
        .map((s) => s.sectionType),
    );
    const hasSection = (secType: VerificationSectionType, fallback: boolean) =>
      item.sections.length > 0 ? activeSectionTypes.has(secType) : fallback;
    const steps: VerificationStageStep[] = [];

    if (hasSection('PERSONAL_ID', Boolean(item.submittedDraft.id_number))) {
      steps.push({
        id: 'sec-PERSONAL_ID',
        sectionType: 'PERSONAL_ID',
        titleAr: 'الهوية الشخصية',
        titleEn: 'Personal ID',
        cardTitleAr: 'مراجعة بيانات الهوية الوطنية',
        cardTitleEn: 'National ID Review',
        docTypes: ['ID_FRONT', 'ID_BACK', 'SELFIE_WITH_ID'],
        fieldKeys: [
          'first_name',
          'second_name',
          'third_name',
          'last_name',
          'nationality_code',
          'id_number',
          'id_issuing_authority',
          'id_issue_date',
          'id_expiry_date',
          'place_of_birth',
          'date_of_birth',
        ],
      });
    }

    if (hasSection('DRIVER_LICENSE', Boolean(item.submittedDraft.license_number))) {
      steps.push({
        id: 'sec-DRIVER_LICENSE',
        sectionType: 'DRIVER_LICENSE',
        titleAr: 'رخصة القيادة',
        titleEn: 'Driver License',
        cardTitleAr: 'مراجعة بيانات رخصة القيادة',
        cardTitleEn: 'Driver License Review',
        docTypes: ['LICENSE_FRONT', 'LICENSE_BACK'],
        fieldKeys: [
          'driver_type',
          'license_number',
          'license_category',
          'license_expiry_date',
        ],
      });
    }

    if (hasSection('COMMERCIAL_GUARANTEE', existingDocTypes.has('COMMERCIAL_GUARANTEE'))) {
      steps.push({
        id: 'sec-COMMERCIAL_GUARANTEE',
        sectionType: 'COMMERCIAL_GUARANTEE',
        titleAr: 'الضمان التجاري',
        titleEn: 'Commercial Guarantee',
        cardTitleAr: 'مراجعة الضمان التجاري',
        cardTitleEn: 'Commercial Guarantee Review',
        docTypes: ['COMMERCIAL_GUARANTEE'],
        fieldKeys: [],
      });
    }

    if (hasSection('COMPANY_DOCS', Boolean(item.submittedDraft.enterprise_name))) {
      steps.push({
        id: 'sec-COMPANY_DOCS',
        sectionType: 'COMPANY_DOCS',
        titleAr: 'وثائق المنشأة',
        titleEn: 'Company Docs',
        cardTitleAr: 'مراجعة بيانات المنشأة والسجل التجاري',
        cardTitleEn: 'Company & CR Review',
        // Include each supported CR format so the reviewer can inspect the
        // complete submitted set; approval requirements are checked separately.
        docTypes: ['CR_PDF', 'CR_FRONT', 'CR_BACK', 'TAX_CARD'],
        fieldKeys: [
          'company_role',
          'enterprise_name',
          'commercial_registration_number',
          'cr_expiry_date',
        ],
      });
    }

    if (hasSection('TRANSPORT_LICENSE', existingDocTypes.has('TRANSPORT_LICENSE'))) {
      steps.push({
        id: 'sec-TRANSPORT_LICENSE',
        sectionType: 'TRANSPORT_LICENSE',
        titleAr: 'ترخيص النقل',
        titleEn: 'Transport License',
        cardTitleAr: 'مراجعة ترخيص النقل',
        cardTitleEn: 'Transport License Review',
        docTypes: ['TRANSPORT_LICENSE'],
        fieldKeys: ['transport_license_number', 'transport_license_expiry_date'],
      });
    }

    return steps;
  }

  if (item.requestType === 'PERSONAL_ID') {
    return [
      {
        id: 'id-single',
        sectionType: 'PERSONAL_ID',
        titleAr: 'بيانات الهوية الوطنية',
        titleEn: 'National ID',
        cardTitleAr: 'مراجعة بيانات الهوية الوطنية',
        cardTitleEn: 'National ID Review',
        docTypes: ['ID_FRONT', 'ID_BACK', 'SELFIE_WITH_ID'],
        fieldKeys: [
          'first_name',
          'second_name',
          'third_name',
          'last_name',
          'nationality_code',
          'id_number',
          'id_issuing_authority',
          'id_issue_date',
          'id_expiry_date',
          'place_of_birth',
          'date_of_birth',
        ],
      },
    ];
  }

  if (item.requestType === 'DRIVER') {
    const docTypes = ['LICENSE_FRONT', 'LICENSE_BACK'];
    if (existingDocTypes.has('COMMERCIAL_GUARANTEE')) {
      docTypes.push('COMMERCIAL_GUARANTEE');
    }
    return [
      {
        id: 'drv-single',
        sectionType: 'DRIVER_LICENSE',
        titleAr: 'رخصة القيادة',
        titleEn: 'Driver License',
        cardTitleAr: 'مراجعة بيانات رخصة القيادة',
        cardTitleEn: 'Driver License Review',
        docTypes,
        fieldKeys: [
          'driver_type',
          'license_number',
          'license_category',
          'license_expiry_date',
        ],
      },
    ];
  }

  if (item.requestType === 'COMPANY') {
    const crDocs = ['CR_PDF', 'CR_FRONT', 'CR_BACK'].filter((d) =>
      existingDocTypes.has(d),
    );
    const docTypes = [...(crDocs.length > 0 ? crDocs : ['CR_PDF']), 'TAX_CARD'];
    const fieldKeys = [
      'company_role',
      'enterprise_name',
      'commercial_registration_number',
      'cr_expiry_date',
    ];
    if (item.subRoleLabel === 'TRANSPORT_PARTNER') {
      docTypes.push('TRANSPORT_LICENSE');
      fieldKeys.push('transport_license_number', 'transport_license_expiry_date');
    }
    return [
      {
        id: 'cmp-single',
        sectionType: 'COMPANY_DOCS',
        titleAr: 'بيانات المنشأة والسجل',
        titleEn: 'Company & Registration',
        cardTitleAr: 'مراجعة بيانات المنشأة',
        cardTitleEn: 'Company Review',
        docTypes,
        fieldKeys,
      },
    ];
  }

  return [];
}

export type DossierPathwayKind =
  | 'INITIAL_VERIFICATION'
  | 'ACCOUNT_UPGRADE'
  | 'DOCUMENT_UPDATE';

export function resolveDossierPathwayKind(
  item: VerificationRequestItem,
): DossierPathwayKind {
  const hasApprovedPersonalId = item.sections.some(
    (s) => s.sectionType === 'PERSONAL_ID' && s.status === 'APPROVED',
  );
  const hasPendingCompanyOrDriver = item.sections.some(
    (s) =>
      (s.sectionType === 'COMPANY_DOCS' ||
        s.sectionType === 'DRIVER_LICENSE' ||
        s.sectionType === 'TRANSPORT_LICENSE') &&
      s.status === 'SUBMITTED',
  );
  if (
    item.subRoleLabel === 'BUSINESS_SHIPPER' &&
    hasApprovedPersonalId &&
    hasPendingCompanyOrDriver &&
    item.attemptNumber === 1
  ) {
    return 'ACCOUNT_UPGRADE';
  }
  const hasPreviouslyApprovedSection = item.sections.some(
    (s) => s.status === 'APPROVED',
  );
  if (item.attemptNumber > 1 && hasPreviouslyApprovedSection) {
    const hasRejectedSection = item.sections.some((s) => s.status === 'REJECTED');
    if (!hasRejectedSection) {
      return 'DOCUMENT_UPDATE';
    }
  }
  return 'INITIAL_VERIFICATION';
}

export interface ReadOnlyFieldGroup {
  id: string;
  titleAr: string;
  titleEn: string;
  fieldKeys: string[];
}

export function getReadOnlyFieldGroups(
  sectionType?: VerificationSectionType,
): ReadOnlyFieldGroup[] {
  if (sectionType === 'PERSONAL_ID') {
    return [
      {
        id: 'identity-name',
        titleAr: 'الاسم الرباعي والجنسية',
        titleEn: 'Full Name & Nationality',
        fieldKeys: [
          'first_name',
          'second_name',
          'third_name',
          'last_name',
          'nationality_code',
        ],
      },
      {
        id: 'identity-card',
        titleAr: 'بيانات البطاقة',
        titleEn: 'ID Card Details',
        fieldKeys: [
          'id_document_type',
          'id_number',
          'id_issuing_authority',
          'id_issue_date',
          'id_expiry_date',
        ],
      },
      {
        id: 'identity-birth',
        titleAr: 'بيانات الميلاد',
        titleEn: 'Birth Details',
        fieldKeys: ['place_of_birth', 'date_of_birth'],
      },
    ];
  }
  if (sectionType === 'DRIVER_LICENSE') {
    return [
      {
        id: 'driver-license',
        titleAr: 'بيانات رخصة القيادة',
        titleEn: 'Driver License Details',
        fieldKeys: [
          'driver_type',
          'license_number',
          'license_category',
          'license_expiry_date',
        ],
      },
    ];
  }
  if (sectionType === 'COMPANY_DOCS') {
    return [
      {
        id: 'company-docs',
        titleAr: 'بيانات المنشأة والسجل التجاري',
        titleEn: 'Company & CR Details',
        fieldKeys: [
          'company_role',
          'enterprise_name',
          'commercial_registration_number',
          'cr_expiry_date',
        ],
      },
    ];
  }
  if (sectionType === 'TRANSPORT_LICENSE') {
    return [
      {
        id: 'transport-license',
        titleAr: 'بيانات ترخيص النقل',
        titleEn: 'Transport License Details',
        fieldKeys: [
          'transport_license_number',
          'transport_license_expiry_date',
        ],
      },
    ];
  }
  return [];
}
