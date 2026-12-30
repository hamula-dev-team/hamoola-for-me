import {
  type AdminApiResult,
  fetchAdminBlobApi,
  requestAdminApi,
} from './httpClient.ts';

export type ExpiryStatusDto = 'VALID' | 'EXPIRING_SOON' | 'EXPIRED';
export type OperationalStatusDto = 'ACTIVE' | 'SUSPENDED' | 'REVOKED';

export interface ApprovedDocumentDto {
  id: string;
  documentType: string;
  mimeType: string;
  fileSizeBytes: number;
  approvedAt: string;
  expiryDate: string | null;
  expiryStatus: ExpiryStatusDto;
}

export interface AdminProfilesPaginationDto {
  page: number;
  pageSize: number;
  totalCount: number;
  hasNextPage: boolean;
}

export interface PagedProfilesResponseDto<T> {
  items: T[];
  pagination: AdminProfilesPaginationDto;
}

export interface AdminProfilesQueryParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: OperationalStatusDto | 'ALL';
  expiryStatus?: ExpiryStatusDto | 'ALL';
}

export interface AdminShippersQueryParams extends AdminProfilesQueryParams {
  shipperType?: 'INDIVIDUAL' | 'BUSINESS' | 'ALL';
}

export interface AdminDriversQueryParams extends AdminProfilesQueryParams {
  driverType?: 'INDEPENDENT' | 'FLEET' | 'ALL';
}

export type AdminUnifiedProfileCategoryDto = 'SHIPPER' | 'DRIVER' | 'PARTNER';
export type AdminDirectoryCategoryFilterDto = 'ALL' | 'SHIPPERS' | 'DRIVERS' | 'PARTNERS';

export interface AdminExpiryBucketDto {
  valid: number;
  expiringSoon: number;
  expired: number;
}

export interface AdminProfilesSummaryDto {
  totalUsers: number;
  allProfilesCount: number;
  shippersCount: number;
  driversCount: number;
  partnersCount: number;
  expiryCounts: {
    all: AdminExpiryBucketDto;
    shippers: AdminExpiryBucketDto;
    drivers: AdminExpiryBucketDto;
    partners: AdminExpiryBucketDto;
  };
}

export interface AdminUnifiedProfileItemDto {
  profileId: string;
  category: AdminUnifiedProfileCategoryDto;
  subType: string;
  userId: string;
  portalAccountId: string;
  fullName: string;
  companyName: string | null;
  customerCode?: string | null;
  countryCode?: string | null;
  phone: string | null;
  operationalStatus: OperationalStatusDto;
  identityStatus: string | null;
  expiryStatus: ExpiryStatusDto;
  earliestExpiryDate: string | null;
  createdAtUtc: string;
  detailRoute: string;
}

export interface AdminDirectoryQueryParams {
  page?: number;
  pageSize?: number;
  search?: string;
  category?: AdminDirectoryCategoryFilterDto;
  status?: OperationalStatusDto | 'ALL';
  expiryStatus?: ExpiryStatusDto | 'ALL';
}

export interface AdminShipperListItemDto {
  shipperId: string;
  portalAccountId: string;
  userId: string;
  shipperType: string;
  operationalStatus: OperationalStatusDto;
  statusReason: string | null;
  firstName: string;
  secondName: string;
  thirdName: string;
  lastName: string;
  fullName: string;
  idDocumentType: string;
  nationalityCode: string;
  idNumber: string;
  idIssuingAuthority: string;
  idIssueDate: string;
  idExpiryDate: string;
  placeOfBirth: string;
  dateOfBirth: string;
  customerCode: string | null;
  countryCode: string | null;
  phoneNumber: string | null;
  email: string | null;
  enterpriseName: string | null;
  commercialRegistrationNumber: string | null;
  crExpiryDate: string | null;
  sourceRequestId: string;
  identitySourceRequestId: string;
  approvedByStaffId: string;
  approvedByStaffCode: string | null;
  approvedByStaffName: string | null;
  approvedAt: string;
  expiryStatus: ExpiryStatusDto;
  nextDocumentExpiry: string | null;
  rowVersion: string;
  openUpdateRequestId?: string | null;
  openUpgradeRequestId?: string | null;
  approvedIdentityDocuments: ApprovedDocumentDto[];
  approvedCompanyDocuments: ApprovedDocumentDto[];
}

