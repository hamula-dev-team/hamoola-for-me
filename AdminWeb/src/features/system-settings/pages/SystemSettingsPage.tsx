import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import {
  notifyTerminalAdminUnauthorized,
  useActiveWorkScope,
  useDirtyWorkScope,
} from '../../../shared/auth/sessionManager.ts';
import {
  type SystemSettingItemDto,
  batchUpdateSystemSettingsApi,
  fetchSystemSettingsApi,
} from '../../../shared/api/systemSettingsApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type { AppIconName } from '../../../shared/components/icons/iconNames.ts';
import { useToast } from '../../../shared/toast/toastContext.ts';
import {
  AuditConfirmModal,
  type ModifiedSettingDiff,
} from '../components/AuditConfirmModal.tsx';
import { SettingFieldCard } from '../components/SettingFieldCard.tsx';
import { SmsGatewayTestCard } from '../components/SmsGatewayTestCard.tsx';
import {
  type SettingValidationError,
  type TemplatePreviewContext,
  validateDirtySettingsSequential,
} from '../domain/settingsValidation.ts';

const PREFERRED_CATEGORY_ORDER = [
  'IDENTITY_AUTH',
  'STAFF_AUTH',
  'VERIFICATION_QUEUE',
  'IDENTITY_OTP',
  'SMS_GATEWAY',
];

const CATEGORY_LABEL_KEYS: Record<string, string> = {
  IDENTITY_OTP: 'admin:systemSettings.categories.IDENTITY_OTP',
  SMS_GATEWAY: 'admin:systemSettings.categories.SMS_GATEWAY',
  IDENTITY_AUTH: 'admin:systemSettings.categories.IDENTITY_AUTH',
  STAFF_AUTH: 'admin:systemSettings.categories.STAFF_AUTH',
  VERIFICATION_QUEUE: 'admin:systemSettings.categories.VERIFICATION_QUEUE',
};

const CATEGORY_ICONS: Record<string, AppIconName> = {
  IDENTITY_OTP: 'key',
  SMS_GATEWAY: 'messageSquare',
  IDENTITY_AUTH: 'shield',
  STAFF_AUTH: 'lock',
  VERIFICATION_QUEUE: 'clipboardCheck',
};

