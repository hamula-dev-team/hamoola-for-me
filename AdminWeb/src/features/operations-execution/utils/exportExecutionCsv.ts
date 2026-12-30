import type {
  PostClosureClaimDto,
  TripAssignmentSummaryDto,
  TripRatingDto,
} from '../types/execution.types.ts';

type CsvPrimitive = string | number | boolean | null | undefined;
const FORMULA_TRIGGER_RE = /^[=+\-@\t\r]/;

export function sanitizeCsvCell(value: CsvPrimitive): string {
  if (value === null || value === undefined) return '""';
  const raw = typeof value === 'number'
    ? (Number.isFinite(value) ? String(value) : '')
    : String(value);
  const safe = FORMULA_TRIGGER_RE.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function formatCsvUtcDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())} ${pad(dt.getUTCHours())}:${pad(dt.getUTCMinutes())} UTC`;
}

function downloadAdminCsv(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<CsvPrimitive>>,
  filename: string,
): void {
  const csvContent =
    '\uFEFF' +
    [
      headers.map(sanitizeCsvCell).join(','),
      ...rows.map((r) => r.map(sanitizeCsvCell).join(',')),
    ].join('\r\n');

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

export function exportExecutionTripsCsv(trips: TripAssignmentSummaryDto[]): void {
  downloadAdminCsv(
    [
      'PublicLoadNumber',
      'ExecutionStatus',
      'OwnerDisplayName',
      'ProviderDisplayName',
      'DriverName',
      'DriverPhone',
      'VehiclePlate',
      'ProofStatus',
      'HasActiveException',
      'AgreedFreightAmount',
      'EstimatedNetPayoutAmount',
      'Currency',
      'PickupWindowUtc',
      'CompletedAtUtc',
    ],
    trips.map((t) => [
      t.publicLoadNumber,
      t.executionStatus,
      t.ownerDisplayName,
      t.providerDisplayName,
      t.assignedDriverName ?? '',
      t.assignedDriverPhone ?? '',
      t.assignedVehiclePlate ?? '',
      t.proofStatus,
      t.hasActiveException ? 'Yes' : 'No',
      t.agreedFreightAmount,
      t.estimatedNetPayoutAmount,
      t.currencyCode,
      formatCsvUtcDate(t.pickupWindowStartUtc),
      formatCsvUtcDate(t.completedAtUtc),
    ]),
    `hamoola-admin-execution-trips-${new Date().toISOString().slice(0, 10)}.csv`,
  );
}

export function exportPostClosureClaimsCsv(claims: PostClosureClaimDto[]): void {
  downloadAdminCsv(
    [
      'ClaimCode',
      'PublicLoadNumber',
      'ClaimStatus',
      'ClaimCategory',
      'FiledBy',
      'Against',
      'ClaimedAmount',
      'ApprovedCompensationAmount',
      'Currency',
      'LegalHoldActive',
      'LiableParty',
      'CreatedAtUtc',
    ],
    claims.map((c) => [
      c.claimCode,
      c.publicLoadNumber,
      c.claimStatus,
      c.claimCategory,
      c.filedByDisplayName ?? c.filedByAccountId,
      c.againstDisplayName ?? c.againstAccountId,
      c.claimedAmount ?? '',
      c.approvedCompensationAmount ?? '',
      c.currencyCode,
      c.legalHoldApplied ? 'Yes' : 'No',
      c.liableParty ?? '',
      formatCsvUtcDate(c.createdAtUtc),
    ]),
    `hamoola-admin-post-closure-claims-${new Date().toISOString().slice(0, 10)}.csv`,
  );
}

export function exportTripRatingsCsv(ratings: TripRatingDto[]): void {
  downloadAdminCsv(
    [
      'PublicLoadNumber',
      'RaterDisplayName',
      'ProviderDisplayName',
      'OverallStars',
      'ModerationStatus',
      'AutoHeldReason',
      'Comment',
      'CreatedAtUtc',
    ],
    ratings.map((r) => [
      r.publicLoadNumber,
      r.raterDisplayName ?? r.raterAccountId,
      r.providerDisplayName ?? r.ratedProviderAccountId,
      r.overallStars,
      r.moderationStatus,
      r.autoHeldReason ?? '',
      r.commentText ?? '',
      formatCsvUtcDate(r.createdAtUtc),
    ]),
    `hamoola-admin-trip-ratings-${new Date().toISOString().slice(0, 10)}.csv`,
  );
}
