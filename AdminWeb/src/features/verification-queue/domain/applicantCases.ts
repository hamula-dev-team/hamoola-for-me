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
  PERSONAL_ID: 1,
  DRIVER: 2,
  COMPANY: 2,
  VEHICLE: 3,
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
  overallStatus: 'SUBMITTED' | 'APPROVED' | 'REJECTED';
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

export function getModuleTabTitle(
  item: VerificationRequestItem,
  isAr: boolean,
): string {
  if (item.requestType === 'PERSONAL_ID') {
    return item.subRoleLabel === 'PARTNER'
      ? isAr
        ? 'هوية الممثل'
        : 'Rep. Identity'
      : isAr
        ? 'الهوية الشخصية'
        : 'Personal ID';
  }
  if (item.requestType === 'DRIVER') {
    return item.subRoleLabel === 'INDEPENDENT'
      ? isAr
        ? 'رخصة القيادة والضمان'
        : 'License & Guarantee'
      : isAr
        ? 'رخصة القيادة'
        : 'Driver License';
  }
  if (item.requestType === 'COMPANY') {
    return isAr ? 'بيانات المنشأة والترخيص' : 'Company & License';
  }
  const plate = item.submittedDraft.plate_number;
  return plate
    ? isAr
      ? `المركبة (${plate})`
      : `Vehicle (${plate})`
    : isAr
      ? 'المركبة'
      : 'Vehicle';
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

    const companyMod = modules.find((m) => m.requestType === 'COMPANY');
    const driverMod = modules.find((m) => m.requestType === 'DRIVER');
    const idMod = modules.find((m) => m.requestType === 'PERSONAL_ID');
    const vehicleMods = modules.filter((m) => m.requestType === 'VEHICLE');

    const displayName =
      companyMod?.verifiedProfile?.enterprise_name ??
      companyMod?.submittedDraft.enterprise_name ??
      driverMod?.applicantName ??
      idMod?.applicantName ??
      modules[0].applicantName;

    const applicantPhone = modules[0].applicantPhone;

    let primaryFilterType: VerificationRequestType = 'PERSONAL_ID';
    let roleSummaryAr = 'شاحن فردي';
    let roleSummaryEn = 'Individual Shipper';

    if (companyMod) {
      primaryFilterType = 'COMPANY';
      roleSummaryAr = formatHumanValue(companyMod.subRoleLabel, true);
      roleSummaryEn = formatHumanValue(companyMod.subRoleLabel, false);
    } else if (driverMod) {
      primaryFilterType = 'DRIVER';
      roleSummaryAr = formatHumanValue(driverMod.subRoleLabel, true);
      roleSummaryEn = formatHumanValue(driverMod.subRoleLabel, false);
    } else if (vehicleMods.length > 0 && !idMod) {
      primaryFilterType = 'VEHICLE';
      roleSummaryAr = 'توثيق مركبة';
      roleSummaryEn = 'Vehicle Verification';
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

    const hasRejected = modules.some((m) => m.status === 'REJECTED');
    const hasSubmitted = modules.some((m) => m.status === 'SUBMITTED');
    const overallStatus: ApplicantCase['overallStatus'] = hasRejected
      ? 'REJECTED'
      : hasSubmitted
        ? 'SUBMITTED'
        : 'APPROVED';

    const hasResubmittedUpdate = modules.some(
      (m) => m.status === 'SUBMITTED' && m.attemptNumber > 1,
    );

    const isVehicleAdditionOrUpdate =
      vehicleMods.length > 0 && !companyMod && !driverMod;
    const isBusinessShipperUpgrade =
      companyMod?.subRoleLabel === 'BUSINESS_SHIPPER' &&
      idMod?.status === 'APPROVED';
    const hasAttemptGreaterThanOne = modules.some((m) => m.attemptNumber > 1);
    const isUpdateWorkstream =
      isVehicleAdditionOrUpdate ||
      isBusinessShipperUpgrade ||
      hasAttemptGreaterThanOne;

    const workstream: VerificationWorkstream = isUpdateWorkstream
      ? 'UPDATE_OR_RESUBMIT'
      : 'FIRST_TIME';

    let accountDocSummaryKey = 'queue.docSummaries.shipperId';
    if (companyMod) {
      accountDocSummaryKey =
        companyMod.subRoleLabel === 'TRANSPORT_PARTNER'
          ? 'queue.docSummaries.partnerCompany'
          : 'queue.docSummaries.businessShipper';
    } else if (driverMod) {
      accountDocSummaryKey =
        driverMod.subRoleLabel === 'INDEPENDENT'
          ? 'queue.docSummaries.driverIndependent'
          : 'queue.docSummaries.driverFleet';
    } else if (vehicleMods.length > 0) {
      accountDocSummaryKey = 'queue.docSummaries.vehicleReg';
    }

    let updatedDocumentLabelKey: string | null = null;
    let subBadgeTone: WorkstreamBadgeTone | null = null;

    if (workstream === 'UPDATE_OR_RESUBMIT') {
      if (isBusinessShipperUpgrade && companyMod?.attemptNumber === 1) {
        updatedDocumentLabelKey = 'queue.updatedBadges.upgradeBusinessShipper';
        subBadgeTone = 'emerald';
      } else if (
        isVehicleAdditionOrUpdate &&
        vehicleMods.every((v) => v.attemptNumber === 1)
      ) {
        updatedDocumentLabelKey = 'queue.updatedBadges.addVehicle';
        subBadgeTone = 'emerald';
      } else {
        subBadgeTone = 'amber';
        const targetUpdateMod =
          modules.find((m) => m.status === 'SUBMITTED' && m.attemptNumber > 1) ??
          modules.find((m) => m.requestType === 'VEHICLE') ??
          modules.find((m) => m.attemptNumber > 1);

        if (targetUpdateMod?.requestType === 'COMPANY') {
          updatedDocumentLabelKey = 'queue.updatedBadges.cr';
        } else if (targetUpdateMod?.requestType === 'VEHICLE') {
          updatedDocumentLabelKey = 'queue.updatedBadges.vehicleReg';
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
