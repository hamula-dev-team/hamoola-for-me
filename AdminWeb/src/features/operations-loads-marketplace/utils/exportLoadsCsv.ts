import type { LoadOperationRecordDto } from '../types/loadsMarketplace.types.ts';

function sanitizeCsvCell(value: string | number | boolean | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Downloads a UTF-8 BOM CSV safe for Arabic Excel without introducing external dependencies. */
export function exportLoadsToCsv(
  loads: LoadOperationRecordDto[],
  filename = 'hamoola-loads-export.csv',
): void {
  const headers = [
    'PublicLoadNumber',
    'LoadStatus',
    'LoadSource',
    'OwnerDisplayName',
    'Origin',
    'Destination',
    'CargoCategory',
    'WeightKg',
    'PricingMode',
    'PriceAmount',
    'Currency',
    'ActiveOperationalHold',
    'ActiveFinancialHold',
    'ActiveComplianceHold',
    'RestrictedOrHazmat',
    'RequiresSpecialPermit',
    'UpdatedAtUtc',
  ];

  const rows = loads.map((item) => [
    item.publicLoadNumber,
    item.loadStatus,
    item.loadSource,
    item.ownerDisplayName,
    item.originLabel,
    item.destinationLabel,
    item.cargoCategoryName,
    item.estimatedTotalWeightKg,
    item.isNegotiable ? 'OpenBidding' : 'FixedPriceInstantBook',
    item.freightPriceAmount ?? '',
    item.currencyCode ?? '',
    item.hasActiveOperationalHold ? 'Yes' : 'No',
    item.hasActiveFinancialHold ? 'Yes' : 'No',
    item.hasActiveComplianceHold ? 'Yes' : 'No',
    item.isRestrictedOrHazardous ? 'Yes' : 'No',
    item.requiresSpecialPermit ? 'Yes' : 'No',
    item.updatedAtUtc,
  ]);

  const csvContent =
    '\uFEFF' +
    [headers.map(sanitizeCsvCell).join(','), ...rows.map((r) => r.map(sanitizeCsvCell).join(','))].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
