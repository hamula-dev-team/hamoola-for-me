import {
  fetchPartnerBlob,
  type PartnerActorHeadersContext,
  requestPartnerApi,
  requestPartnerPaginatedApi,
} from '../../../shared/api/httpClient.ts';
import type {
  AssignDriverVehiclePayload,
  CarrierRatingsSummaryDto,
  CarrierReliabilityDto,
  DeliveryEvidenceFileDto,
  SubmitDeliveryProofPayload,
  TripAssignmentSummaryDto,
  TripExecutionDetailDto,
} from '../types/execution.types.ts';

export async function listMyExecutionAssignments(
  params: { status?: string; search?: string; page?: number; pageSize?: number },
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<{ items: TripAssignmentSummaryDto[] }> {
  const qs = new URLSearchParams();
  if (params.status && params.status !== 'All') qs.set('status', params.status);
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const res = await requestPartnerPaginatedApi<TripAssignmentSummaryDto[]>(
    `/api/v1/execution/my-assignments${suffix}`,
    { method: 'GET', signal },
    actor,
  );
  return { items: res.data ?? [] };
}

export function getExecutionTripDetail(
  loadId: string,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<TripExecutionDetailDto> {
  return requestPartnerApi<TripExecutionDetailDto>(
    `/api/v1/execution/loads/${loadId}`,
    { method: 'GET', signal },
    actor,
  );
}

export function getCarrierReliability(
  providerAccountId: string,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<CarrierReliabilityDto> {
  return requestPartnerApi<CarrierReliabilityDto>(
    `/api/v1/execution/carriers/${providerAccountId}/reliability`,
    { method: 'GET', signal },
    actor,
  );
}

export function getCarrierRatingsSummary(
  providerAccountId: string,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<CarrierRatingsSummaryDto> {
  return requestPartnerApi<CarrierRatingsSummaryDto>(
    `/api/v1/execution/carriers/${providerAccountId}/ratings`,
    { method: 'GET', signal },
    actor,
  );
}

export function assignDriverAndVehicle(
  loadId: string,
  payload: AssignDriverVehiclePayload,
  actor: PartnerActorHeadersContext,
): Promise<TripExecutionDetailDto> {
  return requestPartnerApi<TripExecutionDetailDto>(
    `/api/v1/execution/loads/${loadId}/assign`,
    { method: 'POST', body: JSON.stringify(payload) },
    actor,
  );
}

export function advanceTripMilestone(
  loadId: string,
  payload: { targetStatus: string; notes?: string | null; expectedVersion?: number | null },
  actor: PartnerActorHeadersContext,
): Promise<TripExecutionDetailDto> {
  return requestPartnerApi<TripExecutionDetailDto>(
    `/api/v1/execution/loads/${loadId}/milestones`,
    { method: 'POST', body: JSON.stringify(payload) },
    actor,
  );
}

export function reportTripException(
  loadId: string,
  payload: { exceptionCode: string; summary: string },
  actor: PartnerActorHeadersContext,
): Promise<TripExecutionDetailDto> {
  return requestPartnerApi<TripExecutionDetailDto>(
    `/api/v1/execution/loads/${loadId}/exceptions`,
    { method: 'POST', body: JSON.stringify(payload) },
    actor,
  );
}

export function uploadEpodFile(
  loadId: string,
  file: File,
  actor: PartnerActorHeadersContext,
): Promise<DeliveryEvidenceFileDto> {
  const form = new FormData();
  form.append('file', file);
  return requestPartnerApi<DeliveryEvidenceFileDto>(
    `/api/v1/execution/loads/${loadId}/epod/files`,
    { method: 'POST', body: form },
    actor,
  );
}

export function submitDeliveryProof(
  loadId: string,
  payload: SubmitDeliveryProofPayload,
  actor: PartnerActorHeadersContext,
): Promise<TripExecutionDetailDto> {
  return requestPartnerApi<TripExecutionDetailDto>(
    `/api/v1/execution/loads/${loadId}/epod/submit`,
    { method: 'POST', body: JSON.stringify(payload) },
    actor,
  );
}

export function downloadEpodFileBlob(
  loadId: string,
  fileId: string,
  actor: PartnerActorHeadersContext,
  signal?: AbortSignal,
): Promise<Blob> {
  return fetchPartnerBlob(
    `/api/v1/execution/loads/${loadId}/epod/files/${fileId}/download`,
    actor,
    signal,
  );
}
