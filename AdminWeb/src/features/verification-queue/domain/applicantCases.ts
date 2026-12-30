import type {
  VerificationRequestItem,
  VerificationRequestType,
} from '../../../shared/admin/types.ts';
import {
  formatHumanValue,
  getVerificationStageSteps,
  type VerificationStageStep,
} from './verificationSchemas.ts';

const MODULE_ORDER: Record<VerificationRequestType, number> = {
  DOSSIER: 0,
  PERSONAL_ID: 1,
  DRIVER: 2,
  COMPANY: 2,
};

export type VerificationWorkstream = 'FIRST_TIME' | 'UPDATE_OR_RESUBMIT';
export type WorkstreamBadgeTone = 'emerald' | 'amber';

export interface ApplicantCase {
  userId: string;
  displayName: string;
  applicantPhone: string;
  primaryFilterType: VerificationRequestType;
  roleSummaryAr: string;
  roleSummaryEn: string;
  accountDocSummaryKey: string;
  workstream: VerificationWorkstream;
  updatedDocumentLabelKey: string | null;
  subBadgeTone: WorkstreamBadgeTone | null;
  overallStatus: 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  hasResubmittedUpdate: boolean;
  latestDate: string;
  modules: VerificationRequestItem[];
}

export interface FlattenedCaseStep {
  moduleIndex: number;
  moduleItem: VerificationRequestItem;
  moduleTitleAr: string;
  moduleTitleEn: string;
  step: VerificationStageStep;
}

export type CanonicalRoleKey =
  | 'individualShipper'
  | 'businessShipper'
  | 'transportPartner'
  | 'independentDriver'
  | 'fleetDriver';

export function resolveCanonicalRoleKey(
  item: VerificationRequestItem,
): CanonicalRoleKey {
  const secTypes = new Set(item.sections.map((s) => s.sectionType));
  if (
    item.requestType === 'COMPANY' ||
    secTypes.has('COMPANY_DOCS') ||
    Boolean(item.submittedDraft.enterprise_name)
  ) {
    return item.subRoleLabel === 'TRANSPORT_PARTNER' ||
      item.subRoleLabel === 'PARTNER'
      ? 'transportPartner'
      : 'businessShipper';
  }
  if (
    item.requestType === 'DRIVER' ||
    secTypes.has('DRIVER_LICENSE') ||
    Boolean(item.submittedDraft.license_number)
  ) {
    return item.subRoleLabel === 'INDEPENDENT'
      ? 'independentDriver'
      : 'fleetDriver';
  }
  if (
    item.subRoleLabel === 'PARTNER' ||
    item.subRoleLabel === 'TRANSPORT_PARTNER'
  ) {
    return 'transportPartner';
  }
  return 'individualShipper';
}

const CANONICAL_ROLE_FALLBACK_LABELS: Record<
  CanonicalRoleKey,
  { ar: string; en: string }
> = {
  individualShipper: { ar: 'الشاحن العادي', en: 'Individual Shipper' },
  businessShipper: { ar: 'الشاحن التجاري', en: 'Business Shipper' },
  transportPartner: { ar: 'شريك النقل', en: 'Transport Partner' },
  independentDriver: { ar: 'سائق مستقل', en: 'Independent Driver' },
  fleetDriver: { ar: 'سائق أسطول', en: 'Fleet Driver' },
};

export function getModuleTabTitle(
  item: VerificationRequestItem,
  isAr: boolean,
): string {
  const key = resolveCanonicalRoleKey(item);
  return isAr
    ? CANONICAL_ROLE_FALLBACK_LABELS[key].ar
    : CANONICAL_ROLE_FALLBACK_LABELS[key].en;
}

