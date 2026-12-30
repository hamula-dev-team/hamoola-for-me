import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type AuthSessionPayload,
  fetchCurrentShipperApi,
  loginShipperApi,
  logoutShipperApi,
  type ServerAuthenticatedShipperDto,
} from '../api/identityAuthApi.ts';
import { getConnectivityOnline } from '../connectivity/connectivityState.ts';
import { clearAllPendingAttempts } from '../../features/wallet/utils/securityDepositMath.ts';
import {
  SHIPPER_TOKEN_STORAGE_KEY,
  broadcastShipperSessionRefreshed,
  broadcastShipperSignedOut,
  configureShipperSessionHandlers,
  setActiveShipperToken,
} from './sessionManager.ts';
import {
  fetchMyPersonalIdVerificationApi,
  fetchMyVerifiedShipperProfileApi,
  type MyPersonalIdVerificationDto,
  type ShipperProfileSummaryDto,
  submitPersonalIdVerificationApi,
} from '../api/verificationApi.ts';
import {
  normalizePhoneDigits,
  type CountryOption,
} from '../validation/validators.ts';
import {
  type LoginActionResult,
  ShipperSessionContext,
  type ShipperSessionContextValue,
  type ShipperSessionUser,
  type SubmitCompanyInput,
  type SubmitIdentityInput,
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

function mapServerUserToSessionUser(
  dto: ServerAuthenticatedShipperDto,
  verification?: MyPersonalIdVerificationDto | null,
  profile?: ShipperProfileSummaryDto | null,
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
      documents: (verification?.documents ?? []).map((doc) => ({
        docType: doc.documentType,
        fileName: `${(doc.mimeType.split('/')[1] || 'FILE').toUpperCase()} · ${Math.max(1, Math.round(doc.fileSizeBytes / 1024))} KB`,
        mimeType: doc.mimeType,
        sizeBytes: doc.fileSizeBytes,
        requestId: verification?.requestId ?? undefined,
        isPreserved: true,
      })),
    },
    company: {
      status: isBusiness ? 'APPROVED' : 'NOT_SUBMITTED',
      rejectionReason: null,
      verifiedAt: profile?.approvedAt ?? null,
      enterpriseName: profile?.enterpriseName ?? '',
      commercialRegistrationNumber:
        profile?.commercialRegistrationNumber ?? '',
      crExpiryDate: profile?.crExpiryDate ?? '',
      documents: [],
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

  const hydrateSessionUser = useCallback(
    async (
      token: string,
      dto: ServerAuthenticatedShipperDto,
    ): Promise<ShipperSessionUser> => {
      if (dto.globalStatus === 'PENDING_DELETION') {
        return mapServerUserToSessionUser(dto);
      }
      const [verificationRes, profileRes] = await Promise.all([
        fetchMyPersonalIdVerificationApi(token, i18n.language),
        dto.verificationStatus === 'VERIFIED'
          ? fetchMyVerifiedShipperProfileApi(token, i18n.language)
          : Promise.resolve(null),
      ]);

      return mapServerUserToSessionUser(
        dto,
        verificationRes.ok ? verificationRes.data : null,
        profileRes && profileRes.ok ? profileRes.data : null,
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
    clearAllPendingAttempts();
    writeStoredToken(null);
    setActiveShipperToken(null);
    setAccessToken(null);
    setReauthRequired(false);
    setUser(null);
  }, []);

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
      onRequireReauthModal: () => {
        setReauthRequired(true);
      },
      onRedirectToLogin: () => {
        clearSession();
        setIsBootstrapping(false);
      },
    });
    return () => configureShipperSessionHandlers(null);
  }, [applyServerSession, clearSession]);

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
      return true;
    }

    // Never wipe user session on offline/timeout/5xx transient errors.
    if (res.status === 401 || res.status === 403) {
      clearSession();
    }
    return false;
  }, [clearSession, hydrateSessionUser, i18n.language]);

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
    const syncOnFocus = () => {
      if (document.visibilityState === 'hidden' || !getConnectivityOnline()) return;
      const now = Date.now();
      if (now - lastSyncMs < 2500) return;
      lastSyncMs = now;
      if (readStoredToken()) {
        void refreshSession();
      }
    };

    window.addEventListener('focus', syncOnFocus);
    document.addEventListener('visibilitychange', syncOnFocus);
    return () => {
      window.removeEventListener('focus', syncOnFocus);
      document.removeEventListener('visibilitychange', syncOnFocus);
    };
  }, [refreshSession]);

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
    (input: SubmitCompanyInput) => {
      setUser((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          company: {
            status: 'UNDER_REVIEW',
            rejectionReason: null,
            verifiedAt: prev.company.verifiedAt,
            enterpriseName: input.enterpriseName.trim(),
            commercialRegistrationNumber:
              input.commercialRegistrationNumber.trim(),
            crExpiryDate: input.crExpiryDate,
            documents: input.documents,
          },
        };
      });
    },
    [],
  );

  const signOut = useCallback(() => {
    void logoutShipperApi(i18n.language, accessToken);
    broadcastShipperSignedOut();
    clearSession();
  }, [accessToken, clearSession, i18n.language]);

  const value: ShipperSessionContextValue = {
    user,
    accessToken,
    isBootstrapping,
    isAuthenticated: Boolean(user && accessToken),
    reauthRequired,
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
