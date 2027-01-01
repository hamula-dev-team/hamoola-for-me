export type SafetyReviewStatus = 'Open' | 'Approved' | 'Rejected' | 'NeedsInfo';
export type SafetyReviewPriority = 'Normal' | 'High' | 'Critical';
export type SafetyReviewTargetType = 'CARGO_ITEM_SUGGESTION' | 'CARGO_ITEM_TYPE' | 'LOAD';

export interface SafetyReviewItemDto {
  reviewId: string;
  targetType: SafetyReviewTargetType;
  targetId: string;
  cargoCategoryId?: string | null;
  titleAr: string;
  status: SafetyReviewStatus;
  priority: SafetyReviewPriority;
  slaDueAtUtc?: string | null;
  isOverdue: boolean;
  unNumber?: string | null;
  hazardClass?: string | null;
  packingGroup?: string | null;
  sdsDocumentRef?: string | null;
  decisionNote?: string | null;
  internalNote?: string | null;
  assignedStaffId?: string | null;
  resolvedByStaffId?: string | null;
  resolvedAtUtc?: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  rowVersion?: string;
}

export interface SafetyReviewEventDto {
  eventId: string;
  eventType: string;
  actorStaffId?: string | null;
  note?: string | null;
  createdAtUtc: string;
}

export interface SafetyReviewDetailDto {
  item: SafetyReviewItemDto;
  events: SafetyReviewEventDto[];
}

export interface ResolveSafetyReviewPayload {
  decision: 'Approve' | 'Reject' | 'NeedsInfo';
  decisionNote?: string | null;
  unNumber?: string | null;
  hazardClass?: string | null;
  packingGroup?: string | null;
  sdsDocumentRef?: string | null;
  rowVersion?: string;
  internalNote?: string | null;
}
