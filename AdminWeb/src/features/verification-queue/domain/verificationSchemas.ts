import type { VerificationRequestItem } from '../../../shared/admin/types.ts';

export type VerifiedFieldKind = 'text' | 'date' | 'number' | 'select';

export interface VerifiedFieldOption {
  value: string;
  labelAr: string;
  labelEn: string;
}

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

export const NATIONALITY_OPTIONS: VerifiedFieldOption[] = [
  { value: 'YE', labelAr: 'اليمن', labelEn: 'Yemen' },
  { value: 'SA', labelAr: 'السعودية', labelEn: 'Saudi Arabia' },
  { value: 'AE', labelAr: 'الإمارات', labelEn: 'UAE' },
  { value: 'OM', labelAr: 'عُمان', labelEn: 'Oman' },
  { value: 'KW', labelAr: 'الكويت', labelEn: 'Kuwait' },
  { value: 'QA', labelAr: 'قطر', labelEn: 'Qatar' },
  { value: 'BH', labelAr: 'البحرين', labelEn: 'Bahrain' },
  { value: 'EG', labelAr: 'مصر', labelEn: 'Egypt' },
  { value: 'JO', labelAr: 'الأردن', labelEn: 'Jordan' },
];

export const LICENSE_CATEGORIES: VerifiedFieldOption[] = [
  { value: 'HEAVY_TRANSPORT', labelAr: 'نقل ثقيل', labelEn: 'Heavy Transport' },
  { value: 'MEDIUM_TRANSPORT', labelAr: 'نقل متوسط', labelEn: 'Medium Transport' },
  { value: 'PUBLIC_WORKS', labelAr: 'معدات وأشغال عامة', labelEn: 'Public Works' },
];

export const UNIT_TYPES: VerifiedFieldOption[] = [
  {
    value: 'TRACTOR_WITH_TRAILER',
    labelAr: 'قاطرة مع مقطورة',
    labelEn: 'Tractor with Trailer',
  },
  { value: 'HEAVY_TRUCK', labelAr: 'شاحنة ثقيلة', labelEn: 'Heavy Truck' },
  { value: 'DYNA', labelAr: 'دينا', labelEn: 'Dyna' },
  { value: 'DUMP_TRUCK', labelAr: 'شاحنة قلاب', labelEn: 'Dump Truck' },
  {
    value: 'REFRIGERATED_TRUCK',
    labelAr: 'شاحنة مبردة',
    labelEn: 'Refrigerated Truck',
  },
  { value: 'TANKER_TRUCK', labelAr: 'شاحنة صهريج', labelEn: 'Tanker Truck' },
  { value: 'TRACTOR', labelAr: 'رأس قاطرة', labelEn: 'Tractor' },
  { value: 'HEAVY_EQUIPMENT', labelAr: 'معدات ثقيلة', labelEn: 'Heavy Equipment' },
];

export const BODY_TYPES: VerifiedFieldOption[] = [
  { value: 'FLATBED', labelAr: 'سطحة', labelEn: 'Flatbed' },
  { value: 'CLOSED_BOX', labelAr: 'صندوق مغلق', labelEn: 'Closed Box' },
  {
    value: 'CONTAINER_CARRIER',
    labelAr: 'حامل حاويات',
    labelEn: 'Container Carrier',
  },
  { value: 'REFRIGERATED', labelAr: 'مبرد', labelEn: 'Refrigerated' },
  { value: 'DUMP', labelAr: 'قلاب', labelEn: 'Dump' },
  { value: 'TANKER', labelAr: 'صهريج', labelEn: 'Tanker' },
  { value: 'OPEN_SIDES', labelAr: 'جوانب مفتوحة', labelEn: 'Open Sides' },
  {
    value: 'EQUIPMENT_CARRIER',
    labelAr: 'حامل معدات',
    labelEn: 'Equipment Carrier',
  },
  { value: 'OTHER', labelAr: 'أخرى', labelEn: 'Other' },
];

const VALUE_LABELS: Record<string, { ar: string; en: string }> = {
  NATIONAL_ID: { ar: 'بطاقة هوية وطنية', en: 'National ID' },
  INDEPENDENT: { ar: 'سائق مستقل', en: 'Independent Driver' },
  FLEET: { ar: 'سائق أسطول', en: 'Fleet Driver' },
  BUSINESS_SHIPPER: { ar: 'شاحن تجاري', en: 'Business Shipper' },
  TRANSPORT_PARTNER: { ar: 'شركة نقل', en: 'Transport Partner' },
  DRIVER: { ar: 'سائق', en: 'Driver' },
  SHIPPER: { ar: 'شاحن', en: 'Shipper' },
  PARTNER: { ar: 'شركة نقل', en: 'Transport Partner' },
};

