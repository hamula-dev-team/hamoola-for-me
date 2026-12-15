import { type ReactNode, useCallback, useState } from 'react';
import {
  type CountryOption,
  type LicenseCategory,
  normalizePhoneDigits,
} from '../validation/validators.ts';
import {
  type PartnerSessionContextValue,
  type PartnerSessionUser,
  type RegistrationDraftState,
  PartnerSessionContext,
  type SubmitUnifiedVerificationInput,
  type SubmitVehicleInput,
  type UploadedDocMeta,
} from './partnerSession.ts';

const ACTIVE_USER_KEY = 'hamoola_partnerweb_active_user';
const REGISTERED_ACCOUNTS_KEY = 'hamoola_partnerweb_accounts';
const REG_DRAFT_KEY = 'hamoola_partnerweb_reg_draft';

interface StoredPartnerEntry {
  password: string;
  profile: PartnerSessionUser;
}

const DEFAULT_REG_DRAFT: RegistrationDraftState = {
  firstName: '',
  secondName: '',
  thirdName: '',
  lastName: '',
  countryCode: '+967',
  phoneNumber: '',
  termsAccepted: false,
  otpVerified: false,
};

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
    licenseStatus: 'NOT_SUBMITTED' as const,
    rejectionReason: null,
    verifiedAt: null,
    enterpriseName: '',
    commercialRegistrationNumber: '',
    crExpiryDate: '',
    transportLicenseNumber: '',
    transportLicenseExpiryDate: '',
    documents: [],
  };
}

function readStoredAccounts(): Record<string, StoredPartnerEntry> {
  try {
    const raw = window.localStorage.getItem(REGISTERED_ACCOUNTS_KEY);
    if (raw) {
      return JSON.parse(raw) as Record<string, StoredPartnerEntry>;
    }
  } catch {
    // Ignore parse errors.
  }
  return {};
}

function writeStoredAccounts(accounts: Record<string, StoredPartnerEntry>) {
  try {
    window.localStorage.setItem(
      REGISTERED_ACCOUNTS_KEY,
      JSON.stringify(accounts),
    );
  } catch {
    // Ignore write errors.
  }
}

function phoneKey(dialCode: string, phoneNumber: string): string {
  return `${dialCode}:${normalizePhoneDigits(phoneNumber)}`;
}

function readActiveUser(): PartnerSessionUser | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_USER_KEY);
    if (raw) {
      return JSON.parse(raw) as PartnerSessionUser;
    }
  } catch {
    // Ignore storage read errors.
  }
  return null;
}

function writeActiveUser(user: PartnerSessionUser | null) {
  try {
    if (!user) {
      window.localStorage.removeItem(ACTIVE_USER_KEY);
    } else {
      window.localStorage.setItem(ACTIVE_USER_KEY, JSON.stringify(user));
    }
  } catch {
    // Ignore storage write errors.
  }
}

function readRegDraft(): RegistrationDraftState {
  try {
    const raw = window.sessionStorage.getItem(REG_DRAFT_KEY);
    if (raw) {
      return {
        ...DEFAULT_REG_DRAFT,
        ...(JSON.parse(raw) as Partial<RegistrationDraftState>),
      };
    }
  } catch {
    // Ignore read errors.
  }
  return DEFAULT_REG_DRAFT;
}

