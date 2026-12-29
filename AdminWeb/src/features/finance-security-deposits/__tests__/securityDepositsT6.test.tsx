import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../../shared/i18n/index.ts';
import arCommon from '../../../shared/i18n/locales/ar/common.json';
import arLedgerSagas from '../../../shared/i18n/locales/ar/ledgerSagas.json';
import arSecurityDeposits from '../../../shared/i18n/locales/ar/securityDeposits.json';
import { ReadinessBanner } from '../components/ReadinessBanner.tsx';
import { ResolveUncoveredReviewModal } from '../components/ResolveUncoveredReviewModal.tsx';
import {
  R1_SUPPORTED_MODES,
  type SecurityDepositCaseDto,
  type SecurityDepositReadinessStatusDto,
} from '../types/securityDeposit.types.ts';
import {
  fmtSecurityMoney,
  isRaisingRequiredAmount,
  resolveCaseStripeClass,
} from '../utils/securityDepositFormat.ts';

const SAMPLE_CASE: SecurityDepositCaseDto = {
  caseId: 'case-1',
  caseReference: 'SD-2026-0001',
  violatorOwnerAccountId: 'owner-1',
  violatorDisplayName: 'شركة النقل النموذجية',
  violatorRoleLabel: 'TransportPartner',
  currencyCode: 'YER',
  policySnapshotJson: '{}',
  lockedAmount: 50000,
  compensationAmount: 45000,
  penaltyAmount: 20000,
  shortfallAmount: 15000,
  paidCompensationAmount: 45000,
  uncoveredCompensationAmount: 0,
  paidPenaltyAmount: 5000,
  uncoveredPenaltyAmount: 15000,
  uncoveredClaimReviewStatus: 'PendingReview',
  uncoveredClaimReviewDueAtUtc: '2027-01-12T00:00:00Z',
  caseStatus: 'Settled',
  reason: 'Late cancellation',
  createdByActorUserId: 'admin-1',
  createdAtUtc: '2026-12-29T00:00:00Z',
  isSelfOwnedCase: false,
  canCurrentActorApproveProposal: true,
  concurrencyVersion: 3,
};

function wrap(node: React.ReactElement) {
  return <I18nextProvider i18n={i18n}>{node}</I18nextProvider>;
}

describe('T6 AdminWeb Security Deposit helpers & contracts', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('ar');
  });

  afterEach(() => {
    cleanup();
  });

  it('excludes ProgressiveReserve from R1_SUPPORTED_MODES', () => {
    expect(R1_SUPPORTED_MODES).toEqual([
      'Exempt',
      'OptionalBadge',
      'FixedRequired',
    ]);
    expect(R1_SUPPORTED_MODES).not.toContain('ProgressiveReserve');
  });

  it('formats money with BiDi isolates and currency precision', () => {
    expect(fmtSecurityMoney(null, 'YER')).toBe('—');
    expect(fmtSecurityMoney(15000, 'YER')).toBe('\u206615,000\u00A0YER\u2069');
    expect(fmtSecurityMoney(125.5, 'USD')).toBe('\u2066125.50\u00A0USD\u2069');
  });

  it('maps case and uncovered review statuses to semantic v2.1 stripes', () => {
    expect(resolveCaseStripeClass('Settled', 'PendingReview')).toBe('card-stripe-danger');
    expect(resolveCaseStripeClass('LockedForReview', null)).toBe('card-stripe-bronze');
    expect(resolveCaseStripeClass('PendingSuperAdminApproval', null)).toBe('card-stripe-gold');
    expect(resolveCaseStripeClass('Settled', 'Closed')).toBe('card-stripe-info');
    expect(resolveCaseStripeClass('Released', null)).toBe('card-stripe-success');
    expect(resolveCaseStripeClass('Cancelled', null)).toBe('card-stripe-obsidian');
  });

  it('detects raising required deposit threshold only on FixedRequired increases', () => {
    expect(isRaisingRequiredAmount('FixedRequired', 150000, 100000)).toBe(true);
    expect(isRaisingRequiredAmount('FixedRequired', 100000, 100000)).toBe(false);
    expect(isRaisingRequiredAmount('FixedRequired', 80000, 100000)).toBe(false);
    expect(isRaisingRequiredAmount('FixedRequired', 100000, null)).toBe(false);
    expect(isRaisingRequiredAmount('Exempt', 200000, 100000)).toBe(false);
  });

  it('contains zero banned legacy terms in Arabic AdminWeb locales', () => {
    const banned = /الكفالة|كفالة|الاستعاضة|استعاضة/;
    expect(banned.test(JSON.stringify(arCommon))).toBe(false);
    expect(banned.test(JSON.stringify(arLedgerSagas))).toBe(false);
    expect(banned.test(JSON.stringify(arSecurityDeposits))).toBe(false);
  });
});

describe('T6 ReadinessBanner', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('ar');
  });

  afterEach(() => {
    cleanup();
  });

  it('shows configure actions only to SuperAdmin when policies are missing', () => {
    const onConfigureRole = vi.fn();
    const readiness: SecurityDepositReadinessStatusDto = {
      currencyCode: 'YER',
      isReady: false,
      roles: [
        {
          actorRoleCode: 'IndividualShipper',
          hasActivePolicy: true,
          enforcementMode: 'Exempt',
          isSupportedInR1: true,
          statusCode: 'Ready',
        },
        {
          actorRoleCode: 'TransportPartner',
          hasActivePolicy: false,
          enforcementMode: null,
          isSupportedInR1: false,
          statusCode: 'MissingPolicy',
        },
      ],
    };

    const { rerender } = render(
      wrap(
        <ReadinessBanner
          readiness={readiness}
          isSuperAdmin={true}
          onConfigureRole={onConfigureRole}
          onGoToPolicies={vi.fn()}
        />,
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: /إعداد|Configure/i }));
    expect(onConfigureRole).toHaveBeenCalledWith('TransportPartner', 'YER');

    rerender(
      wrap(
        <ReadinessBanner
          readiness={readiness}
          isSuperAdmin={false}
          onConfigureRole={onConfigureRole}
          onGoToPolicies={vi.fn()}
        />,
      ),
    );
    expect(screen.queryByRole('button', { name: /إعداد|Configure/i })).toBeNull();
  });

  it('renders a calm strip when all roles are ready', () => {
    const readiness: SecurityDepositReadinessStatusDto = {
      currencyCode: 'YER',
      isReady: true,
      roles: [],
    };
    render(
      wrap(
        <ReadinessBanner
          readiness={readiness}
          isSuperAdmin={true}
          onConfigureRole={vi.fn()}
          onGoToPolicies={vi.fn()}
        />,
      ),
    );
    expect(screen.queryByRole('button', { name: /إدارة السياسات|Manage Policies/i })).toBeNull();
  });
});

describe('T6 ResolveUncoveredReviewModal', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('ar');
  });

  afterEach(() => {
    cleanup();
  });

  it('requires at least 5 characters of notes and submits exact resolution payload', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      wrap(
        <ResolveUncoveredReviewModal
          activeCase={SAMPLE_CASE}
          busy={false}
          serverError={null}
          onClose={vi.fn()}
          onSubmit={onSubmit}
        />,
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: /اعتماد قرار المراجعة|Confirm Resolution/i }));
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Waived' } });
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'Approved waiver after review' },
    });
    fireEvent.click(screen.getByRole('button', { name: /اعتماد قرار المراجعة|Confirm Resolution/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        caseId: 'case-1',
        concurrencyVersion: 3,
        resolutionStatus: 'Waived',
        notes: 'Approved waiver after review',
      });
    });
  });
});