export interface AdminDriverListItemDto {
  driverId: string;
  portalAccountId: string;
  userId: string;
  personalIdentityId: string;
  driverType: 'INDEPENDENT' | 'FLEET';
  operationalStatus: OperationalStatusDto;
  statusReason: string | null;
  licenseNumber: string;
  licenseCategory: 'HEAVY_TRANSPORT' | 'PUBLIC_WORKS' | 'MEDIUM_TRANSPORT';
  licenseExpiryDate: string;
  firstName: string;
  secondName: string;
  thirdName: string;
  lastName: string;
  fullName: string;
  idDocumentType: string;
  nationalityCode: string;
  idNumber: string;
  idIssuingAuthority: string;
  idIssueDate: string;
  idExpiryDate: string;
  placeOfBirth: string;
  dateOfBirth: string;
  customerCode: string | null;
  countryCode: string | null;
  phoneNumber: string | null;
  email: string | null;
  sourceRequestId: string;
  identitySourceRequestId: string;
  approvedByStaffId: string;
  approvedByStaffCode: string | null;
  approvedByStaffName: string | null;
  approvedAt: string;
  expiryStatus: ExpiryStatusDto;
  nextDocumentExpiry: string | null;
  rowVersion: string;
  openUpdateRequestId?: string | null;
  approvedIdentityDocuments: ApprovedDocumentDto[];
  approvedLicenseDocuments: ApprovedDocumentDto[];
}

export interface AdminPartnerListItemDto {
  partnerId: string;
  portalAccountId: string;
  userId: string;
  personalIdentityId: string;
  commercialEntityId: string;
  companyCode: string;
  transportLicenseNumber: string;
  transportLicenseExpiryDate: string;
  operationalStatus: OperationalStatusDto;
  statusReason: string | null;
  enterpriseName: string;
  commercialRegistrationNumber: string;
  crExpiryDate: string;
  repFirstName: string;
  repSecondName: string;
  repThirdName: string;
  repLastName: string;
  repFullName: string;
  repIdDocumentType: string;
  repNationalityCode: string;
  repIdNumber: string;
  repIdIssuingAuthority: string;
  repIdIssueDate: string;
  repIdExpiryDate: string;
  repPlaceOfBirth: string;
  repDateOfBirth: string;
  customerCode: string | null;
  countryCode: string | null;
  phoneNumber: string | null;
  email: string | null;
  sourceRequestId: string;
  identitySourceRequestId: string;
  approvedByStaffId: string;
  approvedByStaffCode: string | null;
  approvedByStaffName: string | null;
  approvedAt: string;
  expiryStatus: ExpiryStatusDto;
  nextDocumentExpiry: string | null;
  rowVersion: string;
  openUpdateRequestId?: string | null;
  approvedCompanyDocuments: ApprovedDocumentDto[];
  approvedTransportDocuments: ApprovedDocumentDto[];
  approvedIdentityDocuments: ApprovedDocumentDto[];
}

export interface UpdateOperationalStatusPayload {
  operationalStatus: OperationalStatusDto;
  reason: string | null;
  rowVersion: string;
}

export interface UpdateOperationalStatusResponseDto {
  profileId: string;
  entityType: string;
  operationalStatus: OperationalStatusDto;
  statusReason: string | null;
  rowVersion: string;
  updatedAt: string;
}

function buildProfilesQueryString(
  params?: AdminShippersQueryParams & AdminDriversQueryParams,
): string {
  if (!params) return '';
  const searchParams = new URLSearchParams();
  if (params.page && params.page > 0) searchParams.set('page', String(params.page));
  if (params.pageSize && params.pageSize > 0) searchParams.set('pageSize', String(params.pageSize));
  if (params.search && params.search.trim()) searchParams.set('search', params.search.trim());
  if (params.status && params.status !== 'ALL') searchParams.set('status', params.status);
  if (params.expiryStatus && params.expiryStatus !== 'ALL') {
    searchParams.set('expiryStatus', params.expiryStatus);
  }
  if (params.shipperType && params.shipperType !== 'ALL') {
    searchParams.set('shipperType', params.shipperType);
  }
  if (params.driverType && params.driverType !== 'ALL') {
    searchParams.set('driverType', params.driverType);
  }
  const qs = searchParams.toString();
  return qs ? `?${qs}` : '';
}

export function fetchAdminProfilesSummaryApi(
  token: string,
  language: string,
  signal?: AbortSignal,
): Promise<AdminApiResult<AdminProfilesSummaryDto>> {
  return requestAdminApi<AdminProfilesSummaryDto>(
    '/api/v1/profiles/admin/summary',
    { method: 'GET', language, token, signal },
  );
}

