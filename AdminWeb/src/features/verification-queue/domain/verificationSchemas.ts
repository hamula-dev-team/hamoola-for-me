import type { VerificationRequestItem } from '../../../shared/admin/types.ts';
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

  return [];
}

export function getVerificationStageSteps(
  item: VerificationRequestItem,
): VerificationStageStep[] {
  const existingDocTypes = new Set(item.documents.map((d) => d.documentType));

  if (item.requestType === 'PERSONAL_ID') {
    return [
      {
        id: 'id-single',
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

export function validateVerifiedValues(
  item: VerificationRequestItem,
  specs: VerifiedFieldSpec[],
  values: Record<string, string>,
  isAr: boolean,
): string | null {
  for (const field of specs) {
    const val = (values[field.key] ?? '').trim();
    if (!val) {
      return isAr
        ? `يرجى إكمال حقل «${field.labelAr}» قبل الاعتماد.`
        : `Please complete "${field.labelEn}" before approving.`;
    }
  }

  const today = new Date().toISOString().slice(0, 10);

  if (item.requestType === 'PERSONAL_ID') {
    for (const nk of ['first_name', 'second_name', 'third_name', 'last_name']) {
      if ((values[nk] ?? '').trim().length < 2) {
        return isAr
          ? 'يجب أن يكون كل جزء من الاسم الرباعي من حرفين على الأقل.'
          : 'All four name parts must be at least 2 characters.';
      }
    }
    if (!/^[A-Za-z0-9-]+$/.test((values.id_number ?? '').trim())) {
      return isAr
        ? 'رقم الهوية يجب أن يحتوي على أحرف إنجليزية وأرقام وشرطة فقط.'
        : 'ID number must contain only alphanumeric characters and hyphens.';
    }
    if (values.id_issue_date <= values.date_of_birth) {
      return isAr
        ? 'تاريخ إصدار الهوية يجب أن يكون بعد تاريخ الميلاد.'
        : 'ID issue date must be after date of birth.';
    }
    if (values.id_expiry_date <= values.id_issue_date) {
      return isAr
        ? 'تاريخ انتهاء الهوية يجب أن يكون بعد تاريخ الإصدار.'
        : 'ID expiry date must be after issue date.';
    }
    if (values.id_expiry_date < today) {
      return isAr
        ? 'لا يمكن اعتماد هوية منتهية الصلاحية.'
        : 'Cannot approve an expired national ID.';
    }
  }

  if (item.requestType === 'DRIVER' && values.license_expiry_date < today) {
    return isAr
      ? 'لا يمكن اعتماد رخصة قيادة منتهية الصلاحية.'
      : 'Cannot approve an expired driver license.';
  }

  if (item.requestType === 'COMPANY') {
    if (values.cr_expiry_date < today) {
      return isAr
        ? 'لا يمكن اعتماد سجل تجاري منتهي الصلاحية.'
        : 'Cannot approve an expired commercial registration.';
    }
    if (
      item.subRoleLabel === 'TRANSPORT_PARTNER' &&
      values.transport_license_expiry_date < today
    ) {
      return isAr
        ? 'لا يمكن اعتماد ترخيص نقل منتهي الصلاحية.'
        : 'Cannot approve an expired transport license.';
    }
  }

  return null;
}
