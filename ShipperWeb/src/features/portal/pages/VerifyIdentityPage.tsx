import { type FormEvent, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import {
  fetchActiveNationalitiesApi,
  type NationalityCatalogDto,
} from "../../../shared/api/verificationApi.ts";
import { AppIcon } from "../../../shared/components/icons/AppIcon.tsx";
import {
  type IdentityRecordState,
  type ShipperSessionUser,
  type SubmitIdentityInput,
  type UploadedDocMeta,
  useShipperSession,
} from "../../../shared/session/shipperSession.ts";
import { useActiveWorkScope } from "../../../shared/session/sessionManager.ts";
import { useToast } from "../../../shared/toast/toastContext.ts";
import { useSequentialFormError } from "../../../shared/validation/useSequentialFormError.ts";
import { DocumentDropzone } from "../components/DocumentDropzone.tsx";
import { ShipperShellLayout } from "../components/ShipperShellLayout.tsx";
import { VerificationLifecycleStepper } from "../components/VerificationLifecycleStepper.tsx";
import { usePreservedDocumentPreviews } from "../hooks/usePreservedDocumentPreviews.ts";
import {
  buildNationalityOptions,
  type PersonalIdField,
  validatePersonalIdSequential,
} from "../hooks/personalIdValidation.ts";

export function VerifyIdentityPage() {
  const { t, i18n } = useTranslation(["verification", "common"]);
  const { user, submitIdentityVerification } = useShipperSession();
  useActiveWorkScope(Boolean(user), "shipper-verify-identity", { warnOnUnload: true });
  const [nationalities, setNationalities] = useState<NationalityCatalogDto[]>(
    [],
  );

  useEffect(() => {
    let active = true;
    void fetchActiveNationalitiesApi(i18n.language).then((res) => {
      if (!active || !res.ok || !res.data) return;
      setNationalities(res.data);
    });
    return () => {
      active = false;
    };
  }, [i18n.language]);

  const formKey = `${user?.id ?? "anon"}:${user?.verificationRequestId ?? "none"}:${user?.identity.status ?? "NONE"}:${user?.identity.rejectionReason ?? ""}:${user?.identity.idNumber ?? ""}`;

  return (
    <ShipperShellLayout>
      <VerifyIdentityForm
        key={formKey}
        t={t}
        language={i18n.language}
        user={user}
        nationalities={nationalities}
        submitIdentityVerification={submitIdentityVerification}
      />
    </ShipperShellLayout>
  );
}

interface VerifyIdentityFormProps {
  t: ReturnType<typeof useTranslation<["verification", "common"]>>["t"];
  language: string;
  user: ShipperSessionUser | null;
  nationalities: NationalityCatalogDto[];
  submitIdentityVerification: (
    input: SubmitIdentityInput,
  ) => Promise<{
    ok: boolean;
    errorCode?: string;
    errorMessage?: string;
    errorKey?: string;
  }>;
}

function VerifyIdentityForm({
  t,
  language,
  user,
  nationalities,
  submitIdentityVerification,
}: VerifyIdentityFormProps) {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const existing: IdentityRecordState | undefined = user?.identity;
  const isUnderReview =
    existing?.status === "UNDER_REVIEW" || Boolean(existing?.isLockedForReview);
  const isApprovedValid =
    existing?.status === "APPROVED" && existing.expiryStatus === "VALID";
  const isFinalRejection =
    existing?.status === "REJECTED" &&
    (existing.rejectType === "FINAL" || !existing.canEdit);
  const effectiveIsLocked = Boolean(
    isUnderReview || isApprovedValid || isFinalRejection,
  );
  const isRejected = existing?.status === "REJECTED";

  const preservedPreviews = usePreservedDocumentPreviews(
    existing?.documents,
    !isApprovedValid && Boolean(existing?.documents.length),
  );

  const [isSubmitting, setIsSubmitting] = useState(false);

  const [firstName, setFirstName] = useState(
    existing?.firstName || user?.firstName || "",
  );
  const [secondName, setSecondName] = useState(
    existing?.secondName || user?.secondName || "",
  );
  const [thirdName, setThirdName] = useState(
    existing?.thirdName || user?.thirdName || "",
  );
  const [lastName, setLastName] = useState(
    existing?.lastName || user?.lastName || "",
  );
  const [nationalityCode, setNationalityCode] = useState(
    existing?.nationalityCode || "YE",
  );
  const [idNumber, setIdNumber] = useState(existing?.idNumber || "");
  const [idIssuingAuthority, setIdIssuingAuthority] = useState(
    existing?.idIssuingAuthority || "",
  );
  const [idIssueDate, setIdIssueDate] = useState(existing?.idIssueDate || "");
  const [idExpiryDate, setIdExpiryDate] = useState(
    existing?.idExpiryDate || "",
  );
  const [placeOfBirth, setPlaceOfBirth] = useState(
    existing?.placeOfBirth || "",
  );
  const [dateOfBirth, setDateOfBirth] = useState(existing?.dateOfBirth || "");

  const [idFront, setIdFront] = useState<UploadedDocMeta | null>(null);
  const [idBack, setIdBack] = useState<UploadedDocMeta | null>(null);
  const [selfieWithId, setSelfieWithId] = useState<UploadedDocMeta | null>(
    null,
  );

  const effectiveIdFront = idFront ?? preservedPreviews.ID_FRONT ?? null;
  const effectiveIdBack = idBack ?? preservedPreviews.ID_BACK ?? null;
  const effectiveSelfieWithId =
    selfieWithId ?? preservedPreviews.SELFIE_WITH_ID ?? null;

  const { activeError, showError, clearError } =
    useSequentialFormError<PersonalIdField>();

  const hasExistingRecord = Boolean(
    user?.verificationRequestId ||
    (existing && existing.status !== "NOT_SUBMITTED"),
  );

  const initialValues = {
    firstName: (existing?.firstName || user?.firstName || "").trim(),
    secondName: (existing?.secondName || user?.secondName || "").trim(),
    thirdName: (existing?.thirdName || user?.thirdName || "").trim(),
    lastName: (existing?.lastName || user?.lastName || "").trim(),
    nationalityCode: (existing?.nationalityCode || "YE").trim(),
    idNumber: (existing?.idNumber || "").trim(),
    idIssuingAuthority: (existing?.idIssuingAuthority || "").trim(),
    idIssueDate: (existing?.idIssueDate || "").trim(),
    idExpiryDate: (existing?.idExpiryDate || "").trim(),
    placeOfBirth: (existing?.placeOfBirth || "").trim(),
    dateOfBirth: (existing?.dateOfBirth || "").trim(),
  };

  const hasTextChanges =
    firstName.trim() !== initialValues.firstName ||
    secondName.trim() !== initialValues.secondName ||
    thirdName.trim() !== initialValues.thirdName ||
    lastName.trim() !== initialValues.lastName ||
    nationalityCode.trim() !== initialValues.nationalityCode ||
    idNumber.trim() !== initialValues.idNumber ||
    idIssuingAuthority.trim() !== initialValues.idIssuingAuthority ||
    idIssueDate.trim() !== initialValues.idIssueDate ||
    idExpiryDate.trim() !== initialValues.idExpiryDate ||
    placeOfBirth.trim() !== initialValues.placeOfBirth ||
    dateOfBirth.trim() !== initialValues.dateOfBirth;

  const hasFileChanges = Boolean(
    idFront?.file || idBack?.file || selfieWithId?.file,
  );
  const hasChanges = hasTextChanges || hasFileChanges;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (effectiveIsLocked || isSubmitting) return;

    if (hasExistingRecord && !hasChanges) {
      showToast(
        t("screens.ProfileDocumentsScreen.noChangesToSubmit"),
        "warning",
      );
      return;
    }

    const validationFailure = validatePersonalIdSequential({
      firstName,
      secondName,
      thirdName,
      lastName,
      nationalityCode,
      idNumber,
      idIssuingAuthority,
      idIssueDate,
      idExpiryDate,
      placeOfBirth,
      dateOfBirth,
      idFront: effectiveIdFront,
      idBack: effectiveIdBack,
      selfieWithId: effectiveSelfieWithId,
    });

    if (validationFailure) {
      showError(validationFailure.field, validationFailure.messageKey);
      return;
    }

    const newUploads = [idFront, idBack, selfieWithId].filter(
      (doc): doc is UploadedDocMeta => Boolean(doc?.file),
    );
    if (!hasExistingRecord && newUploads.length !== 3) {
      return;
    }

    clearError();
    setIsSubmitting(true);
    const result = await submitIdentityVerification({
      firstName,
      secondName,
      thirdName,
      lastName,
      nationalityCode,
      idNumber,
      idIssuingAuthority,
      idIssueDate,
      idExpiryDate,
      placeOfBirth,
      dateOfBirth,
      documents: newUploads,
    });
    setIsSubmitting(false);

    if (result.ok) {
      for (const doc of newUploads) {
        if (doc.previewUrl) {
          URL.revokeObjectURL(doc.previewUrl);
        }
      }
      showToast(
        t("screens.ProfileDocumentsScreen.changesSavedToast"),
        "success",
      );
      navigate("/profile/documents", { replace: true });
      return;
    }

    const errMsg =
      result.errorMessage ||
      t(result.errorKey || "errors.unknown", { ns: "common" });
    showToast(
      errMsg,
      result.errorCode === "Verification.PersonalId.Submit.LockedForReview"
        ? "warning"
        : "error",
    );
  };

  const renderInput = (
    field: PersonalIdField,
    label: string,
    value: string,
    onChange: (val: string) => void,
    options?: {
      type?: "text" | "date";
      placeholder?: string;
      withPencil?: boolean;
      tabular?: boolean;
    },
  ) => {
    const isErr = activeError?.field === field;
    return (
      <div data-field-id={field} className="space-y-1.5 text-start">
        <label
          htmlFor={`vid-${field}`}
          className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1]"
        >
          {label}
        </label>
        <div
          className={[
            "flex items-center rounded-xl border bg-white px-3 transition-colors dark:bg-[#1E293B]",
            isErr
              ? "border-[#DC2626] ring-2 ring-[#DC2626]/15 dark:border-[#F87171]"
              : "border-[#CBD5E1] focus-within:border-[#0F4C81] focus-within:ring-2 focus-within:ring-[#0F4C81]/15 dark:border-[#334155] dark:focus-within:border-[#60A5FA]",
          ].join(" ")}
        >
          {options?.withPencil && (
            <AppIcon
              name="pencil"
              size="xs"
              className="me-2 shrink-0 text-[#94A3B8] dark:text-[#64748B]"
            />
          )}
          <input
            id={`vid-${field}`}
            type={options?.type ?? "text"}
            disabled={effectiveIsLocked}
            value={value}
            onFocus={clearError}
            onChange={(e) => {
              clearError();
              onChange(e.target.value);
            }}
            placeholder={options?.placeholder}
            className={[
              "h-11 w-full bg-transparent text-[14px] font-semibold text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none dark:text-[#F1F5F9] dark:placeholder:text-[#64748B]",
              options?.tabular ? "tabular-nums" : "",
            ].join(" ")}
          />
        </div>
        {isErr && (
          <p
            role="alert"
            className="text-[12px] font-semibold text-[#DC2626] dark:text-[#F87171]"
          >
            {t(activeError.messageKey, { ns: "common" })}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 text-start">
      {/* Breadcrumb & Header */}
      <header className="space-y-1.5">
        <p className="text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
          <Link
            to="/profile/documents"
            className="hover:text-[#0F4C81] dark:hover:text-[#60A5FA]"
          >
            {t("screens.VerifyIdentityScreen.breadcrumbParent")}
          </Link>{" "}
          /{" "}
          <span className="text-[#0F172A] dark:text-[#F1F5F9]">
            {t("screens.VerifyIdentityScreen.title")}
          </span>
        </p>
        <h1 className="text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
          {t("screens.VerifyIdentityScreen.heading")}
        </h1>
        <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
          {t("screens.VerifyIdentityScreen.subtitle")}
        </p>
      </header>

      <VerificationLifecycleStepper
        status={user?.verificationStatus ?? "UNVERIFIED"}
        attemptNumber={user?.verificationAttemptNumber ?? 0}
        submittedAt={user?.verificationSubmittedAt}
        reviewedAt={user?.verificationReviewedAt}
      />

      {isApprovedValid && (
        <div className="hamoola-fade-in flex items-center gap-2.5 rounded-xl border border-[#BBF7D0] bg-[#DCFCE7] px-4 py-3 text-[13px] font-bold text-[#15803D] dark:border-[#22C55E]/35 dark:bg-[#14532D]/40 dark:text-[#86EFAC]">
          <AppIcon name="shieldCheck" size="md" className="shrink-0" />
          <span>{t("screens.VerifyIdentityScreen.alreadyVerifiedNote")}</span>
        </div>
      )}

      {isUnderReview && (
        <div className="hamoola-fade-in flex items-center gap-2.5 rounded-xl border border-primary-border bg-primary-soft px-4 py-3 text-[13px] font-bold text-primary-text">
          <AppIcon name="clock" size="md" className="shrink-0" />
          <span>{t("screens.VerifyIdentityScreen.underReviewNote")}</span>
        </div>
      )}

      {isFinalRejection && (
        <div className="hamoola-fade-in flex items-center gap-2.5 rounded-xl border border-danger-border bg-danger-soft px-4 py-3 text-[13px] font-bold text-danger-strong">
          <AppIcon name="shieldAlert" size="md" className="shrink-0" />
          <span>{t("screens.ProfileDocumentsScreen.finalRejectionNote")}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {/* Card 1: Four-Part Name */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
          <h2 className="mb-4 text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t("screens.VerifyIdentityScreen.cards.fullNameTitle")}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {renderInput(
              "firstName",
              t("screens.VerifyIdentityScreen.fields.firstName"),
              firstName,
              setFirstName,
              { withPencil: true },
            )}
            {renderInput(
              "secondName",
              t("screens.VerifyIdentityScreen.fields.secondName"),
              secondName,
              setSecondName,
              { withPencil: true },
            )}
            {renderInput(
              "thirdName",
              t("screens.VerifyIdentityScreen.fields.thirdName"),
              thirdName,
              setThirdName,
              { withPencil: true },
            )}
            {renderInput(
              "lastName",
              t("screens.VerifyIdentityScreen.fields.lastName"),
              lastName,
              setLastName,
              { withPencil: true },
            )}
          </div>
        </section>

        {/* Card 2: National ID Card Details */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
          <h2 className="mb-4 text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t("screens.VerifyIdentityScreen.cards.idDetailsTitle")}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Fixed Document Type */}
            <div className="space-y-1.5 text-start">
              <label className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1]">
                {t("screens.VerifyIdentityScreen.fields.documentType")}
              </label>
              <div className="flex h-11 items-center rounded-xl border border-[#CBD5E1] bg-slate-50 px-3 text-[14px] font-bold text-[#0F172A] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9]">
                {t(
                  "screens.VerifyIdentityScreen.fields.documentTypeFixedValue",
                )}
              </div>
            </div>

            {/* Nationality Select */}
            <div data-field-id="nationalityCode" className="space-y-1.5">
              <label
                htmlFor="vid-nationality"
                className="block text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1]"
              >
                {t("screens.VerifyIdentityScreen.fields.nationality")}
              </label>
              <select
                id="vid-nationality"
                disabled={effectiveIsLocked}
                value={nationalityCode}
                onFocus={clearError}
                onChange={(e) => {
                  clearError();
                  setNationalityCode(e.target.value);
                }}
                className={[
                  "h-11 w-full rounded-xl border bg-white px-3 text-[14px] font-semibold text-[#0F172A] focus:outline-none dark:bg-[#1E293B] dark:text-[#F1F5F9]",
                  activeError?.field === "nationalityCode"
                    ? "border-[#DC2626] ring-2 ring-[#DC2626]/15 dark:border-[#F87171]"
                    : "border-[#CBD5E1] focus:border-[#0F4C81] focus:ring-2 focus:ring-[#0F4C81]/15 dark:border-[#334155] dark:focus:border-[#60A5FA]",
                ].join(" ")}
              >
                {buildNationalityOptions(nationalities, language, (code) =>
                  t(`nationalities.${code}`, { ns: "common" }),
                ).map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {activeError?.field === "nationalityCode" && (
                <p
                  role="alert"
                  className="text-[12px] font-semibold text-[#DC2626] dark:text-[#F87171]"
                >
                  {t(activeError.messageKey, { ns: "common" })}
                </p>
              )}
            </div>

            {renderInput(
              "idNumber",
              t("screens.VerifyIdentityScreen.fields.idNumber"),
              idNumber,
              setIdNumber,
              {
                placeholder: t(
                  "screens.VerifyIdentityScreen.fields.idNumberPlaceholder",
                ),
                tabular: true,
              },
            )}
            {renderInput(
              "idIssuingAuthority",
              t("screens.VerifyIdentityScreen.fields.issuingAuthority"),
              idIssuingAuthority,
              setIdIssuingAuthority,
              {
                placeholder: t(
                  "screens.VerifyIdentityScreen.fields.issuingAuthorityPlaceholder",
                ),
              },
            )}
            {renderInput(
              "idIssueDate",
              t("screens.VerifyIdentityScreen.fields.issueDate"),
              idIssueDate,
              setIdIssueDate,
              { type: "date", tabular: true },
            )}
            {renderInput(
              "idExpiryDate",
              t("screens.VerifyIdentityScreen.fields.expiryDate"),
              idExpiryDate,
              setIdExpiryDate,
              { type: "date", tabular: true },
            )}
            {renderInput(
              "placeOfBirth",
              t("screens.VerifyIdentityScreen.fields.placeOfBirth"),
              placeOfBirth,
              setPlaceOfBirth,
              {
                placeholder: t(
                  "screens.VerifyIdentityScreen.fields.placeOfBirthPlaceholder",
                ),
              },
            )}
            {renderInput(
              "dateOfBirth",
              t("screens.VerifyIdentityScreen.fields.birthDate"),
              dateOfBirth,
              setDateOfBirth,
              { type: "date", tabular: true },
            )}
          </div>
        </section>

        {/* Card 3: Attachments */}
        {!isApprovedValid && (
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
            <h2 className="mb-4 text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {t("screens.VerifyIdentityScreen.cards.attachmentsTitle")}
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <DocumentDropzone
                docType="ID_FRONT"
                title={t(
                  "screens.VerifyIdentityScreen.attachments.ID_FRONT.title",
                )}
                hint={t("screens.VerifyIdentityScreen.attachments.ID_FRONT.hint")}
                value={effectiveIdFront}
                disabled={effectiveIsLocked}
                errorText={
                  activeError?.field === "ID_FRONT"
                    ? t(activeError.messageKey, { ns: "common" })
                    : null
                }
                onSelectFile={setIdFront}
                onRemoveFile={() => setIdFront(null)}
                onFileValidationError={(errKey) => showError("ID_FRONT", errKey)}
                onInteract={clearError}
              />
              <DocumentDropzone
                docType="ID_BACK"
                title={t(
                  "screens.VerifyIdentityScreen.attachments.ID_BACK.title",
                )}
                hint={t("screens.VerifyIdentityScreen.attachments.ID_BACK.hint")}
                value={effectiveIdBack}
                disabled={effectiveIsLocked}
                errorText={
                  activeError?.field === "ID_BACK"
                    ? t(activeError.messageKey, { ns: "common" })
                    : null
                }
                onSelectFile={setIdBack}
                onRemoveFile={() => setIdBack(null)}
                onFileValidationError={(errKey) => showError("ID_BACK", errKey)}
                onInteract={clearError}
              />
              <DocumentDropzone
                docType="SELFIE_WITH_ID"
                title={t(
                  "screens.VerifyIdentityScreen.attachments.SELFIE_WITH_ID.title",
                )}
                hint={t(
                  "screens.VerifyIdentityScreen.attachments.SELFIE_WITH_ID.hint",
                )}
                value={effectiveSelfieWithId}
                disabled={effectiveIsLocked}
                errorText={
                  activeError?.field === "SELFIE_WITH_ID"
                    ? t(activeError.messageKey, { ns: "common" })
                    : null
                }
                onSelectFile={setSelfieWithId}
                onRemoveFile={() => setSelfieWithId(null)}
                onFileValidationError={(errKey) =>
                  showError("SELFIE_WITH_ID", errKey)
                }
                onInteract={clearError}
              />
            </div>
          </section>
        )}

        {!effectiveIsLocked && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="cursor-pointer rounded-xl bg-[#0F4C81] px-6 py-3 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#0B3B64] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#1D4ED8] dark:hover:bg-[#2563EB]"
            >
              {isSubmitting
                ? t("screens.VerifyIdentityScreen.submittingButton")
                : isRejected
                  ? t("screens.VerifyIdentityScreen.resubmitButton")
                  : t("screens.VerifyIdentityScreen.submitButton")}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