export function SystemSettingsPage() {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const { showToast } = useToast();
  const { accessToken, hasPermission } = useAdminStore();
  const canManage = hasPermission('settings.manage');

  const [settings, setSettings] = useState<SystemSettingItemDto[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeError, setActiveError] = useState<SettingValidationError | null>(null);

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  useActiveWorkScope(isModalOpen, 'system-settings-modal');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [modalServerError, setModalServerError] = useState<string | null>(null);

  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const loadAbortRef = useRef<AbortController | null>(null);

  const registerCardRef = useCallback((key: string, el: HTMLDivElement | null) => {
    cardRefs.current[key] = el;
  }, []);

  const applyLoadedSettings = useCallback(
    (res: Awaited<ReturnType<typeof fetchSystemSettingsApi>>) => {
      if (res.status === 401) {
        notifyTerminalAdminUnauthorized();
        return;
      }

      if (res.ok && res.data) {
        setSettings(res.data);
        const nextDrafts: Record<string, string> = {};
        for (const item of res.data) {
          nextDrafts[item.key] = item.valueText;
        }
        setDrafts(nextDrafts);
        setActiveError(null);
      } else {
        setLoadError(
          res.message ||
            (res.fallbackKey ? t(res.fallbackKey) : t('common:errors.unknown')),
        );
      }
      setIsLoading(false);
    },
    [t],
  );

  const loadSettings = useCallback(async () => {
    if (!accessToken) return;
    loadAbortRef.current?.abort();
    const controller = new AbortController();
    loadAbortRef.current = controller;

    setIsLoading(true);
    setLoadError(null);

    const res = await fetchSystemSettingsApi(
      accessToken,
      i18n.language,
      undefined,
      controller.signal,
    );
    if (controller.signal.aborted) {
      return;
    }
    applyLoadedSettings(res);
  }, [accessToken, applyLoadedSettings, i18n.language]);

  useEffect(() => {
    if (!accessToken) return;
    loadAbortRef.current?.abort();
    const controller = new AbortController();
    loadAbortRef.current = controller;

    void fetchSystemSettingsApi(
      accessToken,
      i18n.language,
      undefined,
      controller.signal,
    ).then((res) => {
      if (!controller.signal.aborted) {
        applyLoadedSettings(res);
      }
    });

    return () => {
      controller.abort();
    };
  }, [accessToken, applyLoadedSettings, i18n.language]);

  const categories = useMemo(() => {
    const grouped = new Map<string, SystemSettingItemDto[]>();
    for (const item of settings) {
      const list = grouped.get(item.category) ?? [];
      list.push(item);
      grouped.set(item.category, list);
    }

    const keys = Array.from(grouped.keys()).sort((a, b) => {
      const ia = PREFERRED_CATEGORY_ORDER.indexOf(a);
      const ib = PREFERRED_CATEGORY_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });

    return keys.map((code) => ({
      code,
      items: grouped.get(code) ?? [],
    }));
  }, [settings]);

  const currentCategoryCode = useMemo(() => {
    if (activeCategory === 'ALL') return 'ALL';
    if (categories.some((c) => c.code === activeCategory)) {
      return activeCategory;
    }
    return 'ALL';
  }, [categories, activeCategory]);

  const orderedSettings = useMemo(
    () => categories.flatMap((c) => c.items),
    [categories],
  );

  const dirtyChanges = useMemo<ModifiedSettingDiff[]>(() => {
    const changes: ModifiedSettingDiff[] = [];
    for (const item of orderedSettings) {
      const draft = drafts[item.key];
      if (draft === undefined || draft === item.valueText) {
        continue;
      }
      if (item.isSensitive) {
        const trimmed = draft.trim();
        if (trimmed === '' || trimmed === '••••••••') {
          continue;
        }
      }
      changes.push({ setting: item, newValue: draft.trim() });
    }
    return changes;
  }, [orderedSettings, drafts]);

  const dirtyKeySet = useMemo(
    () => new Set(dirtyChanges.map((d) => d.setting.key)),
    [dirtyChanges],
  );

  useDirtyWorkScope(dirtyChanges.length > 0, 'system-settings-dirty');

  const visibleSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const targetCategories =
      currentCategoryCode === 'ALL'
        ? categories
        : categories.filter((c) => c.code === currentCategoryCode);

    return targetCategories
      .map((cat) => {
        const matchedItems = q
          ? cat.items.filter(
              (item) =>
                item.nameAr.toLowerCase().includes(q) ||
                item.nameEn.toLowerCase().includes(q) ||
                (item.descriptionAr ?? '').toLowerCase().includes(q) ||
                (item.descriptionEn ?? '').toLowerCase().includes(q) ||
                item.key.toLowerCase().includes(q),
            )
          : cat.items;
        return {
          code: cat.code,
          items: matchedItems,
        };
      })
      .filter((cat) => cat.items.length > 0);
  }, [categories, currentCategoryCode, searchQuery]);

  const templatePreviewContext = useMemo<TemplatePreviewContext>(() => {
    const codeLen = Number(drafts['identity.otp.code_length'] ?? 6);
    const expirySec = Number(drafts['identity.otp.expiry_seconds'] ?? 300);
    return {
      brandAr: drafts['identity.otp.sms_brand_ar'] ?? 'حمولة',
      brandEn: drafts['identity.otp.sms_brand_en'] ?? 'Hamoola',
      codeLength: Number.isFinite(codeLen) ? codeLen : 6,
      expirySeconds: Number.isFinite(expirySec) ? expirySec : 300,
    };
  }, [drafts]);

  const handleFieldChange = useCallback((key: string, nextValue: string) => {
    setDrafts((prev) => ({ ...prev, [key]: nextValue }));
  }, []);

  const handleFocusField = useCallback((key: string) => {
    setActiveError((prev) => (prev?.key === key ? null : prev));
  }, []);

  const handleResetSingleToDefault = useCallback((item: SystemSettingItemDto) => {
    setDrafts((prev) => ({ ...prev, [item.key]: item.defaultValueText }));
  }, []);

  const handleDiscardAll = useCallback(() => {
    const reset: Record<string, string> = {};
    for (const item of settings) {
      reset[item.key] = item.valueText;
    }
    setDrafts(reset);
    setActiveError(null);
  }, [settings]);

  const handleOpenReviewModal = useCallback(() => {
    if (!canManage || dirtyChanges.length === 0) return;

    const validationError = validateDirtySettingsSequential(
      orderedSettings,
      drafts,
    );
    if (validationError) {
      setSearchQuery('');
      const erroredSetting = orderedSettings.find(
        (s) => s.key === validationError.key,
      );
      if (
        erroredSetting &&
        currentCategoryCode !== 'ALL' &&
        erroredSetting.category !== currentCategoryCode
      ) {
        setActiveCategory(erroredSetting.category);
      }
      setActiveError(validationError);
      window.setTimeout(() => {
        cardRefs.current[validationError.key]?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }, 60);
      return;
    }

    setActiveError(null);
    setModalServerError(null);
    setIsModalOpen(true);
  }, [canManage, currentCategoryCode, dirtyChanges.length, drafts, orderedSettings]);

  const handleConfirmSave = useCallback(
    async (reason: string) => {
      if (!accessToken || dirtyChanges.length === 0) return;

      setIsSaving(true);
      setModalServerError(null);

      const items = dirtyChanges.map(({ setting, newValue }) => ({
        key: setting.key,
        valueText: newValue,
        expectedVersion: setting.version,
        rowVersion: setting.rowVersion ?? null,
      }));

      const res = await batchUpdateSystemSettingsApi(
        accessToken,
        items,
        reason,
        i18n.language,
      );

      if (res.status === 401) {
        setIsSaving(false);
        notifyTerminalAdminUnauthorized();
        return;
      }

      if (!res.ok || !res.data) {
        setModalServerError(
          res.message ||
            (res.fallbackKey ? t(res.fallbackKey) : t('common:errors.unknown')),
        );
        setIsSaving(false);
        return;
      }

      const updatedDtos = res.data;
      const updatedByKey = new Map(updatedDtos.map((dto) => [dto.key, dto]));
      setSettings((prev) =>
        prev.map((item) => updatedByKey.get(item.key) ?? item),
      );
      setDrafts((prev) => {
        const next = { ...prev };
        for (const dto of updatedDtos) {
          next[dto.key] = dto.valueText;
        }
        return next;
      });

      setIsSaving(false);
      setIsModalOpen(false);
      showToast(
        t('admin:systemSettings.saveSuccessBanner', { count: updatedDtos.length }),
        'success',
      );
    },
    [accessToken, dirtyChanges, i18n.language, showToast, t],
  );

  return (
    <div className="mx-auto max-w-[980px] space-y-5 pb-8">
      {/* Page Header */}
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
        <div>
          <p className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
            {t('admin:systemSettings.breadcrumb')}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h1 className="text-[22px] font-bold leading-snug text-[#14213D] dark:text-[#F1F5F9] sm:text-[25px]">
              {t('admin:systemSettings.title')}
            </h1>
            <span
              className={[
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold',
                canManage
                  ? 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'bg-[#FEF3C7] text-[#92400E] dark:bg-amber-500/15 dark:text-amber-300',
              ].join(' ')}
            >
              <AppIcon
                name={canManage ? 'checkCircle' : 'lock'}
                size="xs"
              />
              <span>
                {canManage
                  ? t('admin:systemSettings.badges.manageEnabled')
                  : t('admin:systemSettings.badges.viewOnly')}
              </span>
            </span>
          </div>
          <p className="mt-1 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
            {t('admin:systemSettings.subtitle')}
          </p>
        </div>

        <button
          type="button"
          disabled={isLoading}
          onClick={() => void loadSettings()}
          className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#14213D] transition-colors hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#475569] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
        >
          <AppIcon name="refreshCw" size="sm" />
          <span>{t('admin:systemSettings.actions.refresh')}</span>
        </button>
      </header>

      {/* Instant Search + Clean Horizontal Category Tabs */}
      {!isLoading && !loadError && categories.length > 0 && (
        <div className="space-y-3">
          <div className="relative">
            <span className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-[#64748B] dark:text-[#94A3B8]">
              <AppIcon name="search" size="sm" />
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('admin:systemSettings.searchPlaceholder')}
              className="w-full rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] py-2.5 pe-10 ps-10 text-[13.5px] font-medium text-[#14213D] outline-none transition-colors placeholder:text-[#94A3B8] focus:border-[#0054A6] dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B] dark:focus:border-[#80ACE0]"
            />
            {searchQuery.trim().length > 0 && (
              <button
                type="button"
                aria-label={t('admin:systemSettings.actions.dismiss')}
                onClick={() => setSearchQuery('')}
                className="absolute end-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#334155] dark:hover:text-[#F1F5F9]"
              >
                <AppIcon name="x" size="xs" />
              </button>
            )}
          </div>

          <nav
            aria-label={t('admin:systemSettings.categoriesNavLabel')}
            className="flex flex-wrap items-center gap-2"
          >
            <button
              type="button"
              onClick={() => setActiveCategory('ALL')}
              className={[
                'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-bold transition-colors',
                currentCategoryCode === 'ALL'
                  ? 'bg-[#0054A6] dark:bg-[#4F46E5] text-[#FFFFFF]'
                  : 'border border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] hover:bg-[#F8FAFC] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#CBD5E1] dark:hover:bg-[#334155]',
              ].join(' ')}
            >
              <span>{t('admin:systemSettings.allCategories')}</span>
              <span
                dir="ltr"
                className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                  currentCategoryCode === 'ALL'
                    ? 'bg-white/20 text-[#FFFFFF]'
                    : 'bg-[#F1F5F9] text-[#475569] dark:bg-[#334155] dark:text-[#E2E8F0]'
                }`}
              >
                {orderedSettings.length}
              </span>
            </button>

            {categories.map((cat) => {
              const isActive = cat.code === currentCategoryCode;
              const hasDirtyInCategory = cat.items.some((i) =>
                dirtyKeySet.has(i.key),
              );
              const labelKey = CATEGORY_LABEL_KEYS[cat.code];
              const title = labelKey ? t(labelKey) : cat.code;
              const iconName = CATEGORY_ICONS[cat.code] ?? 'settings';

              return (
                <button
                  key={cat.code}
                  type="button"
                  onClick={() => setActiveCategory(cat.code)}
                  className={[
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-bold transition-colors',
                    isActive
                      ? 'bg-[#0054A6] dark:bg-[#4F46E5] text-[#FFFFFF]'
                      : 'border border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] hover:bg-[#F8FAFC] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#CBD5E1] dark:hover:bg-[#334155]',
                  ].join(' ')}
                >
                  <AppIcon name={iconName} size="xs" />
                  <span>{title}</span>
                  {hasDirtyInCategory && (
                    <span
                      className={`h-2 w-2 rounded-full ${isActive ? 'bg-[#FFFFFF]' : 'bg-[#0054A6] dark:bg-[#4F46E5]'}`}
                      aria-hidden="true"
                    />
                  )}
                  <span
                    dir="ltr"
                    className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                      isActive
                        ? 'bg-white/20 text-[#FFFFFF]'
                        : 'bg-[#F1F5F9] text-[#475569] dark:bg-[#334155] dark:text-[#E2E8F0]'
                    }`}
                  >
                    {cat.items.length}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      )}

      {/* Content */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-32 animate-pulse rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]"
            />
          ))}
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-5 dark:border-[#7F1D1D] dark:bg-[#450A0A]/40"
        >
          <div className="flex items-center gap-3 text-[#DC2626] dark:text-[#FCA5A5]">
            <AppIcon name="shieldWarning" size="lg" />
            <p className="text-[14px] font-bold">{loadError}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadSettings()}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[6px] bg-[#DC2626] px-4 py-2 text-[13px] font-bold text-white transition-colors hover:bg-[#B91C1C]"
          >
            <AppIcon name="refreshCw" size="sm" />
            <span>{t('admin:systemSettings.actions.retry')}</span>
          </button>
        </div>
      ) : categories.length === 0 ? (
        <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center dark:border-[#334155] dark:bg-[#1E293B]">
          <AppIcon name="settings" size="xl" className="mx-auto text-[#94A3B8] dark:text-[#64748B]" />
          <p className="mt-3 text-[15px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
            {t('admin:systemSettings.emptyTitle')}
          </p>
          <p className="mt-1 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
            {t('admin:systemSettings.emptySubtitle')}
          </p>
        </div>
      ) : visibleSections.length === 0 ? (
        <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center dark:border-[#334155] dark:bg-[#1E293B]">
          <AppIcon name="search" size="xl" className="mx-auto text-[#94A3B8] dark:text-[#64748B]" />
          <p className="mt-3 text-[15px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
            {t('admin:systemSettings.noSearchResultsTitle')}
          </p>
          <p className="mt-1 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
            {t('admin:systemSettings.noSearchResultsSubtitle')}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {visibleSections.map((section) => {
            const labelKey = CATEGORY_LABEL_KEYS[section.code];
            const sectionTitle = labelKey ? t(labelKey) : section.code;
            const iconName = CATEGORY_ICONS[section.code] ?? 'settings';

            return (
              <section
                key={section.code}
                className="space-y-3"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5 dark:border-[#334155]">
                  <div className="flex items-center gap-2 text-[#14213D] dark:text-[#F1F5F9]">
                    <span className="text-[#0054A6] dark:text-[#80ACE0]">
                      <AppIcon name={iconName} size="sm" />
                    </span>
                    <h2 className="text-[15px] font-bold">{sectionTitle}</h2>
                  </div>
                  <span
                    dir="ltr"
                    className="rounded-full bg-[#EAEEF4] px-2.5 py-0.5 font-mono text-[11.5px] font-bold tabular-nums text-[#00468C] dark:bg-[#334155] dark:text-[#80ACE0]"
                  >
                    {section.items.length}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {section.items.map((setting) => (
                    <SettingFieldCard
                      key={setting.key}
                      setting={setting}
                      draftValue={drafts[setting.key] ?? setting.valueText}
                      canManage={canManage}
                      isDirty={dirtyKeySet.has(setting.key)}
                      error={activeError}
                      templatePreviewContext={templatePreviewContext}
                      onChange={handleFieldChange}
                      onFocusField={handleFocusField}
                      onResetToDefault={handleResetSingleToDefault}
                      registerRef={registerCardRef}
                    />
                  ))}
                </div>

                {section.code === 'SMS_GATEWAY' && canManage && accessToken && (
                  <SmsGatewayTestCard
                    accessToken={accessToken}
                    language={i18n.language}
                  />
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Floating Sticky Save Bar */}
      {canManage && dirtyChanges.length > 0 && (
        <div className="sticky bottom-4 z-40">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#334155] bg-[#0F172A] px-4 py-3 text-white shadow-xl sm:px-5">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#F59E0B]" />
                <span className="text-[13.5px] font-bold">
                  {t('admin:systemSettings.stickyBar.unsavedChanges', {
                    count: dirtyChanges.length,
                  })}
                </span>
              </div>
              <p className="mt-0.5 text-[12px] text-[#94A3B8]">
                {t('admin:systemSettings.stickyBar.auditHint')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDiscardAll}
                className="min-h-[42px] cursor-pointer rounded-[6px] border border-[#475569] bg-transparent px-4 py-2 text-[13px] font-bold text-[#E2E8F0] transition-colors hover:bg-[#1E293B]"
              >
                {t('admin:systemSettings.actions.discardAll')}
              </button>
              <button
                type="button"
                onClick={handleOpenReviewModal}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[6px] bg-[#0054A6] dark:bg-[#4F46E5] px-4 py-2 text-[13px] font-bold text-white transition-colors hover:bg-[#00468C] dark:hover:bg-[#7C3AED]"
              >
                <AppIcon name="save" size="sm" />
                <span>{t('admin:systemSettings.actions.reviewAndSave')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <AuditConfirmModal
          open={isModalOpen}
          changes={dirtyChanges}
          isSaving={isSaving}
          serverError={modalServerError}
          onClose={() => setIsModalOpen(false)}
          onConfirm={handleConfirmSave}
          onDismissServerError={() => setModalServerError(null)}
        />
      )}
    </div>
  );
}
