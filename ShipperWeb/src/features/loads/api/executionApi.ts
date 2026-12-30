import {
  fetchShipperBlob,
  type RequestActorContext,
  requestShipperApi,
} from '../../../shared/api/httpClient.ts';
import type {
  PostClosureClaimDto,
  TripExecutionDetailDto,
  TripRatingDto,
} from '../types/execution.types.ts';

export function getShipperExecutionByLoad(
  loadId: string,
  actor: RequestActorContext,
  signal?: AbortSignal,
): Promise<TripExecutionDetailDto> {
  return requestShipperApi<TripExecutionDetailDto>(
    `/api/v1/execution/loads/${loadId}`,
    { method: 'GET', signal },
    actor,
  );
}

export function regenerateDeliveryOtp(
  loadId: string,
  actor: RequestActorContext,
): Promise<TripExecutionDetailDto> {
  return requestShipperApi<TripExecutionDetailDto>(
    `/api/v1/execution/loads/${loadId}/otp/regenerate`,
    { method: 'POST', body: JSON.stringify({}) },
    actor,
  );
}

export function confirmShipperDelivery(
  loadId: string,
  payload: { confirmationNotes?: string | null; idempotencyKey?: string | null },
  actor: RequestActorContext,
): Promise<TripExecutionDetailDto> {
  return requestShipperApi<TripExecutionDetailDto>(
    `/api/v1/execution/loads/${loadId}/delivery/confirm`,
    { method: 'POST', body: JSON.stringify(payload) },
    actor,
  );
}

export function filePostClosureClaim(
  loadId: string,
  payload: { claimCategory: string; claimSummary: string; claimedAmount?: number | null },
  actor: RequestActorContext,
): Promise<PostClosureClaimDto> {
  return requestShipperApi<PostClosureClaimDto>(
    `/api/v1/execution/loads/${loadId}/post-closure-claims`,
    { method: 'POST', body: JSON.stringify(payload) },
    actor,
  );
}

export function submitTripRating(
  loadId: string,
  payload: { overallStars: number; operationalTags?: string[]; commentText?: string | null },
  actor: RequestActorContext,
): Promise<TripRatingDto> {
  return requestShipperApi<TripRatingDto>(
    `/api/v1/execution/loads/${loadId}/rating`,
    { method: 'POST', body: JSON.stringify(payload) },
    actor,
  );
}

export function downloadShipperEpodBlob(
  loadId: string,
  fileId: string,
  actor: RequestActorContext,
): Promise<Blob> {
  return fetchShipperBlob(
    `/api/v1/execution/loads/${loadId}/epod/files/${fileId}/download`,
    actor,
  );
}
