import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type AuthSessionPayload,
  fetchCurrentShipperApi,
  loginShipperApi,
  logoutShipperApi,
  type ServerAuthenticatedShipperDto,
} from '../api/identityAuthApi.ts';
import { getConnectivityOnline } from '../connectivity/connectivityState.ts';
import { shipperRealtimeBus } from '../realtime/realtimeBus.ts';
import {
  SHIPPER_TOKEN_STORAGE_KEY,
  broadcastShipperSessionRefreshed,
  broadcastShipperSignedOut,
  configureShipperSessionHandlers,
  handleShipperAuthMachineCode,
  hasActiveShipperWorkScope,
  setActiveShipperToken,
  setReauthToastSuppressed,
} from './sessionManager.ts';
import {
  fetchMyCompanyVerificationApi,
  fetchMyPersonalIdVerificationApi,
  fetchMyVerifiedShipperProfileApi,
  type MyCompanyVerificationDto,
  type MyPersonalIdVerificationDto,
  type ShipperProfileSummaryDto,
  type VerificationDocumentDto,
  type VerificationSectionStatusDto,
  submitCompanyVerificationApi,
  submitPersonalIdVerificationApi,
} from '../api/verificationApi.ts';
import {
  normalizePhoneDigits,
  type CountryOption,
} from '../validation/validators.ts';
import {
  type DocumentExpiryStatus,
  type DocumentLifecycleStatus,
  type LoginActionResult,
  ShipperSessionContext,
  type ShipperSessionContextValue,
  type ShipperSessionUser,
  type SubmitCompanyInput,
  type SubmitIdentityInput,
  type UploadedDocMeta,
  type VerificationRejectType,
} from './shipperSession.ts';

const ACCESS_TOKEN_KEY = SHIPPER_TOKEN_STORAGE_KEY;
const LEGACY_ACTIVE_USER_KEY = 'hamoola_shipperweb_active_user';
const LEGACY_ACCOUNTS_KEY = 'hamoola_shipperweb_accounts';