export function groupRequestsIntoApplicantCases(
  requests: VerificationRequestItem[],
  isAr: boolean,
): ApplicantCase[] {
  const byUser = new Map<string, VerificationRequestItem[]>();

  for (const req of requests) {
    const existing = byUser.get(req.userId);
    if (existing) {
      existing.push(req);
    } else {
      byUser.set(req.userId, [req]);
    }
  }

  const cases: ApplicantCase[] = [];

  for (const [userId, rawModules] of byUser.entries()) {
    const modules = [...rawModules].sort((a, b) => {
      const diff = MODULE_ORDER[a.requestType] - MODULE_ORDER[b.requestType];
      if (diff !== 0) return diff;
      return a.submittedAt.localeCompare(b.submittedAt);
    });

    const dossierMod = modules.find((m) => m.requestType === 'DOSSIER');
    const companyMod = modules.find((m) => m.requestType === 'COMPANY');
    const driverMod = modules.find((m) => m.requestType === 'DRIVER');
    const idMod = modules.find((m) => m.requestType === 'PERSONAL_ID');

    const displayName =
      dossierMod?.submittedDraft.enterprise_name ??
      companyMod?.verifiedProfile?.enterprise_name ??
      companyMod?.submittedDraft.enterprise_name ??
      dossierMod?.applicantName ??
      driverMod?.applicantName ??
      idMod?.applicantName ??
      modules[0].applicantName;

    const applicantPhone = modules[0].applicantPhone;

    let primaryFilterType: VerificationRequestType = 'PERSONAL_ID';
    let roleSummaryAr = 'شاحن فردي';
    let roleSummaryEn = 'Individual Shipper';

    if (dossierMod) {
      const secTypes = new Set(dossierMod.sections.map((s) => s.sectionType));
      if (secTypes.has('COMPANY_DOCS') || dossierMod.submittedDraft.enterprise_name) {
        primaryFilterType = 'COMPANY';
        roleSummaryAr = formatHumanValue(dossierMod.subRoleLabel, true);
        roleSummaryEn = formatHumanValue(dossierMod.subRoleLabel, false);
      } else if (secTypes.has('DRIVER_LICENSE') || dossierMod.submittedDraft.license_number) {
        primaryFilterType = 'DRIVER';
        roleSummaryAr = formatHumanValue(dossierMod.subRoleLabel, true);
        roleSummaryEn = formatHumanValue(dossierMod.subRoleLabel, false);
      } else {
        primaryFilterType = 'PERSONAL_ID';
        roleSummaryAr =
          dossierMod.subRoleLabel === 'SHIPPER'
            ? 'شاحن فردي'
            : formatHumanValue(dossierMod.subRoleLabel, true);
        roleSummaryEn =
          dossierMod.subRoleLabel === 'SHIPPER'
            ? 'Individual Shipper'
            : formatHumanValue(dossierMod.subRoleLabel, false);
      }
    } else if (companyMod) {
      primaryFilterType = 'COMPANY';
      roleSummaryAr = formatHumanValue(companyMod.subRoleLabel, true);
      roleSummaryEn = formatHumanValue(companyMod.subRoleLabel, false);
    } else if (driverMod) {
      primaryFilterType = 'DRIVER';
      roleSummaryAr = formatHumanValue(driverMod.subRoleLabel, true);
      roleSummaryEn = formatHumanValue(driverMod.subRoleLabel, false);
    } else if (idMod) {
      primaryFilterType = 'PERSONAL_ID';
      roleSummaryAr =
        idMod.subRoleLabel === 'SHIPPER'
          ? 'شاحن فردي'
          : formatHumanValue(idMod.subRoleLabel, true);
      roleSummaryEn =
        idMod.subRoleLabel === 'SHIPPER'
          ? 'Individual Shipper'
          : formatHumanValue(idMod.subRoleLabel, false);
    }

    const hasRejected = modules.some(
      (m) => m.status === 'REJECTED' || m.status === 'PARTIALLY_REJECTED',
    );
    const hasSubmitted = modules.some((m) => m.status === 'SUBMITTED');
    const hasApproved = modules.some((m) => m.status === 'APPROVED');
    const overallStatus: ApplicantCase['overallStatus'] = hasSubmitted
      ? 'SUBMITTED'
      : hasRejected
        ? 'REJECTED'
        : hasApproved
          ? 'APPROVED'
          : 'CANCELLED';

    const hasResubmittedUpdate = modules.some(
      (m) => m.status === 'SUBMITTED' && m.attemptNumber > 1,
    );

    const isBusinessShipperUpgrade =
      (dossierMod?.subRoleLabel === 'BUSINESS_SHIPPER' &&
        dossierMod.sections.some(
          (s) => s.sectionType === 'PERSONAL_ID' && s.status === 'APPROVED',
        )) ||
      (companyMod?.subRoleLabel === 'BUSINESS_SHIPPER' &&
        idMod?.status === 'APPROVED');
    const hasAttemptGreaterThanOne = modules.some((m) => m.attemptNumber > 1);
    const isUpdateWorkstream =
      isBusinessShipperUpgrade || hasAttemptGreaterThanOne;

    const workstream: VerificationWorkstream = isUpdateWorkstream
      ? 'UPDATE_OR_RESUBMIT'
      : 'FIRST_TIME';

    let accountDocSummaryKey = 'queue.docSummaries.shipperId';
    if (dossierMod) {
      const secTypes = new Set(dossierMod.sections.map((s) => s.sectionType));
      if (secTypes.has('COMPANY_DOCS') || dossierMod.submittedDraft.enterprise_name) {
        accountDocSummaryKey =
          dossierMod.subRoleLabel === 'TRANSPORT_PARTNER' || dossierMod.subRoleLabel === 'PARTNER'
            ? 'queue.docSummaries.partnerCompany'
            : 'queue.docSummaries.businessShipper';
      } else if (secTypes.has('DRIVER_LICENSE') || dossierMod.submittedDraft.license_number) {
        accountDocSummaryKey =
          dossierMod.subRoleLabel === 'INDEPENDENT'
            ? 'queue.docSummaries.driverIndependent'
            : 'queue.docSummaries.driverFleet';
      }
    } else if (companyMod) {
      accountDocSummaryKey =
        companyMod.subRoleLabel === 'TRANSPORT_PARTNER' || companyMod.subRoleLabel === 'PARTNER'
          ? 'queue.docSummaries.partnerCompany'
          : 'queue.docSummaries.businessShipper';
    } else if (driverMod) {
      accountDocSummaryKey =
        driverMod.subRoleLabel === 'INDEPENDENT'
          ? 'queue.docSummaries.driverIndependent'
          : 'queue.docSummaries.driverFleet';
    }

    let updatedDocumentLabelKey: string | null = null;
    let subBadgeTone: WorkstreamBadgeTone | null = null;

    if (workstream === 'UPDATE_OR_RESUBMIT') {
      if (isBusinessShipperUpgrade && companyMod?.attemptNumber === 1) {
        updatedDocumentLabelKey = 'queue.updatedBadges.upgradeBusinessShipper';
        subBadgeTone = 'emerald';
      } else {
        subBadgeTone = 'amber';
        const targetUpdateMod =
          modules.find((m) => m.status === 'SUBMITTED' && m.attemptNumber > 1) ??
          modules.find((m) => m.attemptNumber > 1);

        if (targetUpdateMod?.requestType === 'COMPANY') {
          updatedDocumentLabelKey = 'queue.updatedBadges.cr';
        } else if (targetUpdateMod?.requestType === 'DRIVER') {
          updatedDocumentLabelKey = 'queue.updatedBadges.license';
        } else {
          updatedDocumentLabelKey = 'queue.updatedBadges.id';
        }
      }
    }

    const latestDate = modules
      .map((m) => m.submittedAt.slice(0, 10))
      .sort()
      .reverse()[0];

    cases.push({
      userId,
      displayName,
      applicantPhone,
      primaryFilterType,
      roleSummaryAr,
      roleSummaryEn,
      accountDocSummaryKey,
      workstream,
      updatedDocumentLabelKey,
      subBadgeTone,
      overallStatus,
      hasResubmittedUpdate,
      latestDate,
      modules,
    });
  }

  void isAr;
  return cases;
}

