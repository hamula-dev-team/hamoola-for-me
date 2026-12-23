import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { ThemeToggleIconButton } from "../../../shared/components/ThemeToggleIconButton.tsx";
import {
  AppIcon,
  type AppIconName,
} from "../../../shared/components/icons/AppIcon.tsx";
import { useShipperSession } from "../../../shared/session/shipperSession.ts";
import {
  buildVerificationEventKey,
  dismissSidebarPulse,
  isSidebarPulseDismissed,
} from "../../../shared/session/verificationPulseState.ts";

interface ShipperShellLayoutProps {
  children: ReactNode;
  hideStatusBanner?: boolean;
}

export function ShipperShellLayout({
  children,
  hideStatusBanner = false,
}: ShipperShellLayoutProps) {
  const { t } = useTranslation(["verification", "common"]);
  const navigate = useNavigate();
  const { user, signOut } = useShipperSession();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pulseEventKey = buildVerificationEventKey(user);
  const [dismissedKey, setDismissedKey] = useState<string | null>(() =>
    pulseEventKey && isSidebarPulseDismissed(pulseEventKey)
      ? pulseEventKey
      : null,
  );
  const activeSidebarPulseStatus =
    user &&
    pulseEventKey &&
    dismissedKey !== pulseEventKey &&
    !isSidebarPulseDismissed(pulseEventKey) &&
    (user.identity.status === "REJECTED" || user.identity.status === "APPROVED")
      ? user.identity.status
      : null;

  const fullDisplayName = [
    user?.firstName,
    user?.secondName,
    user?.thirdName,
    user?.lastName,
  ]
    .filter(Boolean)
    .join(" ");

  const navItems: Array<{ to: string; label: string; icon: AppIconName }> = [
    {
      to: "/dashboard",
      label: t("nav.dashboard", { ns: "common" }),
      icon: "home",
    },
    {
      to: "/shipments",
      label: t("nav.shipments", { ns: "common" }),
      icon: "packageBox",
    },
    {
      to: "/profile/documents",
      label: t("nav.documents", { ns: "common" }),
      icon: "fileText",
    },
    {
      to: "/profile/security",
      label: t("nav.accountSecurity", { ns: "common" }),
      icon: "lock",
    },
  ];

  const handleSignOut = () => {
    signOut();
    navigate("/login", { replace: true });
  };

  const renderStatusBanner = () => {
    if (!user) return null;

    if (user.verificationStatus === "UNVERIFIED") {
      return (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-[#B45309] dark:border-[#F59E0B]/35 dark:bg-[#2B200B] dark:text-[#FCD34D]">
          <div className="flex items-center gap-2.5 text-[13px] font-bold">
            <AppIcon
              name="shieldAlert"
              size="md"
              className="shrink-0 text-[#F59E0B] dark:text-[#FBBF24]"
            />
            <span>
              {t("screens.ShipperShell.statusBanners.unverifiedText")}
            </span>
          </div>
          <Link
            to="/verify-identity"
            className="rounded-xl border border-[#F59E0B]/40 bg-white px-4 py-2 text-[13px] font-bold text-[#B45309] shadow-2xs transition-colors hover:bg-[#FEF3C7] dark:border-[#F59E0B]/40 dark:bg-[#1E293B] dark:text-[#FDE68A] dark:hover:bg-[#334155]"
          >
            {t("screens.ShipperShell.statusBanners.unverifiedAction")}
          </Link>
        </div>
      );
    }

    if (user.verificationStatus === "UNDER_REVIEW") {
      return (
        <div className="hamoola-fade-in flex flex-wrap items-center gap-2.5 rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-[13px] font-bold text-[#0F4C81] dark:border-[#1E40AF] dark:bg-[#172554]/50 dark:text-[#93C5FD]">
          <span className="hamoola-pulse-dot h-2.5 w-2.5 shrink-0 rounded-full bg-[#0F4C81] dark:bg-[#60A5FA]" />
          <AppIcon name="clock" size="md" className="shrink-0" />
          <span>{t("screens.ShipperShell.statusBanners.pendingText")}</span>
        </div>
      );
    }

    if (user.verificationStatus === "REJECTED") {
      return (
        <div className="hamoola-fade-in flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[#DC2626] dark:border-[#EF4444]/35 dark:bg-[#7F1D1D]/30 dark:text-[#FCA5A5]">
          <div className="flex items-center gap-2.5 text-[13px] font-bold">
            <AppIcon name="shieldAlert" size="md" className="shrink-0" />
            <span>
              {t("screens.ShipperShell.statusBanners.rejectedText", {
                reason: user.rejectionReason ?? "",
              })}
            </span>
          </div>
          <Link
            to="/verify-identity"
            className="rounded-xl border border-[#FCA5A5] bg-white px-4 py-2 text-[13px] font-bold text-[#DC2626] hover:bg-[#FEE2E2] dark:border-[#EF4444]/40 dark:bg-[#1E293B] dark:text-[#FCA5A5] dark:hover:bg-[#334155]"
          >
            {t("screens.ShipperShell.statusBanners.rejectedAction")}
          </Link>
        </div>
      );
    }

    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-2xs dark:border-[#293548] dark:bg-[#131C31]">
        <div className="flex flex-wrap items-center gap-3">
          {user.company.status === "APPROVED" ? (
            <span className="inline-flex items-center gap-2 rounded-xl border border-[#BBF7D0] bg-[#DCFCE7] px-3 py-1.5 text-[13px] font-bold text-[#15803D] dark:border-[#22C55E]/35 dark:bg-[#14532D]/40 dark:text-[#86EFAC]">
              <AppIcon name="shieldCheck" size="sm" />
              <span>
                {t("screens.ShipperShell.statusBanners.businessVerifiedBadge")}
              </span>
            </span>
          ) : user.company.status === "UNDER_REVIEW" ? (
            <span className="inline-flex items-center gap-2 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1.5 text-[13px] font-bold text-[#0F4C81] dark:border-[#1E40AF] dark:bg-[#172554]/50 dark:text-[#93C5FD]">
              <AppIcon name="clock" size="sm" />
              <span>
                {t("screens.ShipperShell.statusBanners.businessPendingBadge")}
              </span>
            </span>
          ) : (
            <Link
              to="/upgrade-business"
              className="inline-flex items-center gap-2.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2 text-[13px] transition-colors hover:bg-[#DBEAFE] dark:border-[#1E40AF] dark:bg-[#172554]/50 dark:hover:bg-[#1E3A8A]/60"
            >
              <AppIcon
                name="sparkleUpgrade"
                size="md"
                className="text-[#0F4C81] dark:text-[#60A5FA]"
              />
              <span className="text-start">
                <span className="block font-bold text-[#0F4C81] dark:text-[#93C5FD]">
                  {t("screens.ShipperShell.statusBanners.upgradePromptTitle")}
                </span>
                <span className="block text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1]">
                  {t(
                    "screens.ShipperShell.statusBanners.upgradePromptSubtitle",
                  )}
                </span>
              </span>
            </Link>
          )}
        </div>

        <Link
          to="/shipments"
          className="inline-flex items-center gap-2 rounded-xl bg-[#0F4C81] px-4 py-2.5 text-[13px] font-bold text-white shadow-2xs transition-colors hover:bg-[#0B3B64] dark:bg-[#1D4ED8] dark:hover:bg-[#2563EB]"
        >
          <AppIcon name="plusCircle" size="sm" />
          <span>
            {t("screens.ShipperShell.statusBanners.createShipmentButton")}
          </span>
        </Link>
      </div>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white p-4 dark:bg-[#111827]">
      <div className="space-y-6">
        {/* Brand Block + Theme Toggle Icon */}
        <div className="flex items-center justify-between gap-2 px-1 py-1">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#0F4C81] dark:bg-[#172554] dark:text-[#60A5FA]">
              <AppIcon name="shipperCubeBrand" customSize={28} />
            </span>
            <div className="text-start">
              <span className="block text-[17px] font-bold leading-tight text-[#0F4C81] dark:text-[#60A5FA]">
                {t("brand.name", { ns: "common" })}
              </span>
              <span className="block text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                {t("brand.portalTitle", { ns: "common" })}
              </span>
            </div>
          </Link>
          <ThemeToggleIconButton />
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1.5">
          {navItems.map((item) => {
            const showPulseDot =
              item.to === "/profile/documents" &&
              activeSidebarPulseStatus !== null;
            const isRejectedPulse = activeSidebarPulseStatus === "REJECTED";

            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (item.to === "/profile/documents" && pulseEventKey) {
                    dismissSidebarPulse(pulseEventKey);
                    setDismissedKey(pulseEventKey);
                  }
                }}
                className={({ isActive }) =>
                  [
                    "flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-[14px] font-bold transition-colors",
                    isActive
                      ? "border border-[#BFDBFE] bg-[#EFF6FF] text-[#0F4C81] dark:border-[#1E40AF] dark:bg-[#172554]/60 dark:text-[#93C5FD]"
                      : "text-[#475569] hover:bg-slate-50 hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-[#F1F5F9]",
                  ].join(" ")
                }
              >
                <span className="flex items-center gap-3">
                  <AppIcon name={item.icon} size="sm" />
                  <span>{item.label}</span>
                </span>

                {showPulseDot && (
                  <span
                    className="relative flex h-2.5 w-2.5 shrink-0"
                    aria-hidden="true"
                  >
                    <span
                      className={[
                        "absolute inline-flex h-full w-full animate-ping rounded-full opacity-75",
                        isRejectedPulse ? "bg-[#DC2626]" : "bg-[#16A34A]",
                      ].join(" ")}
                    />
                    <span
                      className={[
                        "relative inline-flex h-2.5 w-2.5 rounded-full",
                        isRejectedPulse ? "bg-[#DC2626]" : "bg-[#16A34A]",
                      ].join(" ")}
                    />
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom Shipper Identity & Sign Out */}
      <div className="space-y-2 border-t border-[#E2E8F0] pt-4 dark:border-[#293548]">
        <div className="flex items-center gap-2.5 rounded-xl bg-[#F8FAFC] px-3 py-2.5 dark:bg-[#1E293B]">
          <AppIcon
            name="userCircle"
            size="md"
            className="shrink-0 text-[#0F4C81] dark:text-[#60A5FA]"
          />
          <div className="min-w-0 flex-1 text-start">
            {user?.customerCode && (
              <p
                dir="ltr"
                className="truncate text-start text-[11px] font-bold tracking-wide text-[#0F4C81] tabular-nums dark:text-[#60A5FA]"
              >
                {user.customerCode}
              </p>
            )}
            <p className="truncate text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {fullDisplayName ||
                t("screens.DashboardScreen.defaultShipperName")}
            </p>
            <p
              dir="ltr"
              className="truncate text-start text-[11px] font-semibold text-[#64748B] tabular-nums dark:text-[#94A3B8]"
            >
              {user ? `${user.countryCode} ${user.phoneNumber}` : ""}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-2 text-[13px] font-bold text-[#64748B] transition-colors hover:bg-[#FEF2F2] hover:text-[#DC2626] dark:text-[#94A3B8] dark:hover:bg-[#7F1D1D]/30 dark:hover:text-[#FCA5A5]"
        >
          <AppIcon name="logout" size="sm" />
          <span>{t("nav.signOut", { ns: "common" })}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A] dark:bg-[#0B1120] dark:text-[#F1F5F9]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-e border-[#E2E8F0] bg-white dark:border-[#293548] dark:bg-[#111827] lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-[#0F172A]/45 dark:bg-black/65 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="h-full w-68 border-e border-[#E2E8F0] bg-white shadow-xl dark:border-[#293548] dark:bg-[#111827]"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-white px-4 py-3 dark:border-[#293548] dark:bg-[#111827] lg:hidden">
          <Link to="/dashboard" className="flex items-center gap-2">
            <AppIcon
              name="shipperCubeBrand"
              customSize={26}
              className="text-[#0F4C81] dark:text-[#60A5FA]"
            />
            <span className="text-[16px] font-bold text-[#0F4C81] dark:text-[#60A5FA]">
              {t("brand.topBarTitle", { ns: "common" })}
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggleIconButton />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t("nav.openMenu", { ns: "common" })}
              className="cursor-pointer rounded-lg border border-[#E2E8F0] p-2 text-[#0F172A] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
            >
              <AppIcon name="menu" size="sm" />
            </button>
          </div>
        </div>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          {!hideStatusBanner && renderStatusBanner()}
          {children}
        </main>
      </div>
    </div>
  );
}
