import { afterEach, describe, expect, it } from 'vitest';
import { ShipperApiError } from '../../../../shared/api/httpClient.ts';
import type { MySecurityDepositSummaryDto } from '../../types/wallet.types.ts';
import {
  clearAllPendingAttempts,
  clearPendingAttempt,
  isDefinitiveServerRejection,
  minorToInputString,
  minorToNumber,
  numberToMinor,
  parseDecimalToMinor,
  readPendingAttempt,
  resolveEligibilityStatus,
  savePendingAttempt,
} from '../securityDepositMath.ts';

function baseSummary(
  overrides: Partial<MySecurityDepositSummaryDto> = {},
): MySecurityDepositSummaryDto {
  return {
    currencyCode: 'YER',
    securityDepositBalance: 0,
    securityDepositLockedAmount: 0,
    securityDepositFreeBalance: 0,
    securityDepositShortfallAmount: 0,
    availableBalance: 100000,
    heldBalance: 0,
    openCasesCount: 0,
    needsReplenishment: false,
    replenishmentGapAmount: 0,
    effectivePolicy: {
      hasActivePolicy: true,
      actorRoleCode: 'ShipperOwner',
      currencyCode: 'YER',
      enforcementMode: 'Exempt',
      slashMakerCheckerThreshold: 0,
      isOverridden: false,
    },
    ...overrides,
  };
}

describe('securityDepositMath', () => {
  afterEach(() => {
    window.sessionStorage.clear();
  });

  it('handles 4-decimal BigInt arithmetic without floating-point drift', () => {
    const a = parseDecimalToMinor('0.1');
    const b = parseDecimalToMinor('0.2');
    expect(a).toBe(1000n);
    expect(b).toBe(2000n);
    expect(minorToInputString((a ?? 0n) + (b ?? 0n))).toBe('0.3');
    expect(minorToNumber(numberToMinor(50000.1234))).toBe(50000.1234);
    expect(parseDecimalToMinor('-10')).toBeNull();
    expect(parseDecimalToMinor('12.12345')).toBeNull();
  });

  it('never treats missing or inactive policy as Exempt (Fail-Closed)', () => {
    expect(resolveEligibilityStatus(null)).toBe('PolicyUnavailable');
    expect(
      resolveEligibilityStatus(baseSummary({ effectivePolicy: null })),
    ).toBe('PolicyUnavailable');
    expect(
      resolveEligibilityStatus(
        baseSummary({
          effectivePolicy: {
            hasActivePolicy: false,
            actorRoleCode: 'ShipperOwner',
            currencyCode: 'YER',
            enforcementMode: 'Exempt',
            slashMakerCheckerThreshold: 0,
            isOverridden: false,
          },
        }),
      ),
    ).toBe('PolicyUnavailable');
    expect(
      resolveEligibilityStatus(
        baseSummary({ eligibilityStatus: 'Exempt' }),
      ),
    ).toBe('Exempt');
    // Real backend returns eligibilityStatus="Eligible" with enforcementMode="Exempt" / "OptionalBadge":
    expect(
      resolveEligibilityStatus(
        baseSummary({
          eligibilityStatus: 'Eligible',
          effectivePolicy: {
            hasActivePolicy: true,
            actorRoleCode: 'IndividualShipper',
            currencyCode: 'YER',
            enforcementMode: 'Exempt',
            slashMakerCheckerThreshold: 0,
            isOverridden: false,
          },
        }),
      ),
    ).toBe('Exempt');
    expect(
      resolveEligibilityStatus(
        baseSummary({
          eligibilityStatus: 'Eligible',
          effectivePolicy: {
            hasActivePolicy: true,
            actorRoleCode: 'CommercialShipper',
            currencyCode: 'YER',
            enforcementMode: 'OptionalBadge',
            slashMakerCheckerThreshold: 0,
            isOverridden: false,
          },
        }),
      ),
    ).toBe('OptionalBadge');
  });

  it('distinguishes definitive rejections from unknown outcomes', () => {
    expect(
      isDefinitiveServerRejection(
        new ShipperApiError('validation', 'Below min', 'Finance.SecurityDeposit.BelowRequiredMinimum', 422),
      ),
    ).toBe(true);
    expect(
      isDefinitiveServerRejection(
        new ShipperApiError('conflict', 'Review active', 'Finance.SecurityDeposit.UncoveredClaimReviewActive', 409),
      ),
    ).toBe(true);
    expect(
      isDefinitiveServerRejection(
        new ShipperApiError('forbidden', 'Forbidden', undefined, 403),
      ),
    ).toBe(true);

    // Ambiguous / retry-with-same-key cases:
    expect(
      isDefinitiveServerRejection(
        new ShipperApiError('apiUnavailable', 'Timeout', undefined, 408),
      ),
    ).toBe(false);
    expect(
      isDefinitiveServerRejection(
        new ShipperApiError('serverError', 'Rate limit', undefined, 429),
      ),
    ).toBe(false);
    expect(
      isDefinitiveServerRejection(
        new ShipperApiError('serverError', 'Oops', undefined, 502),
      ),
    ).toBe(false);
    expect(
      isDefinitiveServerRejection(
        new ShipperApiError('conflict', 'Ambiguous conflict', 'Unknown.Code', 409),
      ),
    ).toBe(false);
    expect(
      isDefinitiveServerRejection(
        new ShipperApiError('apiUnavailable'),
      ),
    ).toBe(false);
  });

  it('scopes pending attempts by account/currency/mode and strips extra fields', () => {
    const attemptWithExtra = {
      idempotencyKey: 'key-123',
      mode: 'deposit' as const,
      currencyCode: 'YER',
      amount: '15000',
      unknownOutcome: true,
      createdAtUtc: '2026-12-29T12:00:00Z',
      reason: 'should-never-be-stored',
    };
    savePendingAttempt('acc-A', attemptWithExtra);

    const raw = window.sessionStorage.getItem(
      'hamoola.shipperweb.sd.pendingAttempt:acc-A:YER:deposit',
    );
    expect(raw).not.toBeNull();
    expect(raw).not.toContain('should-never-be-stored');

    expect(readPendingAttempt('acc-A', 'YER', 'deposit')?.idempotencyKey).toBe('key-123');
    expect(readPendingAttempt('acc-B', 'YER', 'deposit')).toBeNull();
    expect(readPendingAttempt('acc-A', 'SAR', 'deposit')).toBeNull();
    expect(readPendingAttempt('acc-A', 'YER', 'refund')).toBeNull();

    clearPendingAttempt('acc-A', 'YER', 'deposit');
    expect(readPendingAttempt('acc-A', 'YER', 'deposit')).toBeNull();

    savePendingAttempt('acc-A', attemptWithExtra);
    clearAllPendingAttempts();
    expect(readPendingAttempt('acc-A', 'YER', 'deposit')).toBeNull();
  });
});