const ALL_OPTION_MAP: Record<string, VerifiedFieldOption> = Object.fromEntries(
  [...NATIONALITY_OPTIONS, ...LICENSE_CATEGORIES, ...UNIT_TYPES, ...BODY_TYPES].map(
    (opt) => [opt.value, opt],
  ),
);

export function formatHumanValue(raw: string | undefined, isAr: boolean): string {
  if (!raw) return '—';
  const opt = ALL_OPTION_MAP[raw];
  if (opt) return isAr ? opt.labelAr : opt.labelEn;
  const known = VALUE_LABELS[raw];
  if (known) return isAr ? known.ar : known.en;
  return raw;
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
  const unit = formatHumanValue(item.subRoleLabel, isAr);
  return isAr ? `مركبة – ${unit}` : `Vehicle – ${unit}`;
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

  return [
    {
      key: 'plate_number',
      labelAr: 'رقم اللوحة',
      labelEn: 'Plate Number',
      kind: 'text',
      dir: 'ltr',
    },
    {
      key: 'transport_unit_type',
      labelAr: 'وحدة النقل',
      labelEn: 'Transport Unit Type',
      kind: 'select',
      options: UNIT_TYPES,
    },
    {
      key: 'body_type',
      labelAr: 'نوع الهيكل',
      labelEn: 'Body Type',
      kind: 'select',
      options: BODY_TYPES,
    },
    {
      key: 'max_load_tons',
      labelAr: 'الحمولة القصوى (طن)',
      labelEn: 'Max Load (Tons)',
      kind: 'number',
      dir: 'ltr',
    },
    {
      key: 'registration_expiry_date',
      labelAr: 'تاريخ انتهاء الاستمارة',
      labelEn: 'Registration Expiry Date',
      kind: 'date',
      dir: 'ltr',
    },
  ];
}

