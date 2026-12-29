import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  mapServerDrivers,
  mapServerPartners,
  mapServerShippers,
} from '../../../shared/admin/adminMappers.ts';
import type {
  AdminDriverListItemDto,
  AdminPartnerListItemDto,
  AdminShipperListItemDto,
} from '../../../shared/api/profilesAdminApi.ts';
import {
  ExpiryRadarBar,
  ProfilesPaginationBar,
} from '../components/ProfileComplianceWidgets.tsx';
import {
  getExpiryMeta,
  worstExpiryHealth,
} from '../domain/complianceExpiry.ts';

describe('complianceExpiry domain helpers', () => {
  const refMs = Date.UTC(2026, 4, 1, 12, 0, 0); // 2026-05-01

  it('classifies VALID, EXPIRING_SOON, and EXPIRED dates accurately', () => {
    expect(getExpiryMeta('2026-06-15', false, refMs).health).toBe('VALID');
    expect(getExpiryMeta('2026-05-31', false, refMs).health).toBe('EXPIRING_SOON');
    expect(getExpiryMeta('2026-05-01', false, refMs).health).toBe('EXPIRING_SOON');
    expect(getExpiryMeta('2026-04-30', false, refMs).health).toBe('EXPIRED');
    expect(getExpiryMeta(null, false, refMs).health).toBe('VALID');
  });

  it('returns worst health across multiple document dates', () => {
    expect(worstExpiryHealth(['2026-06-15', '2026-05-10'], refMs)).toBe('EXPIRING_SOON');
    expect(worstExpiryHealth(['2026-05-10', '2026-04-20'], refMs)).toBe('EXPIRED');
    expect(worstExpiryHealth(['2026-07-01', '2026-08-01'], refMs)).toBe('VALID');
  });
});

