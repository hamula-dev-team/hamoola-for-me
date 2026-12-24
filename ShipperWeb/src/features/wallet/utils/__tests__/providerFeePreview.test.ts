import { describe, expect, it } from 'vitest';
import { computeProviderFeePreview } from '../providerFeePreview.ts';
import type { ActiveProviderConfigSummaryDto } from '../../types/wallet.types.ts';

function makeConfig(
  overrides: Partial<ActiveProviderConfigSummaryDto>,
): ActiveProviderConfigSummaryDto {
  return {
    providerConfigId: 'cfg-1',
    financialProviderId: 'prov-1',
    configVersion: 1,
    integrationMode: 'ManualReceiptOnly',
    feeType: 'None',
    feeValue: 0,
    minOperationAmount: null,
    maxOperationAmount: null,
    ...overrides,
  };
}

describe('computeProviderFeePreview', () => {
  it('computes fixed fee and net amount accurately', () => {
    const res = computeProviderFeePreview(50000, makeConfig({ feeType: 'Fixed', feeValue: 500 }));
    expect(res.feeAmount).toBe(500);
    expect(res.netAmount).toBe(49500);
    expect(res.feeExceedsAmount).toBe(false);
  });

  it('computes percentage fee and rounds to 4 decimals', () => {
    const res = computeProviderFeePreview(
      10000,
      makeConfig({ feeType: 'Percentage', feeValue: 1.5 }),
    );
    expect(res.feeAmount).toBe(150);
    expect(res.netAmount).toBe(9850);
  });

  it('flags amounts outside min/max bounds', () => {
    const cfg = makeConfig({ minOperationAmount: 5000, maxOperationAmount: 100000 });
    expect(computeProviderFeePreview(4999, cfg).belowMin).toBe(true);
    expect(computeProviderFeePreview(100001, cfg).aboveMax).toBe(true);
    const ok = computeProviderFeePreview(5000, cfg);
    expect(ok.belowMin).toBe(false);
    expect(ok.aboveMax).toBe(false);
  });

  it('flags fee exceeding or equal to requested amount', () => {
    const res = computeProviderFeePreview(500, makeConfig({ feeType: 'Fixed', feeValue: 500 }));
    expect(res.netAmount).toBe(0);
    expect(res.feeExceedsAmount).toBe(true);
  });
});
