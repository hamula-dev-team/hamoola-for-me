import { type ReactNode, useCallback, useState } from 'react';
import {
  normalizePhoneDigits,
  type CountryOption,
} from '../validation/validators.ts';
import {
  type CompleteRegistrationInput,
  ShipperSessionContext,
  type ShipperSessionContextValue,
  type ShipperSessionUser,
  type SubmitCompanyInput,
  type SubmitIdentityInput,
} from './shipperSession.ts';

const ACTIVE_USER_KEY = 'hamoola_shipperweb_active_user';
const REGISTERED_ACCOUNTS_KEY = 'hamoola_shipperweb_accounts';

interface StoredAccountEntry {
  password: string;
  profile: ShipperSessionUser;
}

function buildEmptyIdentity(
  firstName: string,
  secondName: string,
  thirdName: string,
  lastName: string,
) {
  return {
    status: 'NOT_SUBMITTED' as const,
    rejectionReason: null,
    verifiedAt: null,
    firstName,
    secondName,
    thirdName,
    lastName,
    nationalityCode: 'YE',
    idNumber: '',
    idIssuingAuthority: '',
    idIssueDate: '',
    idExpiryDate: '',
    placeOfBirth: '',
    dateOfBirth: '',
    documents: [],
  };
}

function buildEmptyCompany() {
  return {
    status: 'NOT_SUBMITTED' as const,
    rejectionReason: null,
    verifiedAt: null,
    enterpriseName: '',
    commercialRegistrationNumber: '',
    crExpiryDate: '',
    documents: [],
  };
}

function readStoredAccounts(): Record<string, StoredAccountEntry> {
  try {
    const raw = window.localStorage.getItem(REGISTERED_ACCOUNTS_KEY);
    if (raw) {
      return JSON.parse(raw) as Record<string, StoredAccountEntry>;
    }
  } catch {
    // Ignore parse errors.
  }
  return {};
}

function writeStoredAccounts(accounts: Record<string, StoredAccountEntry>) {
  try {
    window.localStorage.setItem(
      REGISTERED_ACCOUNTS_KEY,
      JSON.stringify(accounts),
    );
  } catch {
    // Ignore storage write errors.
  }
}

function phoneKey(dialCode: string, phoneNumber: string): string {
  return `${dialCode}:${normalizePhoneDigits(phoneNumber)}`;
}

function readActiveUser(): ShipperSessionUser | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_USER_KEY);
    if (raw) {
      return JSON.parse(raw) as ShipperSessionUser;
    }
  } catch {
    // Ignore storage errors.
  }
  return null;
}

function writeActiveUser(user: ShipperSessionUser | null) {
  try {
    if (!user) {
      window.localStorage.removeItem(ACTIVE_USER_KEY);
    } else {
      window.localStorage.setItem(ACTIVE_USER_KEY, JSON.stringify(user));
    }
  } catch {
    // Ignore storage errors.
  }
}