function readStoredToken(): string | null {
  try {
    const raw = window.localStorage.getItem(ACCESS_TOKEN_KEY);
    return raw && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

function writeStoredToken(token: string | null) {
  try {
    if (!token) {
      window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    } else {
      window.localStorage.setItem(ACCESS_TOKEN_KEY, token);
    }
    // Remove any legacy localStorage mock session/accounts data.
    window.localStorage.removeItem(LEGACY_ACTIVE_USER_KEY);
    window.localStorage.removeItem(LEGACY_ACCOUNTS_KEY);
  } catch {
    // Ignore storage errors.
  }
}

function mapVerificationToIdentityStatus(
  verificationStatus: ServerAuthenticatedShipperDto['verificationStatus'],
  requestStatus?: MyPersonalIdVerificationDto['status'] | null,
) {
  if (requestStatus === 'SUBMITTED') {
    return 'UNDER_REVIEW' as const;
  }
  if (requestStatus === 'REJECTED') {
    return 'REJECTED' as const;
  }
  if (requestStatus === 'APPROVED') {
    return 'APPROVED' as const;
  }
  if (requestStatus === 'CANCELLED') {
    return verificationStatus === 'VERIFIED'
      ? ('APPROVED' as const)
      : ('NOT_SUBMITTED' as const);
  }
  if (verificationStatus === 'VERIFIED') {
    return 'APPROVED' as const;
  }
  if (verificationStatus === 'UNDER_REVIEW') {
    return 'UNDER_REVIEW' as const;
  }
  if (verificationStatus === 'REJECTED') {
    return 'REJECTED' as const;
  }
  return 'NOT_SUBMITTED' as const;
}

function mapAccountVerificationStatus(
  verificationStatus: ServerAuthenticatedShipperDto['verificationStatus'],
  requestStatus?: MyPersonalIdVerificationDto['status'] | null,
): ShipperSessionUser['verificationStatus'] {
  if (verificationStatus === 'VERIFIED' || requestStatus === 'APPROVED') {
    return 'VERIFIED';
  }
  if (requestStatus === 'SUBMITTED' || verificationStatus === 'UNDER_REVIEW') {
    return 'UNDER_REVIEW';
  }
  if (requestStatus === 'REJECTED' || verificationStatus === 'REJECTED') {
    return 'REJECTED';
  }
  return 'UNVERIFIED';
}

function normalizeExpiryStatus(raw?: string | null): DocumentExpiryStatus {
  const upper = (raw ?? 'VALID').trim().toUpperCase();
  if (upper === 'EXPIRING_SOON') return 'EXPIRING_SOON';
  if (upper === 'EXPIRED') return 'EXPIRED';
  return 'VALID';
}

function resolveSectionRejectType(
  status: DocumentLifecycleStatus,
  canEdit: boolean,
  sections?: VerificationSectionStatusDto[],
  sectionType?: string,
): VerificationRejectType | null {
  if (status !== 'REJECTED') return null;
  const matched = sections?.find(
    (s) => s.sectionType.toUpperCase() === sectionType,
  );
  const raw = matched?.rejectType?.trim().toUpperCase();
  if (raw === 'FINAL') return 'FINAL';
  if (raw === 'RETRY') return 'RETRY';
  return canEdit ? 'RETRY' : 'FINAL';
}

function resolveCanUpdate(
  status: DocumentLifecycleStatus,
  expiryStatus: DocumentExpiryStatus,
  rejectType: VerificationRejectType | null,
  explicitCanUpdate?: boolean | null,
): boolean {
  if (typeof explicitCanUpdate === 'boolean') return explicitCanUpdate;
  if (status === 'REJECTED') return rejectType !== 'FINAL';
  if (status === 'APPROVED') {
    return expiryStatus === 'EXPIRING_SOON' || expiryStatus === 'EXPIRED';
  }
  return status === 'NOT_SUBMITTED';
}

function mapPreservedDocs(
  docs: VerificationDocumentDto[] | undefined,
  requestId: string | null | undefined,
): UploadedDocMeta[] {
  return (docs ?? []).map((doc) => ({
    id: doc.id,
    docType: doc.documentType,
    fileName: `${(doc.mimeType.split('/')[1] || 'FILE').toUpperCase()} · ${Math.max(1, Math.round(doc.fileSizeBytes / 1024))} KB`,
    mimeType: doc.mimeType,
    sizeBytes: doc.fileSizeBytes,
    downloadUrl: doc.downloadUrl ?? undefined,
    requestId: requestId ?? undefined,
    isPreserved: true,
  }));
}

function mapCompanyStatus(
  isBusiness: boolean,
  company?: MyCompanyVerificationDto | null,
): DocumentLifecycleStatus {
  if (company?.status === 'SUBMITTED') return 'UNDER_REVIEW';
  if (company?.status === 'REJECTED') return 'REJECTED';
  if (company?.status === 'APPROVED') return 'APPROVED';
  if (isBusiness) return 'APPROVED';
  return 'NOT_SUBMITTED';
}

function mapServerUserToSessionUser(
  dto: ServerAuthenticatedShipperDto,
  verification?: MyPersonalIdVerificationDto | null,
  profile?: ShipperProfileSummaryDto | null,
  company?: MyCompanyVerificationDto | null,
): ShipperSessionUser {
  const isBusiness =
    dto.accountType === 'SHIPPER_BUSINESS' ||
    profile?.shipperType === 'SHIPPER_BUSINESS';
  const identityStatus = mapVerificationToIdentityStatus(
    dto.verificationStatus,
    verification?.status,
  );
  const accountStatus = mapAccountVerificationStatus(
    dto.verificationStatus,
    verification?.status,
  );
  const isRequestRejected = verification?.status === 'REJECTED';
  const rejectionReason =
    isRequestRejected || accountStatus === 'REJECTED'
      ? verification?.rejectionReason ?? null
      : null;
  const isLockedForReview = verification?.isLockedForReview ?? false;
  const canEdit = verification?.canEdit ?? !isLockedForReview;
  const identitySections = verification?.sections ?? [];
  const identitySection = identitySections.find(
    (s) => s.sectionType.toUpperCase() === 'PERSONAL_ID',
  );
  const identityExpiryStatus = normalizeExpiryStatus(
    identitySection?.expiryStatus ?? verification?.expiryStatus,
  );
  const identityRejectType = resolveSectionRejectType(
    identityStatus,
    canEdit,
    identitySections,
    'PERSONAL_ID',
  );
  const identityCanUpdate = resolveCanUpdate(
    identityStatus,
    identityExpiryStatus,
    identityRejectType,
    identitySection?.canUpdate ?? verification?.canUpdate,
  );

  const draft = verification?.draft;
  const preferDraftOverProfile =
    verification?.status === 'SUBMITTED' || verification?.status === 'REJECTED';
  const pickIdentityText = (
    draftValue: string | undefined,
    profileValue: string | undefined,
    fallback: string,
  ): string =>
    preferDraftOverProfile
      ? draftValue ?? profileValue ?? fallback
      : profileValue ?? draftValue ?? fallback;

  const companyStatus = mapCompanyStatus(isBusiness, company);
  const companyLocked = company?.isLockedForReview ?? false;
  const companyCanEdit = company?.canEdit ?? !companyLocked;
  const companySections = company?.sections ?? [];
  const companySection = companySections.find(
    (s) => s.sectionType.toUpperCase() === 'COMPANY_DOCS',
  );
  const companyExpiryStatus = normalizeExpiryStatus(
    companySection?.expiryStatus ?? company?.expiryStatus,
  );
  const companyRejectType = resolveSectionRejectType(
    companyStatus,
    companyCanEdit,
    companySections,
    'COMPANY_DOCS',
  );
  const companyCanUpdate = resolveCanUpdate(
    companyStatus,
    companyExpiryStatus,
    companyRejectType,
    companySection?.canUpdate ?? company?.canUpdate,
  );
  const companyDraft = company?.draft;
  const preferCompanyDraft =
    company?.status === 'SUBMITTED' || company?.status === 'REJECTED';
  const pickCompanyText = (
    draftValue: string | null | undefined,
    profileValue: string | null | undefined,
  ): string =>
    (preferCompanyDraft
      ? draftValue ?? profileValue
      : profileValue ?? draftValue) ?? '';

  return {
    id: dto.userId,
    portalAccountId: dto.portalAccountId,
    portalCode: dto.portalCode,
    customerCode: dto.customerCode?.trim() || null,
    firstName: profile?.firstName ?? draft?.firstName ?? dto.firstName,
    secondName: profile?.secondName ?? draft?.secondName ?? dto.secondName,
    thirdName: profile?.thirdName ?? draft?.thirdName ?? dto.thirdName,
    lastName: profile?.lastName ?? draft?.lastName ?? dto.lastName,
    countryCode: dto.countryCode,
    phoneNumber: dto.phoneNumber,
    globalStatus: dto.globalStatus,
    accountType: isBusiness ? 'SHIPPER_BUSINESS' : 'SHIPPER_INDIVIDUAL',
    verificationStatus: accountStatus,
    rejectionReason,
    verificationRequestId: verification?.requestId ?? null,
    verificationAttemptNumber: verification?.attemptNumber ?? 0,
    verificationSubmittedAt: verification?.submittedAt ?? null,
    verificationReviewedAt: verification?.reviewedAt ?? null,
    identity: {
      status: identityStatus,
      rejectionReason,
      verifiedAt: profile?.approvedAt ?? verification?.reviewedAt ?? null,
      isLockedForReview,
      canEdit,
      rejectType: identityRejectType,
      expiryStatus: identityExpiryStatus,
      canUpdate: identityCanUpdate,
      sections: identitySections,
      firstName: pickIdentityText(draft?.firstName, profile?.firstName, dto.firstName),
      secondName: pickIdentityText(draft?.secondName, profile?.secondName, dto.secondName),
      thirdName: pickIdentityText(draft?.thirdName, profile?.thirdName, dto.thirdName),
      lastName: pickIdentityText(draft?.lastName, profile?.lastName, dto.lastName),
      nationalityCode: pickIdentityText(
        draft?.nationalityCode,
        profile?.nationalityCode,
        'YE',
      ),
      idNumber: pickIdentityText(draft?.idNumber, profile?.idNumber, ''),
      idIssuingAuthority: pickIdentityText(
        draft?.idIssuingAuthority,
        profile?.idIssuingAuthority,
        '',
      ),
      idIssueDate: pickIdentityText(draft?.idIssueDate, profile?.idIssueDate, ''),
      idExpiryDate: pickIdentityText(draft?.idExpiryDate, profile?.idExpiryDate, ''),
      placeOfBirth: pickIdentityText(draft?.placeOfBirth, profile?.placeOfBirth, ''),
      dateOfBirth: pickIdentityText(draft?.dateOfBirth, profile?.dateOfBirth, ''),
      documents: mapPreservedDocs(verification?.documents, verification?.requestId),
    },
    company: {
      requestId: company?.requestId ?? null,
      attemptNumber: company?.attemptNumber ?? 0,
      submittedAt: company?.submittedAt ?? null,
      reviewedAt: company?.reviewedAt ?? null,
      status: companyStatus,
      rejectionReason:
        company?.status === 'REJECTED' ? company?.rejectionReason ?? null : null,
      verifiedAt: company?.reviewedAt ?? profile?.approvedAt ?? null,
      isLockedForReview: companyLocked,
      canEdit: companyCanEdit,
      isPersonalIdVerified:
        company?.isPersonalIdVerified ?? accountStatus === 'VERIFIED',
      rejectType: companyRejectType,
      expiryStatus: companyExpiryStatus,
      canUpdate: companyCanUpdate,
      sections: companySections,
      enterpriseName: pickCompanyText(
        companyDraft?.enterpriseName,
        profile?.enterpriseName,
      ),
      commercialRegistrationNumber: pickCompanyText(
        companyDraft?.commercialRegistrationNumber,
        profile?.commercialRegistrationNumber,
      ),
      crExpiryDate: pickCompanyText(
        companyDraft?.crExpiryDate,
        profile?.crExpiryDate,
      ),
      documents: mapPreservedDocs(company?.documents, company?.requestId),
    },
  };
}

export function ShipperSessionProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { i18n } = useTranslation();
  const [accessToken, setAccessToken] = useState<string | null>(() => {
    const initial = readStoredToken();
    if (initial) {
      setActiveShipperToken(initial);
    }
    return initial;
  });
  const [user, setUser] = useState<ShipperSessionUser | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState<boolean>(() =>
    Boolean(readStoredToken()),
  );
  const [reauthRequired, setReauthRequired] = useState<boolean>(false);
  const [reauthRequiresDeviceOtp, setReauthRequiresDeviceOtp] =
    useState<boolean>(false);
  const [hasPendingRealtimeUpdate, setHasPendingRealtimeUpdate] =
    useState<boolean>(false);
  const reauthRequiredRef = useRef<boolean>(false);

  useEffect(() => {
    reauthRequiredRef.current = reauthRequired;
    setReauthToastSuppressed(reauthRequired);
  }, [reauthRequired]);

  const hydrateSessionUser = useCallback(
    async (
      token: string,
      dto: ServerAuthenticatedShipperDto,
    ): Promise<ShipperSessionUser> => {
      if (dto.globalStatus === 'PENDING_DELETION') {
        return mapServerUserToSessionUser(dto);
      }
      const [verificationRes, profileRes, companyRes] = await Promise.all([
        fetchMyPersonalIdVerificationApi(token, i18n.language),
        dto.verificationStatus === 'VERIFIED'
          ? fetchMyVerifiedShipperProfileApi(token, i18n.language)
          : Promise.resolve(null),
        dto.verificationStatus === 'VERIFIED'
          ? fetchMyCompanyVerificationApi(token, i18n.language)
          : Promise.resolve(null),
      ]);

      return mapServerUserToSessionUser(
        dto,
        verificationRes.ok ? verificationRes.data : null,
        profileRes && profileRes.ok ? profileRes.data : null,
        companyRes && companyRes.ok ? companyRes.data : null,
      );
    },
    [i18n.language],
  );

  const applyServerSession = useCallback(
    (token: string, dto: ServerAuthenticatedShipperDto, expiresAt?: string | null) => {
      writeStoredToken(token);
      setActiveShipperToken(token, expiresAt);
      setAccessToken(token);
      setReauthRequired(false);
      setReauthRequiresDeviceOtp(false);
      setReauthToastSuppressed(false);
      setHasPendingRealtimeUpdate(false);
      shipperRealtimeBus.resetAuthStop();
      // Avoid unnecessary remounts if re-authenticating for the same active user
      setUser((prev) =>
        prev && prev.id === dto.userId ? prev : mapServerUserToSessionUser(dto),
      );
      void hydrateSessionUser(token, dto).then((hydrated) => {
        setUser(hydrated);
      });
    },
    [hydrateSessionUser],
  );

  const clearSession = useCallback(() => {
    writeStoredToken(null);
    setActiveShipperToken(null);
    setAccessToken(null);
    setReauthRequired(false);
    setReauthRequiresDeviceOtp(false);
    setReauthToastSuppressed(false);
    setHasPendingRealtimeUpdate(false);
    setUser(null);
    shipperRealtimeBus.markTerminalAuthStop();
    void shipperRealtimeBus.stop();
  }, []);

  const refreshSession = useCallback(async (): Promise<boolean> => {
    const token = readStoredToken();
    if (!token) {
      clearSession();
      return false;
    }

    const res = await fetchCurrentShipperApi(token, i18n.language);
    if (res.ok && res.data) {
      const latestToken = readStoredToken() ?? token;
      setAccessToken(latestToken);
      const hydrated = await hydrateSessionUser(latestToken, res.data);
      setUser(hydrated);
      setHasPendingRealtimeUpdate(false);
      return true;
    }

    // Never wipe user session on offline/timeout/5xx transient errors or when non-destructive re-auth is active.
    const upperCode = res.code?.trim().toUpperCase();
    const preserveForReauth =
      reauthRequiredRef.current ||
      upperCode === 'SESSION_REVOKED' ||
      upperCode === 'DEVICE_UNTRUSTED' ||
      upperCode === 'PERMISSION_DENIED';
    if ((res.status === 401 || res.status === 403) && !preserveForReauth) {
      clearSession();
    }
    return false;
  }, [clearSession, hydrateSessionUser, i18n.language]);

  useEffect(() => {
    configureShipperSessionHandlers({
      onSessionSynced: (payload) => {
        applyServerSession(payload.accessToken, payload.user, payload.expiresAt);
        setIsBootstrapping(false);
      },
      onRemoteSignOut: () => {
        clearSession();
        setIsBootstrapping(false);
      },
      onRequireReauthModal: (options) => {
        setReauthToastSuppressed(true);
        setReauthRequiresDeviceOtp(Boolean(options?.requiresDeviceOtp));
        setReauthRequired(true);
      },
      onRedirectToLogin: () => {
        clearSession();
        setIsBootstrapping(false);
      },
      onSecurityBlock: (reason, minutes) => {
        clearSession();
        setIsBootstrapping(false);
        if (typeof window !== 'undefined') {
          const query = new URLSearchParams({ reason });
          if (minutes && minutes > 0) {
            query.set('minutes', String(minutes));
          }
          window.location.replace(`/security-block?${query.toString()}`);
        }
      },
      onPermissionDeniedSync: () => {
        if (readStoredToken()) {
          void refreshSession();
        }
      },
    });
    return () => configureShipperSessionHandlers(null);
  }, [applyServerSession, clearSession, refreshSession]);

  useEffect(() => {
    let active = true;
    const initialToken = readStoredToken();
    if (!initialToken) {
      return;
    }

    void fetchCurrentShipperApi(initialToken, i18n.language).then(async (res) => {
      if (!active) return;
      if (res.ok && res.data) {
        const latestToken = readStoredToken() ?? initialToken;
        setAccessToken(latestToken);
        const hydrated = await hydrateSessionUser(latestToken, res.data);
        if (!active) return;
        setUser(hydrated);
      } else if (res.status === 401 || res.status === 403) {
        clearSession();
      }
      setIsBootstrapping(false);
    });

    return () => {
      active = false;
    };
  }, [clearSession, hydrateSessionUser, i18n.language]);

  useEffect(() => {
    let lastSyncMs = Date.now();
    const syncOnFocus = (force = false) => {
      if (document.visibilityState === 'hidden') return;
      if (!force && !getConnectivityOnline()) return;
      const now = Date.now();
      if (!force && now - lastSyncMs < 2500) return;
      lastSyncMs = now;
      if (readStoredToken()) {
        void refreshSession();
      }
    };

    const onWindowFocus = () => syncOnFocus(false);
    const onVisibility = () => syncOnFocus(false);
    const onOnline = () => syncOnFocus(true);

    window.addEventListener('focus', onWindowFocus);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('focus', onWindowFocus);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
    };
  }, [refreshSession]);

  useEffect(() => {
    if (!accessToken || !user) {
      void shipperRealtimeBus.stop();
      return;
    }

    let coalesceTimer: number | null = null;
    const unsubscribe = shipperRealtimeBus.subscribe((envelope) => {
      const eventType = envelope.eventType;
      if (eventType === 'SessionRevoked') {
        shipperRealtimeBus.markTerminalAuthStop();
        handleShipperAuthMachineCode(401, 'SESSION_REVOKED');
        return;
      }
      if (eventType === 'DeviceUntrusted') {
        shipperRealtimeBus.markTerminalAuthStop();
        handleShipperAuthMachineCode(403, 'DEVICE_UNTRUSTED');
        return;
      }
      if (
        eventType === 'AccountStateChanged' ||
        eventType === 'VerificationStatusChanged'
      ) {
        if (coalesceTimer !== null) {
          window.clearTimeout(coalesceTimer);
        }
        coalesceTimer = window.setTimeout(() => {
          coalesceTimer = null;
          if (hasActiveShipperWorkScope()) {
            setHasPendingRealtimeUpdate(true);
          } else {
            void refreshSession();
          }
        }, 350);
      }
    });

    void shipperRealtimeBus.start(i18n.language);

    return () => {
      if (coalesceTimer !== null) {
        window.clearTimeout(coalesceTimer);
      }
      unsubscribe();
      void shipperRealtimeBus.stop();
    };
  }, [accessToken, i18n.language, refreshSession, user]);

  const establishSessionFromAuth = useCallback(
    (payload: AuthSessionPayload) => {
      broadcastShipperSessionRefreshed(payload);
      applyServerSession(payload.accessToken, payload.user, payload.expiresAt);
      setIsBootstrapping(false);
    },
    [applyServerSession],
  );

  const loginWithPhone = useCallback(
    async (
      countryCode: CountryOption['dialCode'],
      phoneNumber: string,
      password: string,
    ): Promise<LoginActionResult> => {
      const normalizedDigits = normalizePhoneDigits(phoneNumber);
      const result = await loginShipperApi(
        countryCode,
        normalizedDigits,
        password,
        i18n.language,
      );

      if (result.ok && result.data) {
        broadcastShipperSessionRefreshed(result.data);
        applyServerSession(
          result.data.accessToken,
          result.data.user,
          result.data.expiresAt,
        );
        setIsBootstrapping(false);
        return { ok: true };
      }

      return {
        ok: false,
        errorCode: result.code,
        errorMessage: result.message,
        errorKey: result.fallbackKey ?? 'errors.http.unauthorized',
        meta: result.meta,
      };
    },
    [applyServerSession, i18n.language],
  );

  const reauthenticateSession = useCallback(
    async (password: string): Promise<LoginActionResult> => {
      if (!user) {
        return { ok: false, errorKey: 'errors.http.unauthorized' };
      }
      return loginWithPhone(
        user.countryCode as CountryOption['dialCode'],
        user.phoneNumber,
        password,
      );
    },
    [loginWithPhone, user],
  );

  const submitIdentityVerification = useCallback(
    async (input: SubmitIdentityInput): Promise<LoginActionResult> => {
      const token = readStoredToken();
      if (!token) {
        return { ok: false, errorKey: 'errors.http.unauthorized' };
      }

      const formData = new FormData();
      formData.append('firstName', input.firstName.trim());
      formData.append('secondName', input.secondName.trim());
      formData.append('thirdName', input.thirdName.trim());
      formData.append('lastName', input.lastName.trim());
      formData.append('nationalityCode', input.nationalityCode);
      formData.append('idNumber', input.idNumber.trim());
      formData.append('idIssuingAuthority', input.idIssuingAuthority.trim());
      formData.append('idIssueDate', input.idIssueDate);
      formData.append('idExpiryDate', input.idExpiryDate);
      formData.append('placeOfBirth', input.placeOfBirth.trim());
      formData.append('dateOfBirth', input.dateOfBirth);

      for (const doc of input.documents) {
        if (!doc.file) continue;
        if (doc.docType === 'ID_FRONT') {
          formData.append('idFront', doc.file);
        } else if (doc.docType === 'ID_BACK') {
          formData.append('idBack', doc.file);
        } else if (doc.docType === 'SELFIE_WITH_ID') {
          formData.append('selfieWithId', doc.file);
        }
      }

      const result = await submitPersonalIdVerificationApi(
        token,
        formData,
        i18n.language,
      );

      if (result.ok && result.data) {
        await refreshSession();
        return { ok: true };
      }

      return {
        ok: false,
        errorCode: result.code,
        errorMessage: result.message,
        errorKey: result.fallbackKey ?? 'errors.unknown',
      };
    },
    [i18n.language, refreshSession],
  );

  const submitCompanyUpgrade = useCallback(
    async (input: SubmitCompanyInput): Promise<LoginActionResult> => {
      const token = readStoredToken();
      if (!token) {
        return { ok: false, errorKey: 'errors.http.unauthorized' };
      }

      const formData = new FormData();
      formData.append('enterpriseName', input.enterpriseName.trim());
      formData.append(
        'commercialRegistrationNumber',
        input.commercialRegistrationNumber.trim(),
      );
      formData.append('crExpiryDate', input.crExpiryDate);

      for (const doc of input.documents) {
        if (!doc.file) continue;
        if (doc.docType === 'CR_PDF') {
          formData.append('crPdf', doc.file);
        } else if (doc.docType === 'CR_FRONT') {
          formData.append('crFront', doc.file);
        } else if (doc.docType === 'CR_BACK') {
          formData.append('crBack', doc.file);
        } else if (doc.docType === 'TAX_CARD') {
          formData.append('taxCard', doc.file);
        }
      }

      const result = await submitCompanyVerificationApi(
        token,
        formData,
        i18n.language,
      );

      if (result.ok && result.data) {
        await refreshSession();
        return { ok: true };
      }

      return {
        ok: false,
        errorCode: result.code,
        errorMessage: result.message,
        errorKey: result.fallbackKey ?? 'errors.unknown',
      };
    },
    [i18n.language, refreshSession],
  );

  const signOut = useCallback(() => {
    void logoutShipperApi(i18n.language, accessToken);
    broadcastShipperSignedOut();
    clearSession();
  }, [accessToken, clearSession, i18n.language]);

  const dismissRealtimeUpdateBanner = useCallback(() => {
    setHasPendingRealtimeUpdate(false);
  }, []);

  const applyRealtimeUpdateNow = useCallback(async () => {
    setHasPendingRealtimeUpdate(false);
    await refreshSession();
  }, [refreshSession]);

  const value: ShipperSessionContextValue = {
    user,
    accessToken,
    isBootstrapping,
    isAuthenticated: Boolean(user && accessToken),
    reauthRequired,
    reauthRequiresDeviceOtp,
    hasPendingRealtimeUpdate,
    dismissRealtimeUpdateBanner,
    applyRealtimeUpdateNow,
    loginWithPhone,
    reauthenticateSession,
    establishSessionFromAuth,
    refreshSession,
    submitIdentityVerification,
    submitCompanyUpgrade,
    signOut,
  };

  return (
    <ShipperSessionContext.Provider value={value}>
      {children}
    </ShipperSessionContext.Provider>
  );
}