export function flattenCaseSteps(
  applicantCase: ApplicantCase,
  isAr: boolean,
): FlattenedCaseStep[] {
  const flat: FlattenedCaseStep[] = [];
  applicantCase.modules.forEach((mod, modIdx) => {
    const modSteps = getVerificationStageSteps(mod);
    const modTitleAr = getModuleTabTitle(mod, true);
    const modTitleEn = getModuleTabTitle(mod, false);
    for (const st of modSteps) {
      flat.push({
        moduleIndex: modIdx,
        moduleItem: mod,
        moduleTitleAr: modTitleAr,
        moduleTitleEn: modTitleEn,
        step: st,
      });
    }
  });
  void isAr;
  return flat;
}

export function formatRemainingCountdown(
  expiresAtIso: string | null | undefined,
  nowMs: number,
): { formatted: string; remainingMs: number; isWarning: boolean } | null {
  if (!expiresAtIso) return null;
  const expiresMs = Date.parse(expiresAtIso);
  if (Number.isNaN(expiresMs)) return null;
  const remainingMs = Math.max(0, expiresMs - nowMs);
  const totalSeconds = Math.floor(remainingMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return {
    formatted: `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`,
    remainingMs,
    isWarning: remainingMs <= 5 * 60 * 1000,
  };
}