describe('profiles server mappers', () => {
  it('maps shippers, drivers, and partners with rowVersion, expiryStatus, and staffName', () => {
    const shipperDto: AdminShipperListItemDto = {
      shipperId: 'shp-1',
      portalAccountId: 'acc-1',
      userId: 'usr-1',
      shipperType: 'BUSINESS',
      operationalStatus: 'ACTIVE',
      statusReason: null,
      firstName: 'أحمد',
      secondName: 'علي',
      thirdName: 'محمد',
      lastName: 'صالح',
      fullName: 'أحمد علي محمد صالح',
      idDocumentType: 'NATIONAL_ID',
      nationalityCode: 'YE',
      idNumber: '100200300',
      idIssuingAuthority: 'عدن',
      idIssueDate: '2020-01-01',
      idExpiryDate: '2030-01-01',
      placeOfBirth: 'عدن',
      dateOfBirth: '1990-01-01',
      customerCode: 'HML-CUS-00001',
      countryCode: '+967',
      phoneNumber: '771111111',
      email: 'shipper@example.com',
      enterpriseName: 'مؤسسة الميناء',
      commercialRegistrationNumber: 'CR-77',
      crExpiryDate: '2026-05-15',
      sourceRequestId: 'req-1',
      identitySourceRequestId: 'req-0',
      approvedByStaffId: 'stf-1',
      approvedByStaffCode: 'EMP-001',
      approvedByStaffName: 'سارة المراجعة',
      approvedAt: '2026-01-10T10:00:00Z',
      expiryStatus: 'EXPIRING_SOON',
      nextDocumentExpiry: '2026-05-15',
      rowVersion: '7635',
      approvedIdentityDocuments: [],
      approvedCompanyDocuments: [],
    };

    const mappedShippers = mapServerShippers([shipperDto]);
    expect(mappedShippers.shippers[0].rowVersion).toBe('7635');
    expect(mappedShippers.shippers[0].expiryStatus).toBe('EXPIRING_SOON');
    expect(mappedShippers.shippers[0].nextDocumentExpiry).toBe('2026-05-15');
    expect(mappedShippers.shippers[0].approvedByStaffName).toBe('سارة المراجعة');
    expect(mappedShippers.shippers[0].email).toBe('shipper@example.com');

    const driverDto: AdminDriverListItemDto = {
      driverId: 'drv-1',
      portalAccountId: 'acc-2',
      userId: 'usr-2',
      personalIdentityId: 'pi-2',
      driverType: 'INDEPENDENT',
      operationalStatus: 'ACTIVE',
      statusReason: null,
      licenseNumber: 'LIC-999',
      licenseCategory: 'HEAVY_TRANSPORT',
      licenseExpiryDate: '2026-04-01',
      firstName: 'سالم',
      secondName: 'عمر',
      thirdName: 'سعيد',
      lastName: 'بامطرف',
      fullName: 'سالم عمر سعيد بامطرف',
      idDocumentType: 'NATIONAL_ID',
      nationalityCode: 'YE',
      idNumber: '400500600',
      idIssuingAuthority: 'عدن',
      idIssueDate: '2020-01-01',
      idExpiryDate: '2030-01-01',
      placeOfBirth: 'عدن',
      dateOfBirth: '1992-01-01',
      customerCode: 'HML-CUS-00002',
      countryCode: '+967',
      phoneNumber: '772222222',
      email: null,
      sourceRequestId: 'req-2',
      identitySourceRequestId: 'req-2',
      approvedByStaffId: 'stf-1',
      approvedByStaffCode: 'EMP-001',
      approvedByStaffName: 'سارة المراجعة',
      approvedAt: '2026-02-10T10:00:00Z',
      expiryStatus: 'EXPIRED',
      nextDocumentExpiry: '2026-04-01',
      rowVersion: '8100',
      approvedIdentityDocuments: [],
      approvedLicenseDocuments: [],
    };

    const mappedDrivers = mapServerDrivers([driverDto]);
    expect(mappedDrivers.drivers[0].rowVersion).toBe('8100');
    expect(mappedDrivers.drivers[0].expiryStatus).toBe('EXPIRED');
    expect(mappedDrivers.drivers[0].customerCode).toBe('HML-CUS-00002');

    const partnerDto: AdminPartnerListItemDto = {
      partnerId: 'prt-1',
      portalAccountId: 'acc-3',
      userId: 'usr-3',
      personalIdentityId: 'pi-3',
      commercialEntityId: 'cmp-3',
      companyCode: 'PRT-001',
      transportLicenseNumber: 'TL-101',
      transportLicenseExpiryDate: '2028-01-01',
      operationalStatus: 'SUSPENDED',
      statusReason: 'Manual audit',
      enterpriseName: 'شركة النقل السريع',
      commercialRegistrationNumber: 'CR-303',
      crExpiryDate: '2028-01-01',
      repFirstName: 'خالد',
      repSecondName: 'ناصر',
      repThirdName: 'حسن',
      repLastName: 'المري',
      repFullName: 'خالد ناصر حسن المري',
      repIdDocumentType: 'NATIONAL_ID',
      repNationalityCode: 'YE',
      repIdNumber: '700800900',
      repIdIssuingAuthority: 'صنعاء',
      repIdIssueDate: '2020-01-01',
      repIdExpiryDate: '2030-01-01',
      repPlaceOfBirth: 'صنعاء',
      repDateOfBirth: '1985-01-01',
      customerCode: 'HML-CUS-00003',
      countryCode: '+967',
      phoneNumber: '773333333',
      email: 'partner@example.com',
      sourceRequestId: 'req-3',
      identitySourceRequestId: 'req-3',
      approvedByStaffId: 'stf-1',
      approvedByStaffCode: 'EMP-001',
      approvedByStaffName: 'سارة المراجعة',
      approvedAt: '2026-03-10T10:00:00Z',
      expiryStatus: 'VALID',
      nextDocumentExpiry: '2028-01-01',
      rowVersion: '9200',
      approvedCompanyDocuments: [],
      approvedTransportDocuments: [],
      approvedIdentityDocuments: [],
    };

    const mappedPartners = mapServerPartners([partnerDto]);
    expect(mappedPartners.partners[0].rowVersion).toBe('9200');
    expect(mappedPartners.partners[0].expiryStatus).toBe('VALID');
    expect(mappedPartners.partners[0].companyCode).toBe('PRT-001');
  });
});

describe('ExpiryRadarBar and ProfilesPaginationBar', () => {
  it('renders counts and triggers filter & pagination callbacks', () => {
    const onFilter = vi.fn();
    const onPage = vi.fn();

    render(
      <div>
        <ExpiryRadarBar
          itemsHealth={['VALID', 'EXPIRING_SOON', 'EXPIRED', 'VALID']}
          activeFilter="ALL"
          onChangeFilter={onFilter}
          isAr={false}
        />
        <ProfilesPaginationBar
          page={2}
          pageSize={20}
          totalCount={45}
          hasNextPage
          onPageChange={onPage}
          isAr={false}
        />
      </div>,
    );

    const buttons = screen.getAllByRole('button');
    fireEvent.click(buttons[2]); // EXPIRING_SOON
    expect(onFilter).toHaveBeenCalledWith('EXPIRING_SOON');

    fireEvent.click(buttons[4]); // Previous
    expect(onPage).toHaveBeenCalledWith(1);

    fireEvent.click(buttons[5]); // Next
    expect(onPage).toHaveBeenCalledWith(3);
  });
});