export function fetchAdminProfilesDirectoryPagedApi(
  token: string,
  language: string,
  params?: AdminDirectoryQueryParams,
  signal?: AbortSignal,
): Promise<AdminApiResult<PagedProfilesResponseDto<AdminUnifiedProfileItemDto>>> {
  const searchParams = new URLSearchParams();
  if (params?.page && params.page > 0) searchParams.set('page', String(params.page));
  if (params?.pageSize && params.pageSize > 0) searchParams.set('pageSize', String(params.pageSize));
  if (params?.search && params.search.trim()) searchParams.set('search', params.search.trim());
  if (params?.category && params.category !== 'ALL') {
    searchParams.set('category', params.category);
  }
  if (params?.status && params.status !== 'ALL') {
    searchParams.set('status', params.status);
  }
  if (params?.expiryStatus && params.expiryStatus !== 'ALL') {
    searchParams.set('expiryStatus', params.expiryStatus);
  }
  const qs = searchParams.toString();
  return requestAdminApi<PagedProfilesResponseDto<AdminUnifiedProfileItemDto>>(
    `/api/v1/profiles/admin/directory${qs ? `?${qs}` : ''}`,
    { method: 'GET', language, token, signal },
  );
}

export function fetchAdminShippersPagedApi(
  token: string,
  language: string,
  params?: AdminShippersQueryParams,
): Promise<AdminApiResult<PagedProfilesResponseDto<AdminShipperListItemDto>>> {
  return requestAdminApi<PagedProfilesResponseDto<AdminShipperListItemDto>>(
    `/api/v1/profiles/admin/shippers${buildProfilesQueryString(params)}`,
    { method: 'GET', language, token },
  );
}

export function fetchAdminShipperDetailApi(
  shipperId: string,
  token: string,
  language: string,
  signal?: AbortSignal,
): Promise<AdminApiResult<AdminShipperListItemDto>> {
  return requestAdminApi<AdminShipperListItemDto>(
    `/api/v1/profiles/admin/shippers/${encodeURIComponent(shipperId)}`,
    { method: 'GET', language, token, signal },
  );
}

export function fetchAdminDriversPagedApi(
  token: string,
  language: string,
  params?: AdminDriversQueryParams,
): Promise<AdminApiResult<PagedProfilesResponseDto<AdminDriverListItemDto>>> {
  return requestAdminApi<PagedProfilesResponseDto<AdminDriverListItemDto>>(
    `/api/v1/profiles/admin/drivers${buildProfilesQueryString(params)}`,
    { method: 'GET', language, token },
  );
}

export function fetchAdminDriverDetailApi(
  driverId: string,
  token: string,
  language: string,
  signal?: AbortSignal,
): Promise<AdminApiResult<AdminDriverListItemDto>> {
  return requestAdminApi<AdminDriverListItemDto>(
    `/api/v1/profiles/admin/drivers/${encodeURIComponent(driverId)}`,
    { method: 'GET', language, token, signal },
  );
}

export function fetchAdminPartnersPagedApi(
  token: string,
  language: string,
  params?: AdminProfilesQueryParams,
): Promise<AdminApiResult<PagedProfilesResponseDto<AdminPartnerListItemDto>>> {
  return requestAdminApi<PagedProfilesResponseDto<AdminPartnerListItemDto>>(
    `/api/v1/profiles/admin/partners${buildProfilesQueryString(params)}`,
    { method: 'GET', language, token },
  );
}

export function fetchAdminPartnerDetailApi(
  partnerId: string,
  token: string,
  language: string,
  signal?: AbortSignal,
): Promise<AdminApiResult<AdminPartnerListItemDto>> {
  return requestAdminApi<AdminPartnerListItemDto>(
    `/api/v1/profiles/admin/partners/${encodeURIComponent(partnerId)}`,
    { method: 'GET', language, token, signal },
  );
}

export function updateAdminProfileOperationalStatusApi(
  entityType: 'shippers' | 'drivers' | 'partners',
  profileId: string,
  payload: UpdateOperationalStatusPayload,
  token: string,
  language: string,
): Promise<AdminApiResult<UpdateOperationalStatusResponseDto>> {
  return requestAdminApi<UpdateOperationalStatusResponseDto>(
    `/api/v1/profiles/admin/${entityType}/${encodeURIComponent(profileId)}/operational-status`,
    { method: 'PATCH', language, token, body: payload },
  );
}

export async function fetchAdminApprovedDocumentUrlApi(
  token: string,
  documentId: string,
  language: string,
  signal?: AbortSignal,
): Promise<string | null> {
  const blob = await fetchAdminBlobApi(
    `/api/v1/profiles/admin/documents/${encodeURIComponent(documentId)}/content`,
    { language, token, signal },
  );
  if (!blob) return null;
  return URL.createObjectURL(blob);
}
