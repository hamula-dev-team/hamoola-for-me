import { type FormEvent, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { AppIcon } from "../../../shared/components/icons/AppIcon.tsx";
import { usePartnerSession } from "../../../shared/session/partnerSession.ts";
import { useSequentialFormError } from "../../../shared/validation/useSequentialFormError.ts";
import { formatPhoneDisplay } from "../../../shared/validation/validators.ts";
import { AuthSplitShell } from "../components/AuthSplitShell.tsx";
import { AuthStepProgress } from "../components/AuthStepProgress.tsx";
import { OtpBoxesInput } from "../components/OtpBoxesInput.tsx";

type OtpField = "otp";
const RESEND_SECONDS = 45;

export function OtpVerificationPage() {
  const { t } = useTranslation(["partnerAuth", "common"]);
  const navigate = useNavigate();
  const { registrationDraft, updateRegistrationDraft } = usePartnerSession();

  const [otpDigits, setOtpDigits] = useState<string[]>([
    "",
    "",
    "",
    "",
    "",
    "",
  ]);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);

  const { activeError, showError, clearError } =
    useSequentialFormError<OtpField>();

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft]);

  if (!registrationDraft.phoneNumber) {
    return <Navigate to="/register" replace />;
  }

  const formattedCountdown = `00:${String(secondsLeft).padStart(2, "0")}`;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (otpDigits.join("").length < 6) {
      showError("otp", "validation.otp.incomplete");
      return;
    }

    clearError();
    updateRegistrationDraft({ otpVerified: true });
    navigate("/set-password");
  };

  return (
    <AuthSplitShell>
      <div className="space-y-5">
        <AuthStepProgress currentStep={2} />

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <header className="space-y-1.5 text-center">
            <h1 className="text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {t("screens.OtpScreen.title")}
            </h1>
            <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
              {t("screens.OtpScreen.subtitle")}
            </p>
          </header>

          {/* Entered Phone Display Pill */}
          <div className="my-5 flex items-center justify-between gap-3 rounded-xl border border-[#0F766E]/40 bg-[#0F766E]/10 px-4 py-3 dark:border-[#0F766E]/50 dark:bg-[#0F766E]/15">
            <span
              dir="ltr"
              className="text-[15px] font-bold tracking-wide text-[#0F172A] tabular-nums dark:text-[#F1F5F9]"
            >
              {formatPhoneDisplay(
                registrationDraft.countryCode,
                registrationDraft.phoneNumber,
              )}
            </span>
            <button
              type="button"
              onClick={() => navigate("/register")}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-[12px] font-medium text-[#0F766E] transition-colors hover:border-[#0F766E] dark:border-[#293548] dark:bg-[#131C31] dark:text-[#2DD4BF]"
            >
              <AppIcon name="pencil" size="xs" />
              <span>{t("screens.OtpScreen.editPhoneButton")}</span>
            </button>
          </div>

          <div data-field-id="otp" className="space-y-2 text-center">
            <OtpBoxesInput
              digits={otpDigits}
              hasError={activeError?.field === "otp"}
              onChangeDigits={setOtpDigits}
              onInteract={clearError}
            />
            {activeError?.field === "otp" && (
              <p
                role="alert"
                className="text-[12px] font-semibold text-[#EF4444]"
              >
                {t(activeError.messageKey, { ns: "common" })}
              </p>
            )}
          </div>

          <div className="mt-4 mb-6 flex items-center justify-center gap-1.5 text-[12.5px] font-medium text-[#64748B] dark:text-[#94A3B8]">
            <AppIcon name="clock" size="xs" />
            {secondsLeft > 0 ? (
              <span className="tabular-nums">
                {t("screens.OtpScreen.resendCountdown", {
                  time: formattedCountdown,
                })}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  clearError();
                  setOtpDigits(["", "", "", "", "", ""]);
                  setSecondsLeft(RESEND_SECONDS);
                }}
                className="cursor-pointer font-bold text-[#0F766E] hover:underline dark:text-[#2DD4BF]"
              >
                {t("screens.OtpScreen.resendAction")}
              </button>
            )}
          </div>

          <button
            type="submit"
            className="group flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 text-[15px] font-semibold text-white shadow-sm transition-colors hover:bg-[#0D655E]"
          >
            <span>{t("screens.OtpScreen.submitButton")}</span>
            <AppIcon
              name="arrowForward"
              size="sm"
              className="transition-transform rtl:rotate-180 rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1"
            />
          </button>
        </form>

        <p className="text-center text-[13.5px] font-medium text-[#64748B] dark:text-[#94A3B8]">
          {t("screens.OtpScreen.haveAccountPrefix")}{" "}
          <Link
            to="/login"
            className="font-semibold text-[#0F766E] hover:underline dark:text-[#2DD4BF]"
          >
            {t("screens.OtpScreen.loginLink")}
          </Link>
        </p>
      </div>
    </AuthSplitShell>
  );
}
