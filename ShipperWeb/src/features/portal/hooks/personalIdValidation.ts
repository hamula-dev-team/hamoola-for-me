import type { NationalityCatalogDto } from "../../../shared/api/verificationApi.ts";
import type { UploadedDocMeta } from "../../../shared/session/shipperSession.ts";
import {
  ARAB_NATIONALITY_CODES,
  todayIsoDate,
  validateIdentityName,
  validateIdNumber,
} from "../../../shared/validation/validators.ts";

export type PersonalIdField =
  | "firstName"
  | "secondName"
  | "thirdName"
  | "lastName"
  | "nationalityCode"
  | "idNumber"
  | "idIssuingAuthority"
  | "idIssueDate"
  | "idExpiryDate"
  | "placeOfBirth"
  | "dateOfBirth"
  | "ID_FRONT"
  | "ID_BACK"
  | "SELFIE_WITH_ID"
  | "FORM";

export interface PersonalIdValidationValues {
  firstName: string;
  secondName: string;
  thirdName: string;
  lastName: string;
  nationalityCode: string;
  idNumber: string;
  idIssuingAuthority: string;
  idIssueDate: string;
  idExpiryDate: string;
  placeOfBirth: string;
  dateOfBirth: string;
  idFront: UploadedDocMeta | null;
  idBack: UploadedDocMeta | null;
  selfieWithId: UploadedDocMeta | null;
}

export interface SequentialValidationFailure {
  field: PersonalIdField;
  messageKey: string;
}

/**
 * Evaluates all National ID fields and attachments in strict visual reading order
 * (row-by-row, top-to-bottom), returning at most the first validation issue.
 */
export function validatePersonalIdSequential(
  values: PersonalIdValidationValues,
): SequentialValidationFailure | null {
  const nameChecks: Array<[PersonalIdField, string]> = [
    ["firstName", values.firstName],
    ["secondName", values.secondName],
    ["thirdName", values.thirdName],
    ["lastName", values.lastName],
  ];

  for (const [field, value] of nameChecks) {
    const nameError = validateIdentityName(value);
    if (nameError) {
      return { field, messageKey: nameError };
    }
  }

  if (!values.nationalityCode) {
    return {
      field: "nationalityCode",
      messageKey: "validation.identity.nationalityRequired",
    };
  }

  const idError = validateIdNumber(values.idNumber);
  if (idError) {
    return { field: "idNumber", messageKey: idError };
  }

  if (!values.idIssuingAuthority.trim()) {
    return {
      field: "idIssuingAuthority",
      messageKey: "validation.identity.issuingAuthorityRequired",
    };
  }

  if (!values.idIssueDate) {
    return {
      field: "idIssueDate",
      messageKey: "validation.identity.issueDateRequired",
    };
  }

  if (values.dateOfBirth && values.idIssueDate <= values.dateOfBirth) {
    return {
      field: "idIssueDate",
      messageKey: "validation.identity.issueBeforeBirth",
    };
  }

  if (!values.idExpiryDate) {
    return {
      field: "idExpiryDate",
      messageKey: "validation.identity.expiryDateRequired",
    };
  }

  if (values.idExpiryDate <= values.idIssueDate) {
    return {
      field: "idExpiryDate",
      messageKey: "validation.identity.expiryBeforeIssue",
    };
  }

  if (values.idExpiryDate < todayIsoDate()) {
    return {
      field: "idExpiryDate",
      messageKey: "validation.identity.expiredDocument",
    };
  }

  if (!values.placeOfBirth.trim()) {
    return {
      field: "placeOfBirth",
      messageKey: "validation.identity.placeOfBirthRequired",
    };
  }

  if (!values.dateOfBirth) {
    return {
      field: "dateOfBirth",
      messageKey: "validation.identity.birthDateRequired",
    };
  }

  if (values.idIssueDate <= values.dateOfBirth) {
    return {
      field: "dateOfBirth",
      messageKey: "validation.identity.issueBeforeBirth",
    };
  }

  if (!values.idFront) {
    return {
      field: "ID_FRONT",
      messageKey: "validation.identity.idFrontRequired",
    };
  }

  if (!values.idBack) {
    return {
      field: "ID_BACK",
      messageKey: "validation.identity.idBackRequired",
    };
  }

  if (!values.selfieWithId) {
    return {
      field: "SELFIE_WITH_ID",
      messageKey: "validation.identity.selfieRequired",
    };
  }

  return null;
}

export function buildNationalityOptions(
  catalog: NationalityCatalogDto[],
  language: string,
  translateFallback: (code: string) => string,
): Array<{ code: string; label: string }> {
  const isEnglish = language.toLowerCase().startsWith("en");
  if (catalog.length > 0) {
    return catalog.map((item) => ({
      code: item.code,
      label: isEnglish ? item.nameEn : item.nameAr,
    }));
  }

  return ARAB_NATIONALITY_CODES.map((code) => ({
    code,
    label: translateFallback(code),
  }));
}