function writeRegDraft(draft: RegistrationDraftState) {
  try {
    window.sessionStorage.setItem(REG_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore write errors.
  }
}

export function PartnerSessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PartnerSessionUser | null>(() =>
    readActiveUser(),
  );
  const [registrationDraft, setRegistrationDraft] =
    useState<RegistrationDraftState>(() => readRegDraft());

  const updateRegistrationDraft = useCallback(
    (patch: Partial<RegistrationDraftState>) => {
      setRegistrationDraft((prev) => {
        const next = { ...prev, ...patch };
        writeRegDraft(next);
        return next;
      });
    },
    [],
  );

  const clearRegistrationDraft = useCallback(() => {
    setRegistrationDraft(DEFAULT_REG_DRAFT);
    try {
      window.sessionStorage.removeItem(REG_DRAFT_KEY);
    } catch {
      // Ignore removal errors.
    }
  }, []);

  const persistUserUpdate = useCallback((nextUser: PartnerSessionUser) => {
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

      const fallbackUser: PartnerSessionUser = {
        id: `prt-${Date.now()}`,
        firstName: '',
        secondName: '',
        thirdName: '',
        lastName: '',
        countryCode,
        phoneNumber: normalizedDigits,
        accountType: 'TRANSPORT_PARTNER',
        verificationStatus: 'UNVERIFIED',
        companyCode: null,
        rejectionReason: null,
        identity: buildEmptyIdentity('', '', '', ''),
        company: buildEmptyCompany(),
        vehicles: [],
        drivers: [],
        assignments: [],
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
    (password: string) => {
      const normalizedDigits = normalizePhoneDigits(
        registrationDraft.phoneNumber,
      );
      const newUser: PartnerSessionUser = {
        id: `prt-${Date.now()}`,
        firstName: registrationDraft.firstName.trim(),
        secondName: registrationDraft.secondName.trim(),
        thirdName: registrationDraft.thirdName.trim(),
        lastName: registrationDraft.lastName.trim(),
        countryCode: registrationDraft.countryCode,
        phoneNumber: normalizedDigits,
        accountType: 'TRANSPORT_PARTNER',
        verificationStatus: 'UNVERIFIED',
        companyCode: null,
        rejectionReason: null,
        identity: buildEmptyIdentity(
          registrationDraft.firstName.trim(),
          registrationDraft.secondName.trim(),
          registrationDraft.thirdName.trim(),
          registrationDraft.lastName.trim(),
        ),
        company: buildEmptyCompany(),
        vehicles: [],
        drivers: [],
        assignments: [],
      };
      const accounts = readStoredAccounts();
      accounts[phoneKey(registrationDraft.countryCode, normalizedDigits)] = {
        password,
        profile: newUser,
      };
      writeStoredAccounts(accounts);
      setUser(newUser);
      writeActiveUser(newUser);
      clearRegistrationDraft();
    },
    [registrationDraft, clearRegistrationDraft],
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

  const submitUnifiedVerification = useCallback(
    (input: SubmitUnifiedVerificationInput) => {
      if (!user) return;
      const nextUser: PartnerSessionUser = {
        ...user,
        firstName: input.identity.firstName.trim(),
        secondName: input.identity.secondName.trim(),
        thirdName: input.identity.thirdName.trim(),
        lastName: input.identity.lastName.trim(),
        verificationStatus:
          user.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'UNDER_REVIEW',
        rejectionReason: null,
        identity: {
          ...input.identity,
          status: 'UNDER_REVIEW',
          rejectionReason: null,
          verifiedAt: user.identity.verifiedAt,
        },
        company: {
          ...input.company,
          status: 'UNDER_REVIEW',
          licenseStatus: 'UNDER_REVIEW',
          rejectionReason: null,
          verifiedAt: user.company.verifiedAt,
        },
      };
      persistUserUpdate(nextUser);
    },
    [user, persistUserUpdate],
  );

  const renewTransportLicense = useCallback(
    (
      licenseNumber: string,
      expiryDate: string,
      document?: UploadedDocMeta | null,
    ) => {
      if (!user) return;
      const otherDocs = user.company.documents.filter(
        (d) => d.docType !== 'TRANSPORT_LICENSE',
      );
      const nextDocs = document ? [...otherDocs, document] : user.company.documents;
      const nextUser: PartnerSessionUser = {
        ...user,
        company: {
          ...user.company,
          transportLicenseNumber: licenseNumber.trim(),
          transportLicenseExpiryDate: expiryDate,
          licenseStatus: 'UNDER_REVIEW',
          documents: nextDocs,
        },
      };
      persistUserUpdate(nextUser);
    },
    [user, persistUserUpdate],
  );

  const submitVehicle = useCallback(
    (input: SubmitVehicleInput) => {
      if (!user) return;
      const nextUser: PartnerSessionUser = {
        ...user,
        vehicles: [
          ...user.vehicles,
          {
            id: `veh-${Date.now()}`,
            ...input,
            status: 'UNDER_REVIEW',
            operationalState: 'READY',
          },
        ],
      };
      persistUserUpdate(nextUser);
    },
    [user, persistUserUpdate],
  );

  const inviteFleetDriver = useCallback(
    (fullName: string, phone: string, licenseCategory: LicenseCategory) => {
      if (!user) return;
      const nextUser: PartnerSessionUser = {
        ...user,
        drivers: [
          ...user.drivers,
          {
            id: `drv-${Date.now()}`,
            fullName: fullName.trim(),
            phone: phone.trim(),
            licenseCategory,
            affiliationStatus: 'ACTIVE',
          },
        ],
      };
      persistUserUpdate(nextUser);
    },
    [user, persistUserUpdate],
  );

  const assignVehicleToDriver = useCallback(
    (vehicleId: string, driverId: string, assignedAt: string, notes: string) => {
      if (!user) return;
      const nextUser: PartnerSessionUser = {
        ...user,
        assignments: [
          ...user.assignments.filter((a) => a.vehicleId !== vehicleId),
          {
            id: `asg-${Date.now()}`,
            vehicleId,
            driverId,
            assignedAt: assignedAt || new Date().toISOString().slice(0, 10),
            notes: notes.trim(),
          },
        ],
      };
      persistUserUpdate(nextUser);
    },
    [user, persistUserUpdate],
  );

  const signOut = useCallback(() => {
    setUser(null);
    writeActiveUser(null);
  }, []);

  const value: PartnerSessionContextValue = {
    user,
    isAuthenticated: Boolean(user),
    registrationDraft,
    updateRegistrationDraft,
    clearRegistrationDraft,
    loginWithPhone,
    completeRegistration,
    resetPasswordByPhone,
    submitUnifiedVerification,
    renewTransportLicense,
    submitVehicle,
    inviteFleetDriver,
    assignVehicleToDriver,
    signOut,
  };

  return (
    <PartnerSessionContext.Provider value={value}>
      {children}
    </PartnerSessionContext.Provider>
  );
}
