import { type FormEvent, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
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
import { IdentityAttachmentCard } from "../components/IdentityAttachmentCard.tsx";
import { ShipperShellLayout } from "../components/ShipperShellLayout.tsx";
import { VerificationStatusBadge } from "../components/VerificationStatusBadge.tsx";
import { usePreservedDocumentPreviews } from "../hooks/usePreservedDocumentPreviews.ts";
import {
  buildNationalityOptions,
  type PersonalIdField,
  validatePersonalIdSequential,
} from "../hooks/personalIdValidation.ts";

export function ProfileDocumentsPage() {
  const { t, i18n } = useTranslation(["verification", "common"]);
  const { user, submitIdentityVerification } = useShipperSession();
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

  if (!user) return null;

  const formKey = `${user.id}:${user.verificationRequestId ?? "none"}:${user.identity.status}:${user.identity.rejectionReason ?? ""}:${user.identity.idNumber}`;

  return (
    <ShipperShellLayout hideStatusBanner>
      <ProfileDocumentsWorkspace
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

interface ProfileDocumentsWorkspaceProps {
  t: ReturnType<typeof useTranslation<["verification", "common"]>>["t"];
  language: string;
  user: ShipperSessionUser;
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

function ProfileDocumentsWorkspace({
  t,
  language,
  user,
  nationalities,
  submitIdentityVerification,
}: ProfileDocumentsWorkspaceProps) {
  const { showToast } = useToast();
  const existing: IdentityRecordState = user.identity;
  const company = user.company;

  const isUnderReview =
    existing.status === "UNDER_REVIEW" || existing.isLockedForReview;
  const isApprovedValid =
    existing.status === "APPROVED" && existing.expiryStatus === "VALID";
  const isFinalRejection =
    existing.status === "REJECTED" &&
    (existing.rejectType === "FINAL" || !existing.canEdit);
  const effectiveIsLocked = isUnderReview || isApprovedValid || isFinalRejection;
  const showIdentityUpdateAction = existing.canUpdate && !effectiveIsLocked;

  const isCompanyApprovedValid =
    company.status === "APPROVED" && company.expiryStatus === "VALID";

  const [isExpanded, setIsExpanded] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  useActiveWorkScope(
    (isExpanded && !effectiveIsLocked) || isSubmitting,
    "shipper-profile-documents",
    { warnOnUnload: !effectiveIsLocked },
  );

  const preservedIdentityPreviews = usePreservedDocumentPreviews(
    existing.documents,
    isExpanded && !isApprovedValid && existing.documents.length > 0,
  );
  const preservedCompanyPreviews = usePreservedDocumentPreviews(
    company.documents,
    !isCompanyApprovedValid && company.documents.length > 0,
  );

  const [firstName, setFirstName] = useState(
    existing.firstName || user.firstName || "",
  );
  const [secondName, setSecondName] = useState(
    existing.secondName || user.secondName || "",
  );
  const [thirdName, setThirdName] = useState(
    existing.thirdName || user.thirdName || "",
  );
  const [lastName, setLastName] = useState(
    existing.lastName || user.lastName || "",
  );
  const [nationalityCode, setNationalityCode] = useState(
    existing.nationalityCode || "YE",
  );
  const [idNumber, setIdNumber] = useState(existing.idNumber || "");
  const [idIssuingAuthority, setIdIssuingAuthority] = useState(
    existing.idIssuingAuthority || "",
  );
  const [idIssueDate, setIdIssueDate] = useState(existing.idIssueDate || "");
  const [idExpiryDate, setIdExpiryDate] = useState(existing.idExpiryDate || "");
  const [placeOfBirth, setPlaceOfBirth] = useState(existing.placeOfBirth || "");
  const [dateOfBirth, setDateOfBirth] = useState(existing.dateOfBirth || "");

  const [idFront, setIdFront] = useState<UploadedDocMeta | null>(null);
  const [idBack, setIdBack] = useState<UploadedDocMeta | null>(null);
  const [selfieWithId, setSelfieWithId] = useState<UploadedDocMeta | null>(
    null,
  );

  const effectiveIdFront = idFront ?? preservedIdentityPreviews.ID_FRONT ?? null;
  const effectiveIdBack = idBack ?? preservedIdentityPreviews.ID_BACK ?? null;
  const effectiveSelfieWithId =
    selfieWithId ?? preservedIdentityPreviews.SELFIE_WITH_ID ?? null;

  const { activeError, showError, clearError } =
    useSequentialFormError<PersonalIdField>();

  const nationalityOptions = buildNationalityOptions(
    nationalities,
    language,
    (code) => t(`nationalities.${code}`, { ns: "common" }),
  );

  const initialValues = {
    firstName: (existing.firstName || user.firstName || "").trim(),
    secondName: (existing.secondName || user.secondName || "").trim(),
    thirdName: (existing.thirdName || user.thirdName || "").trim(),
    lastName: (existing.lastName || user.lastName || "").trim(),
    nationalityCode: (existing.nationalityCode || "YE").trim(),
    idNumber: (existing.idNumber || "").trim(),
    idIssuingAuthority: (existing.idIssuingAuthority || "").trim(),
    idIssueDate: (existing.idIssueDate || "").trim(),
    idExpiryDate: (existing.idExpiryDate || "").trim(),
    placeOfBirth: (existing.placeOfBirth || "").trim(),
    dateOfBirth: (existing.dateOfBirth || "").trim(),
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

  const hasExistingRecord =
    Boolean(user.verificationRequestId) || existing.status !== "NOT_SUBMITTED";
  const hasFileChanges = Boolean(
    idFront?.file || idBack?.file || selfieWithId?.file,
  );
  const hasChanges = hasTextChanges || hasFileChanges;

  const handleAccordionToggle = () => {
    setIsExpanded((prev) => !prev);
  };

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
      if (!isExpanded) {
        setIsExpanded(true);
      }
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

    if (!result.ok) {
      const apiMsg =
        result.errorMessage ??
        (result.errorKey
          ? t(result.errorKey, { ns: "common" })
          : t("errors.unknown", { ns: "common" }));
      showToast(
        apiMsg,
        result.errorCode === "Verification.PersonalId.Submit.LockedForReview"
          ? "warning"
          : "error",
      );
      return;
    }

    for (const doc of newUploads) {
      if (doc.previewUrl) {
        URL.revokeObjectURL(doc.previewUrl);
      }
    }
    setIdFront(null);
    setIdBack(null);
    setSelfieWithId(null);
    showToast(t("screens.ProfileDocumentsScreen.changesSavedToast"), "success");
  };

  const renderFieldInput = (
    field: PersonalIdField,
    label: string,
    value: string,
    onChange: (val: string) => void,
    options?: {
      type?: "text" | "date";
      tabular?: boolean;
      ltr?: boolean;
    },
  ) => {
    const isErr = activeError?.field === field;
    return (
      <div data-field-id={field} className="space-y-1.5 text-start">
        <label
          htmlFor={`pd-${field}`}
          className="block text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]"
        >
          {label}
        </label>
        <input
          id={`pd-${field}`}
          type={options?.type ?? "text"}
          dir={options?.ltr ? "ltr" : undefined}
          disabled={effectiveIsLocked}
          value={value}
          onFocus={clearError}
          onChange={(e) => {
            clearError();
            onChange(e.target.value);
          }}
          className={[
            "h-[44px] w-full rounded-[12px] border bg-[#F8FAFC] px-3 text-[13.5px] font-semibold text-[#0F172A] transition-colors duration-150 focus:outline-none dark:bg-[#0B1120] dark:text-[#F1F5F9]",
            isErr
              ? "border-[#DC2626] dark:border-[#F87171]"
              : "border-[#CBD5E1] focus:border-[#0F4C81] dark:border-[#293548] dark:focus:border-[#38BDF8]",
            options?.tabular ? "tabular-nums" : "",
          ].join(" ")}
        />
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
    <div className="mx-auto w-full max-w-[960px] space-y-6 py-2 text-start">
      {/* Minimal Breadcrumb & Page Title */}
      <header className="space-y-1">
        <nav className="flex items-center gap-1.5 text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
          <Link
            to="/dashboard"
            className="transition-colors hover:text-[#0F4C81] dark:hover:text-[#38BDF8]"
          >
            {t("screens.ProfileDocumentsScreen.breadcrumbParent")}
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-[#0F172A] dark:text-[#F1F5F9]">
            {t("screens.ProfileDocumentsScreen.title")}
          </span>
        </nav>
        <h1 className="text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
          {t("screens.ProfileDocumentsScreen.title")}
        </h1>
      </header>

      {/* Master Accordion Card */}
      <section className="rounded-[16px] border border-[#E2E8F0] bg-white dark:border-[#293548] dark:bg-[#131C31]">
        {/* Master Card Header (Collapsed & Expanded) */}
        <div className="flex min-h-[64px] items-center justify-between gap-3 px-5 py-3.5">
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              aria-expanded={isExpanded}
              aria-label={
                isExpanded
                  ? t("screens.ProfileDocumentsScreen.collapseCardAria")
                  : t("screens.ProfileDocumentsScreen.expandCardAria")
              }
              onClick={handleAccordionToggle}
              className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[10px] text-start focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C81] dark:focus-visible:ring-[#38BDF8]"
            >
              <AppIcon
                name="idCard"
                size="md"
                strokeWidth={1.5}
                className="shrink-0 text-[#0F4C81] dark:text-[#38BDF8]"
              />
              <span className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t("screens.ProfileDocumentsScreen.masterCardTitle")}
              </span>
            </button>

            <VerificationStatusBadge
              status={existing.status}
              expiryStatus={existing.expiryStatus}
            />

            <button
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              onClick={handleAccordionToggle}
              className="h-11 flex-1 cursor-pointer bg-transparent focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            {showIdentityUpdateAction && (
              <Link
                to="/verify-identity"
                className="rounded-xl border border-primary-border bg-primary-soft px-3 py-1.5 text-[12px] font-bold text-primary-text transition-colors hover:bg-primary/15"
              >
                {t("screens.ProfileDocumentsScreen.identityCard.updateButton")}
              </Link>
            )}
            <button
              type="button"
              aria-expanded={isExpanded}
              aria-label={
                isExpanded
                  ? t("screens.ProfileDocumentsScreen.collapseCardAria")
                  : t("screens.ProfileDocumentsScreen.expandCardAria")
              }
              onClick={handleAccordionToggle}
              className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[12px] text-[#64748B] transition-colors duration-150 hover:text-[#0F172A] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C81] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] dark:focus-visible:ring-[#38BDF8]"
            >
              <AppIcon
                name="chevronDown"
                size="md"
                strokeWidth={1.5}
                className={[
                  "transition-transform duration-[180ms] ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none",
                  isExpanded ? "rotate-180" : "rotate-0",
                ].join(" ")}
              />
            </button>
          </div>
        </div>

        {/* Master Card Expandable Body */}
        <div
          inert={!isExpanded ? true : undefined}
          aria-hidden={!isExpanded}
          className={[
            "grid transition-[grid-template-rows,opacity] duration-[180ms] ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none",
            isExpanded
              ? "grid-rows-[1fr] opacity-100"
              : "pointer-events-none grid-rows-[0fr] opacity-0",
          ].join(" ")}
        >
          <div className="overflow-hidden">
            <form
              noValidate
              onSubmit={handleSubmit}
              className="space-y-5 border-t border-[#E2E8F0] p-5 dark:border-[#293548]"
            >
              {/* Inner Sub-Card 1: Text & Dates (4x3 grid) */}
              <section className="space-y-4 rounded-[16px] border border-[#E2E8F0] bg-white p-5 dark:border-[#293548] dark:bg-[#131C31]">
                <div className="flex items-center gap-2.5">
                  <AppIcon
                    name="documentLines"
                    size="md"
                    strokeWidth={1.5}
                    className="shrink-0 text-[#0F4C81] dark:text-[#38BDF8]"
                  />
                  <h2 className="text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    {t(
                      "screens.ProfileDocumentsScreen.sections.textAndDatesTitle",
                    )}
                  </h2>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {/* Row 1: Four-part name */}
                  {renderFieldInput(
                    "firstName",
                    t("screens.ProfileDocumentsScreen.fields.firstName"),
                    firstName,
                    setFirstName,
                  )}
                  {renderFieldInput(
                    "secondName",
                    t("screens.ProfileDocumentsScreen.fields.secondName"),
                    secondName,
                    setSecondName,
                  )}
                  {renderFieldInput(
                    "thirdName",
                    t("screens.ProfileDocumentsScreen.fields.thirdName"),
                    thirdName,
                    setThirdName,
                  )}
                  {renderFieldInput(
                    "lastName",
                    t("screens.ProfileDocumentsScreen.fields.lastName"),
                    lastName,
                    setLastName,
                  )}

                  {/* Row 2: Document Type, Nationality, ID Number, Issuing Authority */}
                  <div className="space-y-1.5 text-start">
                    <label
                      htmlFor="pd-documentType"
                      className="block text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]"
                    >
                      {t("screens.ProfileDocumentsScreen.fields.documentType")}
                    </label>
                    <input
                      id="pd-documentType"
                      type="text"
                      readOnly
                      value={t(
                        "screens.ProfileDocumentsScreen.fields.documentTypeFixedValue",
                      )}
                      className="h-[44px] w-full cursor-default rounded-[12px] border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-[13.5px] font-semibold text-[#64748B] focus:outline-none dark:border-[#293548] dark:bg-[#0B1120] dark:text-[#94A3B8]"
                    />
                  </div>

                  <div
                    data-field-id="nationalityCode"
                    className="space-y-1.5 text-start"
                  >
                    <label
                      htmlFor="pd-nationalityCode"
                      className="block text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]"
                    >
                      {t("screens.ProfileDocumentsScreen.fields.nationality")}
                    </label>
                    <select
                      id="pd-nationalityCode"
                      disabled={effectiveIsLocked}
                      value={nationalityCode}
                      onFocus={clearError}
                      onChange={(e) => {
                        clearError();
                        setNationalityCode(e.target.value);
                      }}
                      className={[
                        "h-[44px] w-full cursor-pointer rounded-[12px] border bg-[#F8FAFC] px-3 text-[13.5px] font-semibold text-[#0F172A] transition-colors duration-150 focus:outline-none dark:bg-[#0B1120] dark:text-[#F1F5F9]",
                        activeError?.field === "nationalityCode"
                          ? "border-[#DC2626] dark:border-[#F87171]"
                          : "border-[#CBD5E1] focus:border-[#0F4C81] dark:border-[#293548] dark:focus:border-[#38BDF8]",
                      ].join(" ")}
                    >
                      <option value="">
                        {t(
                          "screens.ProfileDocumentsScreen.fields.nationalityPlaceholder",
                        )}
                      </option>
                      {nationalityOptions.map((opt) => (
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

                  {renderFieldInput(
                    "idNumber",
                    t("screens.ProfileDocumentsScreen.fields.idNumber"),
                    idNumber,
                    setIdNumber,
                    { tabular: true, ltr: true },
                  )}
                  {renderFieldInput(
                    "idIssuingAuthority",
                    t("screens.ProfileDocumentsScreen.fields.issuingAuthority"),
                    idIssuingAuthority,
                    setIdIssuingAuthority,
                  )}

                  {/* Row 3: Dates & Place of Birth */}
                  {renderFieldInput(
                    "idIssueDate",
                    t("screens.ProfileDocumentsScreen.fields.issueDate"),
                    idIssueDate,
                    setIdIssueDate,
                    { type: "date", tabular: true, ltr: true },
                  )}
                  {renderFieldInput(
                    "idExpiryDate",
                    t("screens.ProfileDocumentsScreen.fields.expiryDate"),
                    idExpiryDate,
                    setIdExpiryDate,
                    { type: "date", tabular: true, ltr: true },
                  )}
                  {renderFieldInput(
                    "placeOfBirth",
                    t("screens.ProfileDocumentsScreen.fields.placeOfBirth"),
                    placeOfBirth,
                    setPlaceOfBirth,
                  )}
                  {renderFieldInput(
                    "dateOfBirth",
                    t("screens.ProfileDocumentsScreen.fields.birthDate"),
                    dateOfBirth,
                    setDateOfBirth,
                    { type: "date", tabular: true, ltr: true },
                  )}
                </div>
              </section>

              {/* Inner Sub-Card 2: Attachments (hidden when approved & valid) */}
              {!isApprovedValid && (
                <section className="space-y-4 rounded-[16px] border border-[#E2E8F0] bg-white p-5 dark:border-[#293548] dark:bg-[#131C31]">
                  <div className="flex items-center gap-2.5">
                    <AppIcon
                      name="photoGallery"
                      size="md"
                      strokeWidth={1.5}
                      className="shrink-0 text-[#0F4C81] dark:text-[#38BDF8]"
                    />
                    <h2 className="text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      {t(
                        "screens.ProfileDocumentsScreen.sections.attachmentsTitle",
                      )}
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <IdentityAttachmentCard
                      docType="ID_FRONT"
                      label={t(
                        "screens.ProfileDocumentsScreen.attachments.ID_FRONT",
                      )}
                      placeholderIcon="idFrontPlaceholder"
                      value={effectiveIdFront}
                      readOnly={effectiveIsLocked}
                      errorText={
                        activeError?.field === "ID_FRONT"
                          ? t(activeError.messageKey, { ns: "common" })
                          : null
                      }
                      onSelectFile={(doc) => setIdFront(doc)}
                      onFileValidationError={(key) => showError("ID_FRONT", key)}
                      onInteract={clearError}
                    />

                    <IdentityAttachmentCard
                      docType="ID_BACK"
                      label={t(
                        "screens.ProfileDocumentsScreen.attachments.ID_BACK",
                      )}
                      placeholderIcon="idBackPlaceholder"
                      value={effectiveIdBack}
                      readOnly={effectiveIsLocked}
                      errorText={
                        activeError?.field === "ID_BACK"
                          ? t(activeError.messageKey, { ns: "common" })
                          : null
                      }
                      onSelectFile={(doc) => setIdBack(doc)}
                      onFileValidationError={(key) => showError("ID_BACK", key)}
                      onInteract={clearError}
                    />

                    <IdentityAttachmentCard
                      docType="SELFIE_WITH_ID"
                      label={t(
                        "screens.ProfileDocumentsScreen.attachments.SELFIE_WITH_ID",
                      )}
                      placeholderIcon="selfieWithIdPlaceholder"
                      value={effectiveSelfieWithId}
                      readOnly={effectiveIsLocked}
                      errorText={
                        activeError?.field === "SELFIE_WITH_ID"
                          ? t(activeError.messageKey, { ns: "common" })
                          : null
                      }
                      onSelectFile={(doc) => setSelfieWithId(doc)}
                      onFileValidationError={(key) =>
                        showError("SELFIE_WITH_ID", key)
                      }
                      onInteract={clearError}
                    />
                  </div>
                </section>
              )}

              {/* Unified Single Action Button */}
              {!effectiveIsLocked && (
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={[
                      "min-h-[44px] rounded-[12px] bg-[#0F4C81] px-6 py-2.5 text-[14px] font-bold text-white transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C81] dark:bg-[#0284C7] dark:focus-visible:ring-[#38BDF8]",
                      isSubmitting
                        ? "cursor-not-allowed opacity-60"
                        : "cursor-pointer hover:bg-[#0B3B64] dark:hover:bg-[#0369A1]",
                    ].join(" ")}
                  >
                    {isSubmitting
                      ? t("screens.ProfileDocumentsScreen.savingChangesButton")
                      : t("screens.ProfileDocumentsScreen.saveChangesButton")}
                  </button>
                </div>
              )}
            </form>
          </div>
        </div>
      </section>

      {/* Commercial Entity Documents Card (COMPANY_DOCS) */}
      <section className="rounded-[16px] border border-[#E2E8F0] bg-white p-5 dark:border-[#293548] dark:bg-[#131C31]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <AppIcon
              name="building"
              size="md"
              strokeWidth={1.5}
              className="shrink-0 text-[#0F4C81] dark:text-[#38BDF8]"
            />
            <span className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {t("screens.ProfileDocumentsScreen.companyCard.title")}
            </span>
            <VerificationStatusBadge
              status={company.status}
              expiryStatus={company.expiryStatus}
            />
          </div>

          {company.isPersonalIdVerified &&
            (company.status === "NOT_SUBMITTED" || company.canUpdate) && (
              <Link
                to="/upgrade-business"
                className="rounded-xl border border-primary-border bg-primary-soft px-3.5 py-2 text-[12.5px] font-bold text-primary-text transition-colors hover:bg-primary/15"
              >
                {company.status === "NOT_SUBMITTED"
                  ? t("screens.ProfileDocumentsScreen.companyCard.upgradeButton")
                  : t("screens.ProfileDocumentsScreen.companyCard.updateButton")}
              </Link>
            )}
        </div>

        <div className="mt-4 space-y-3 border-t border-[#E2E8F0] pt-4 dark:border-[#293548]">
          {company.status === "NOT_SUBMITTED" ? (
            <p className="text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
              {t("screens.ProfileDocumentsScreen.companyCard.emptyNote")}
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <div className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {t(
                      "screens.ProfileDocumentsScreen.companyCard.enterpriseNameLabel",
                    )}
                  </div>
                  <div className="mt-1 text-[14px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    {company.enterpriseName || "—"}
                  </div>
                </div>
                <div>
                  <div className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {t("screens.ProfileDocumentsScreen.companyCard.crNumberLabel")}
                  </div>
                  <div
                    dir="ltr"
                    className="mt-1 text-[14px] font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]"
                  >
                    {company.commercialRegistrationNumber || "—"}
                  </div>
                </div>
                <div>
                  <div className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {t("screens.ProfileDocumentsScreen.companyCard.crExpiryLabel")}
                  </div>
                  <div
                    dir="ltr"
                    className="mt-1 text-[14px] font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]"
                  >
                    {company.crExpiryDate || "—"}
                  </div>
                </div>
              </div>

              {!isCompanyApprovedValid &&
                Object.keys(preservedCompanyPreviews).length > 0 && (
                  <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2 md:grid-cols-4">
                    {Object.values(preservedCompanyPreviews).map((doc) => (
                      <div
                        key={doc.docType}
                        className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#293548] dark:bg-[#0B1120]"
                      >
                        <div className="text-[11.5px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                          {doc.docType}
                        </div>
                        {doc.previewUrl ? (
                          <img
                            src={doc.previewUrl}
                            alt={doc.docType}
                            className="mt-2 h-24 w-full rounded-lg object-cover"
                          />
                        ) : (
                          <div className="mt-2 truncate text-[12px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                            {doc.fileName}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

              <p className="text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
                {t("screens.ProfileDocumentsScreen.companyCard.independentNote")}
              </p>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