export function getVerificationStageSteps(
  item: VerificationRequestItem,
): VerificationStageStep[] {
  const existingDocTypes = new Set(item.documents.map((d) => d.documentType));

  if (item.requestType === 'PERSONAL_ID') {
    return [
      {
        id: 'id-front',
        titleAr: 'الوجه الأمامي للهوية',
        titleEn: 'ID Front',
        cardTitleAr: 'مطابقة بيانات الوجه الأمامي',
        cardTitleEn: 'Front ID Details',
        docTypes: ['ID_FRONT'],
        fieldKeys: [
          'first_name',
          'second_name',
          'third_name',
          'last_name',
          'id_number',
          'date_of_birth',
        ],
      },
      {
        id: 'id-back',
        titleAr: 'الوجه الخلفي للهوية',
        titleEn: 'ID Back',
        cardTitleAr: 'مطابقة بيانات الإصدار والانتهاء',
        cardTitleEn: 'Back ID Details',
        docTypes: ['ID_BACK'],
        fieldKeys: [
          'nationality_code',
          'id_issuing_authority',
          'place_of_birth',
          'id_issue_date',
          'id_expiry_date',
        ],
      },
      {
        id: 'id-selfie',
        titleAr: 'التحقق الشخصي',
        titleEn: 'Selfie Check',
        cardTitleAr: 'التحقق من تطابق الوجه مع البطاقة',
        cardTitleEn: 'Face & ID Match',
        docTypes: ['SELFIE_WITH_ID'],
        fieldKeys: [],
        visualCheckHintAr:
          'تأكد من وضوح ملامح الوجه ومطابقتها لصورة البطاقة الوطنية في الخطوة السابقة.',
        visualCheckHintEn:
          'Verify that the applicant face clearly matches the national ID photo.',
      },
    ];
  }

  if (item.requestType === 'DRIVER') {
    const steps: VerificationStageStep[] = [
      {
        id: 'drv-front',
        titleAr: 'رخصة القيادة',
        titleEn: 'Driver License',
        cardTitleAr: 'مطابقة بيانات الرخصة',
        cardTitleEn: 'License Details',
        docTypes: ['LICENSE_FRONT'],
        fieldKeys: ['license_number', 'license_category', 'license_expiry_date'],
      },
      {
        id: 'drv-back',
        titleAr: 'الوجه الخلفي للرخصة',
        titleEn: 'License Back',
        cardTitleAr: 'تأكيد التصنيف والجهة الخلفية',
        cardTitleEn: 'Back Verification',
        docTypes: ['LICENSE_BACK'],
        fieldKeys: ['driver_type'],
        visualCheckHintAr:
          'راجع أي قيود أو ملاحظات مدونة في ظهر الرخصة قبل المتابعة.',
        visualCheckHintEn:
          'Inspect the reverse side of the driver license for endorsements or notes.',
      },
    ];

    if (existingDocTypes.has('COMMERCIAL_GUARANTEE')) {
      steps.push({
        id: 'drv-guarantee',
        titleAr: 'الضمان التجاري',
        titleEn: 'Commercial Guarantee',
        cardTitleAr: 'مطابقة سند الضمان التجاري',
        cardTitleEn: 'Commercial Guarantee',
        docTypes: ['COMMERCIAL_GUARANTEE'],
        fieldKeys: [],
        visualCheckHintAr:
          'تأكد من وضوح الضمان التجاري وسريانه باسم السائق المستقل.',
        visualCheckHintEn:
          'Verify that the commercial guarantee is valid and legible.',
      });
    }

    return steps;
  }

  if (item.requestType === 'COMPANY') {
    const crDocs = ['CR_PDF', 'CR_FRONT', 'CR_BACK'].filter((d) =>
      existingDocTypes.has(d),
    );
    const steps: VerificationStageStep[] = [
      {
        id: 'cmp-cr',
        titleAr: 'السجل التجاري',
        titleEn: 'Commercial Register',
        cardTitleAr: 'مطابقة بيانات السجل التجاري',
        cardTitleEn: 'Commercial Registration',
        docTypes: crDocs.length > 0 ? crDocs : ['CR_PDF'],
        fieldKeys: [
          'enterprise_name',
          'commercial_registration_number',
          'cr_expiry_date',
        ],
      },
      {
        id: 'cmp-tax',
        titleAr: 'البطاقة الضريبية',
        titleEn: 'Tax Card',
        cardTitleAr: 'مطابقة البطاقة الضريبية',
        cardTitleEn: 'Tax Card Verification',
        docTypes: ['TAX_CARD'],
        fieldKeys: ['company_role'],
        visualCheckHintAr:
          'تأكد من تطابق الاسم التجاري في البطاقة الضريبية مع السجل التجاري.',
        visualCheckHintEn:
          'Confirm the enterprise name on the tax card matches the commercial register.',
      },
    ];

    if (item.subRoleLabel === 'TRANSPORT_PARTNER') {
      steps.push({
        id: 'cmp-license',
        titleAr: 'ترخيص النقل',
        titleEn: 'Transport License',
        cardTitleAr: 'مطابقة ترخيص مزاولة النقل',
        cardTitleEn: 'Transport License Details',
        docTypes: ['TRANSPORT_LICENSE'],
        fieldKeys: ['transport_license_number', 'transport_license_expiry_date'],
      });
    }

    return steps;
  }

  return [
    {
      id: 'veh-body',
      titleAr: 'صور المركبة',
      titleEn: 'Vehicle Photos',
      cardTitleAr: 'مطابقة مواصفات المركبة',
      cardTitleEn: 'Vehicle Specifications',
      docTypes: ['VEHICLE_FRONT', 'VEHICLE_BACK', 'VEHICLE_SIDE'],
      fieldKeys: ['transport_unit_type', 'body_type'],
    },
    {
      id: 'veh-plate',
      titleAr: 'لوحة المركبة',
      titleEn: 'License Plate',
      cardTitleAr: 'مطابقة رقم اللوحة',
      cardTitleEn: 'Plate Verification',
      docTypes: ['VEHICLE_PLATE'],
      fieldKeys: ['plate_number'],
    },
    {
      id: 'veh-reg',
      titleAr: 'استمارة السير',
      titleEn: 'Registration Card',
      cardTitleAr: 'مطابقة بيانات الاستمارة',
      cardTitleEn: 'Registration Details',
      docTypes: ['REG_CARD_FRONT', 'REG_CARD_BACK'],
      fieldKeys: ['max_load_tons', 'registration_expiry_date'],
    },
  ];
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

  if (item.requestType === 'VEHICLE') {
    const load = Number(values.max_load_tons);
    if (!Number.isFinite(load) || load <= 0) {
      return isAr
        ? 'الحمولة القصوى يجب أن تكون رقماً أكبر من الصفر.'
        : 'Max load tons must be greater than zero.';
    }
    if (values.registration_expiry_date < today) {
      return isAr
        ? 'لا يمكن اعتماد استمارة مركبة منتهية الصلاحية.'
        : 'Cannot approve an expired vehicle registration.';
    }
  }

  return null;
}
