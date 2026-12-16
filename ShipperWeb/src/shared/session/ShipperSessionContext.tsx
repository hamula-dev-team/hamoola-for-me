import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type AuthSessionPayload,
  fetchCurrentShipperApi,
  loginShipperApi,
  type ServerAuthenticatedShipperDto,
} from '../api/identityAuthApi.ts';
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

const ACCESS_TOKEN_KEY = 'hamoola_shipperweb_access_token';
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
) {
  switch (verificationStatus) {
    case 'VERIFIED':
      return 'APPROVED' as const;
    case 'UNDER_REVIEW':
      return 'UNDER_REVIEW' as const;
    case 'REJECTED':
      return 'REJECTED' as const;
    default:
      return 'NOT_SUBMITTED' as const;
  }
}

function mapServerUserToSessionUser(
  dto: ServerAuthenticatedShipperDto,
): ShipperSessionUser {
  const isBusiness = dto.accountType === 'SHIPPER_BUSINESS';
  return {
    id: dto.userId,
    portalAccountId: dto.portalAccountId,
    portalCode: dto.portalCode,
    firstName: dto.firstName,
    secondName: dto.secondName,
    thirdName: dto.thirdName,
    lastName: dto.lastName,
    countryCode: dto.countryCode,
    phoneNumber: dto.phoneNumber,
    accountType: isBusiness ? 'SHIPPER_BUSINESS' : 'SHIPPER_INDIVIDUAL',
    verificationStatus: dto.verificationStatus,
    rejectionReason: null,
    identity: {
      status: mapVerificationToIdentityStatus(dto.verificationStatus),
      rejectionReason: null,
      verifiedAt: null,
      firstName: dto.firstName,
      secondName: dto.secondName,
      thirdName: dto.thirdName,
      lastName: dto.lastName,
      nationalityCode: 'YE',
      idNumber: '',
      idIssuingAuthority: '',
      idIssueDate: '',
      idExpiryDate: '',
      placeOfBirth: '',
      dateOfBirth: '',
      documents: [],
    },
    company: {
      status: isBusiness ? 'APPROVED' : 'NOT_SUBMITTED',
      rejectionReason: null,
      verifiedAt: null,
      enterpriseName: '',
      commercialRegistrationNumber: '',
      crExpiryDate: '',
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
  const [accessToken, setAccessToken] = useState<string | null>(() =>
    readStoredToken(),
  );
  const [user, setUser] = useState<ShipperSessionUser | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState<boolean>(() =>
    Boolean(readStoredToken()),
  );

  const applyServerSession = useCallback((token: string, dto: ServerAuthenticatedShipperDto) => {
    writeStoredToken(token);
    setAccessToken(token);
    setUser(mapServerUserToSessionUser(dto));
  }, []);

  const clearSession = useCallback(() => {
    writeStoredToken(null);
    setAccessToken(null);
    setUser(null);
  }, []);

  const refreshSession = useCallback(async (): Promise<boolean> => {
    const token = readStoredToken();
    if (!token) {
      clearSession();
      return false;
    }

    const res = await fetchCurrentShipperApi(token, i18n.language);
    if (res.ok && res.data) {
      setAccessToken(token);
      setUser(mapServerUserToSessionUser(res.data));
      return true;
    }

    clearSession();
    return false;
  }, [clearSession, i18n.language]);

  useEffect(() => {
    let active = true;
    const initialToken = readStoredToken();
    if (!initialToken) {
      return;
    }

    void fetchCurrentShipperApi(initialToken, i18n.language).then((res) => {
      if (!active) return;
      if (res.ok && res.data) {
        setAccessToken(initialToken);
        setUser(mapServerUserToSessionUser(res.data));
      } else {
        clearSession();
      }
      setIsBootstrapping(false);
    });

    return () => {
      active = false;
    };
  }, [clearSession, i18n.language]);

  const establishSessionFromAuth = useCallback(
    (payload: AuthSessionPayload) => {
      applyServerSession(payload.accessToken, payload.user);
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
        applyServerSession(result.data.accessToken, result.data.user);
        setIsBootstrapping(false);
        return { ok: true };
      }

      return {
        ok: false,
        errorMessage: result.message,
        errorKey: result.fallbackKey ?? 'errors.http.unauthorized',
      };
    },
    [applyServerSession, i18n.language],
  );

  // Kept for temporary local UI state compatibility until backend KYC endpoints are implemented.
  const submitIdentityVerification = useCallback(
    (input: SubmitIdentityInput) => {
      setUser((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          firstName: input.firstName.trim(),
          secondName: input.secondName.trim(),
          thirdName: input.thirdName.trim(),
          lastName: input.lastName.trim(),
          verificationStatus:
            prev.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'UNDER_REVIEW',
          rejectionReason: null,
          identity: {
            status: 'UNDER_REVIEW',
            rejectionReason: null,
            verifiedAt: prev.identity.verifiedAt,
            firstName: input.firstName.trim(),
            secondName: input.secondName.trim(),
            thirdName: input.thirdName.trim(),
            lastName: input.lastName.trim(),
            nationalityCode: input.nationalityCode,
            idNumber: input.idNumber.trim(),
            idIssuingAuthority: input.idIssuingAuthority.trim(),
            idIssueDate: input.idIssueDate,
            idExpiryDate: input.idExpiryDate,
            placeOfBirth: input.placeOfBirth.trim(),
            dateOfBirth: input.dateOfBirth,
            documents: input.documents,
          },
        };
      });
    },
    [],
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
    clearSession();
  }, [clearSession]);

  const value: ShipperSessionContextValue = {
    user,
    accessToken,
    isBootstrapping,
    isAuthenticated: Boolean(user && accessToken),
    loginWithPhone,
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