export function ShipperSessionProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [user, setUser] = useState<ShipperSessionUser | null>(() =>
    readActiveUser(),
  );

  const persistUserUpdate = useCallback((nextUser: ShipperSessionUser) => {
    setUser(nextUser);
    writeActiveUser(nextUser);
    const key = phoneKey(nextUser.countryCode, nextUser.phoneNumber);
    const accounts = readStoredAccounts();
    if (accounts[key]) {
      accounts[key] = { ...accounts[key], profile: nextUser };
      writeStoredAccounts(accounts);
    }
  }, []);

  const loginWithPhone = useCallback(
    (
      countryCode: CountryOption['dialCode'],
      phoneNumber: string,
      password: string,
    ): { ok: boolean; errorKey?: string } => {
      const normalizedDigits = normalizePhoneDigits(phoneNumber);
      const key = phoneKey(countryCode, normalizedDigits);
      const accounts = readStoredAccounts();
      const existing = accounts[key];

      if (existing) {
        if (existing.password !== password) {
          return { ok: false, errorKey: 'errors.http.unauthorized' };
        }
        setUser(existing.profile);
        writeActiveUser(existing.profile);
        return { ok: true };
      }

      // Local interactive fallback when signing in before backend wiring
      const fallbackUser: ShipperSessionUser = {
        id: `shp-${Date.now()}`,
        firstName: '',
        secondName: '',
        thirdName: '',
        lastName: '',
        countryCode,
        phoneNumber: normalizedDigits,
        accountType: 'SHIPPER_INDIVIDUAL',
        verificationStatus: 'UNVERIFIED',
        rejectionReason: null,
        identity: buildEmptyIdentity('', '', '', ''),
        company: buildEmptyCompany(),
      };
      accounts[key] = { password, profile: fallbackUser };
      writeStoredAccounts(accounts);
      setUser(fallbackUser);
      writeActiveUser(fallbackUser);
      return { ok: true };
    },
    [],
  );

  const completeRegistration = useCallback(
    (input: CompleteRegistrationInput) => {
      const normalizedDigits = normalizePhoneDigits(input.phoneNumber);
      const newUser: ShipperSessionUser = {
        id: `shp-${Date.now()}`,
        firstName: input.firstName.trim(),
        secondName: input.secondName.trim(),
        thirdName: input.thirdName.trim(),
        lastName: input.lastName.trim(),
        countryCode: input.countryCode,
        phoneNumber: normalizedDigits,
        accountType: 'SHIPPER_INDIVIDUAL',
        verificationStatus: 'UNVERIFIED',
        rejectionReason: null,
        identity: buildEmptyIdentity(
          input.firstName.trim(),
          input.secondName.trim(),
          input.thirdName.trim(),
          input.lastName.trim(),
        ),
        company: buildEmptyCompany(),
      };
      const accounts = readStoredAccounts();
      accounts[phoneKey(input.countryCode, normalizedDigits)] = {
        password: input.password,
        profile: newUser,
      };
      writeStoredAccounts(accounts);
      setUser(newUser);
      writeActiveUser(newUser);
    },
    [],
  );

  const resetPasswordByPhone = useCallback(
    (
      countryCode: CountryOption['dialCode'],
      phoneNumber: string,
      newPassword: string,
    ): { ok: boolean; errorKey?: string } => {
      const normalizedDigits = normalizePhoneDigits(phoneNumber);
      const key = phoneKey(countryCode, normalizedDigits);
      const accounts = readStoredAccounts();
      if (accounts[key]) {
        accounts[key] = { ...accounts[key], password: newPassword };
        writeStoredAccounts(accounts);
      }
      return { ok: true };
    },
    [],
  );

  const submitIdentityVerification = useCallback(
    (input: SubmitIdentityInput) => {
      if (!user) return;
      const nextUser: ShipperSessionUser = {
        ...user,
        firstName: input.firstName.trim(),
        secondName: input.secondName.trim(),
        thirdName: input.thirdName.trim(),
        lastName: input.lastName.trim(),
        verificationStatus:
          user.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'UNDER_REVIEW',
        rejectionReason: null,
        identity: {
          status: 'UNDER_REVIEW',
          rejectionReason: null,
          verifiedAt: user.identity.verifiedAt,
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
      persistUserUpdate(nextUser);
    },
    [user, persistUserUpdate],
  );

  const submitCompanyUpgrade = useCallback(
    (input: SubmitCompanyInput) => {
      if (!user) return;
      const nextUser: ShipperSessionUser = {
        ...user,
        company: {
          status: 'UNDER_REVIEW',
          rejectionReason: null,
          verifiedAt: user.company.verifiedAt,
          enterpriseName: input.enterpriseName.trim(),
          commercialRegistrationNumber: input.commercialRegistrationNumber.trim(),
          crExpiryDate: input.crExpiryDate,
          documents: input.documents,
        },
      };
      persistUserUpdate(nextUser);
    },
    [user, persistUserUpdate],
  );

  const signOut = useCallback(() => {
    setUser(null);
    writeActiveUser(null);
  }, []);

  const value: ShipperSessionContextValue = {
    user,
    isAuthenticated: Boolean(user),
    loginWithPhone,
    completeRegistration,
    resetPasswordByPhone,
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
