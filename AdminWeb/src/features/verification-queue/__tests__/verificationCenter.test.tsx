import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminStoreContext, type AdminStoreValue } from '../../../shared/admin/adminStore.ts';
import type {
  VerificationAttachment,
  VerificationRejectionReason,
  VerificationRequestItem,
} from '../../../shared/admin/types.ts';
import * as verificationApi from '../../../shared/api/verificationAdminApi.ts';
import { ToastContext } from '../../../shared/toast/toastContext.ts';
import { QueueActionModal } from '../components/QueueActionModal.tsx';
import { VerificationReviewDrawer } from '../components/VerificationReviewDrawer.tsx';
import { formatLocalDate, formatLocalDateTime } from '../../../shared/utils/dateFormat.ts';
import {
  areRequiredDocumentsReadyForApproval,
  buildSectionDecisionsPayload,
  countDecidedSections,
  filterRejectionReasonsForSection,
  getReviewableSections,
  isDossierReadyToSubmit,
} from '../domain/dossierReviewState.ts';
import { VerificationQueuePage } from '../pages/VerificationQueuePage.tsx';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) => {
      const clean = key.replace(/^admin:/, '');
      if (clean === 'queue.actions.submitFinalDecision') {
        return `Submit Final Decision (${opts?.decided}/${opts?.total})`;
      }
      if (clean === 'queue.dossier.decidedCountBadge') {
        return `${opts?.decided}/${opts?.total}`;
      }
      if (clean === 'queue.pagination.showing') {
        return `Showing ${opts?.from}-${opts?.to} of ${opts?.total}`;
      }
      return clean;
    },
    i18n: { language: 'en' },
  }),
}));

function makeDossierItem(
  overrides: Partial<VerificationRequestItem> = {},
): VerificationRequestItem {
  return {
    id: 'req-1',
    userId: 'user-1',
    portalAccountId: 'pa-1',
    applicantName: 'Ahmed Ali',
    applicantPhone: '+967 777123456',
    requestType: 'DOSSIER',
    subRoleLabel: 'INDEPENDENT',
    attemptNumber: 1,
    status: 'SUBMITTED',
    submittedAt: '2026-12-27 10:00',
    reviewedAt: null,
    reviewedByStaffCode: null,
    rejectionReason: null,
    isAssignedToCaller: true,
    isAssignedToOther: false,
    assignedStaffId: 'staff-1',
    assignedStaffNameAr: 'موظف التوثيق',
    assignedStaffNameEn: 'Verification Officer',
    assignedStaffEmployeeCode: 'EMP-01',
    assignedAt: '2026-12-27T10:01:00Z',
    assignmentExpiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    assignmentVersion: 3,
    submittedDraft: {
      first_name: 'Ahmed',
      second_name: 'Ali',
      third_name: 'Saleh',
      last_name: 'Nasser',
      id_number: '1234567890',
      license_number: 'LIC-9988',
    },
    verifiedProfile: null,
    documents: [],
    sections: [
      {
        sectionType: 'PERSONAL_ID',
        status: 'SUBMITTED',
        rejectionReason: null,
        submittedAt: '2026-12-27 10:00',
        reviewedAt: null,
        canEdit: false,
      },
      {
        sectionType: 'DRIVER_LICENSE',
        status: 'SUBMITTED',
        rejectionReason: null,
        submittedAt: '2026-12-27 10:00',
        reviewedAt: null,
        canEdit: false,
      },
    ],
    ...overrides,
  };
}

function makeStoreValue(
  overrides: Partial<AdminStoreValue> = {},
): AdminStoreValue {
  return {
    staffList: [],
    currentStaff: {
      id: 'staff-1',
      employeeCode: 'EMP-01',
      fullNameAr: 'موظف',
      fullNameEn: 'Officer',
      email: 'officer@hamoola.test',
      departmentCode: 'VERIFICATION',
      employmentStatus: 'ACTIVE',
      statusReason: null,
      hiredAt: '2026-01-01',
      isSystemProtected: false,
      roles: ['VERIFICATION_OFFICER'],
      directPermissions: [],
      lastLoginAt: null,
      passwordUpdatedAt: null,
      passwordUpdatedByStaffCode: null,
    },
    isAuthenticated: true,
    isAuthChecking: false,
    reauthRequired: false,
    accessToken: 'test-token',
    effectivePermissions: [
      { code: 'verification.view', source: 'ROLE' },
      { code: 'verification.manage', source: 'ROLE' },
    ],
    hasPermission: (code) =>
      code === 'verification.view' || code === 'verification.manage',
    requests: [],
    verificationRevision: 1,
    queueSummary: {
      availableCount: 3,
      myActiveCount: 1,
      teamActiveCount: 2,
      rejectedCount: 1,
      reviewTimeoutMinutes: 20,
      maxActiveAssignmentsPerStaff: 1,
      cooldownMinutes: 5,
      pendingNotices: [],
      visualPolicy: null,
    },
    pendingNotices: [],
    entities: [],
    identities: [],
    companies: [],
    shippers: [],
    drivers: [],
    partners: [],
    affiliations: [],
    auditLogs: [],
    auditLogsPagination: { page: 1, pageSize: 20, totalCount: 0, hasNextPage: false },
    auditLogsAvailableActionCodes: [],
    auditLogsAvailableActions: [],
    auditLogsKpis: null,
    loginWithCredentials: vi.fn(),
    reauthenticateSession: vi.fn(),
    signOut: vi.fn(),
    releaseVerificationRequestInBackground: vi.fn(),
    decideDossier: vi.fn().mockResolvedValue({ ok: true }),
    pickRequest: vi.fn().mockResolvedValue({ ok: true }),
    returnRequestToQueue: vi.fn().mockResolvedValue({ ok: true }),
    acknowledgeQueueNotice: vi.fn().mockResolvedValue({ ok: true }),
    takeoverRequest: vi.fn().mockResolvedValue({ ok: true }),
    closeRequest: vi.fn().mockResolvedValue({ ok: true }),
    refreshVerificationData: vi.fn().mockResolvedValue(undefined),
    refreshAuditLogs: vi.fn().mockResolvedValue(undefined),
    previewStatusCascade: vi.fn(),
    updateProfileStatus: vi.fn(),
    ...overrides,
  };
}

describe('dossierReviewState', () => {
  it('requires every current document requirement and a successful preview', () => {
    const docs: VerificationAttachment[] = [
      { id: 'front', documentType: 'ID_FRONT', fileName: 'front.png', mimeType: 'image/png', sizeLabel: '1 KB' },
      { id: 'back', documentType: 'ID_BACK', fileName: 'back.png', mimeType: 'image/png', sizeLabel: '1 KB' },
      { id: 'selfie', documentType: 'SELFIE_WITH_ID', fileName: 'selfie.png', mimeType: 'image/png', sizeLabel: '1 KB' },
    ];

    expect(areRequiredDocumentsReadyForApproval('PERSONAL_ID', docs, new Set(['front', 'back']))).toBe(false);
    expect(areRequiredDocumentsReadyForApproval('PERSONAL_ID', docs, new Set(['front', 'back', 'selfie']))).toBe(true);
    expect(
      areRequiredDocumentsReadyForApproval(
        'PERSONAL_ID',
        [...docs, { ...docs[0], id: 'archive', isApprovedArchive: true }],
        new Set(['front', 'back', 'selfie', 'archive']),
      ),
    ).toBe(true);
  });

  it('accepts a full CR PDF or both CR sides, but still requires the tax card', () => {
    const docs: VerificationAttachment[] = [
      { id: 'cr', documentType: 'CR_PDF', fileName: 'cr.pdf', mimeType: 'application/pdf', sizeLabel: '1 KB' },
      { id: 'tax', documentType: 'TAX_CARD', fileName: 'tax.png', mimeType: 'image/png', sizeLabel: '1 KB' },
    ];
    expect(areRequiredDocumentsReadyForApproval('COMPANY_DOCS', docs, new Set(['cr', 'tax']))).toBe(true);
    expect(areRequiredDocumentsReadyForApproval('COMPANY_DOCS', docs.slice(0, 1), new Set(['cr']))).toBe(false);
    expect(
      areRequiredDocumentsReadyForApproval(
        'COMPANY_DOCS',
        [
          { id: 'front', documentType: 'CR_FRONT', fileName: 'front.png', mimeType: 'image/png', sizeLabel: '1 KB' },
          { id: 'back', documentType: 'CR_BACK', fileName: 'back.png', mimeType: 'image/png', sizeLabel: '1 KB' },
          docs[1],
        ],
        new Set(['front', 'back', 'tax']),
      ),
    ).toBe(true);
  });

  it('counts only SUBMITTED sections for resubmissions and document updates (Screens 6 & 7)', () => {
    const item = makeDossierItem({
      attemptNumber: 2,
      sections: [
        {
          sectionType: 'PERSONAL_ID',
          status: 'APPROVED',
          rejectionReason: null,
          submittedAt: '2026-12-20 10:00',
          reviewedAt: '2026-12-20 11:00',
          canEdit: false,
        },
        {
          sectionType: 'DRIVER_LICENSE',
          status: 'SUBMITTED',
          rejectionReason: null,
          submittedAt: '2026-12-27 10:00',
          reviewedAt: null,
          canEdit: true,
        },
      ],
    });

    const reviewable = getReviewableSections(item);
    expect(reviewable).toHaveLength(1);
    expect(reviewable[0].sectionType).toBe('DRIVER_LICENSE');
    expect(isDossierReadyToSubmit(reviewable, {})).toBe(false);

    const decisions = {
      DRIVER_LICENSE: {
        sectionType: 'DRIVER_LICENSE' as const,
        decision: 'APPROVE' as const,
      },
    };
    expect(countDecidedSections(reviewable, decisions)).toBe(1);
    expect(isDossierReadyToSubmit(reviewable, decisions)).toBe(true);
    expect(buildSectionDecisionsPayload(reviewable, decisions)).toEqual([
      {
        sectionType: 'DRIVER_LICENSE',
        decision: 'APPROVE',
        rejectionCode: null,
        rejectType: null,
        rejectionReason: null,
      },
    ]);
  });

  it('filters active rejection reasons by applicableSections and sorts by sortOrder', () => {
    const reasons: VerificationRejectionReason[] = [
      {
        code: 'INACTIVE_CODE',
        titleAr: 'معطل',
        titleEn: 'Inactive',
        descriptionAr: null,
        descriptionEn: null,
        defaultRejectType: 'RETRY',
        applicableSections: [],
        isActive: false,
        sortOrder: 1,
      },
      {
        code: 'FORGERY_SUSPECTED',
        titleAr: 'اشتباه تزوير',
        titleEn: 'Forgery Suspected',
        descriptionAr: null,
        descriptionEn: null,
        defaultRejectType: 'FINAL',
        applicableSections: [],
        isActive: true,
        sortOrder: 20,
      },
      {
        code: 'IMAGE_BLURRY',
        titleAr: 'صورة غير واضحة',
        titleEn: 'Blurry Image',
        descriptionAr: null,
        descriptionEn: null,
        defaultRejectType: 'RETRY',
        applicableSections: ['PERSONAL_ID'],
        isActive: true,
        sortOrder: 10,
      },
      {
        code: 'LICENSE_ONLY',
        titleAr: 'رخصة فقط',
        titleEn: 'License Only',
        descriptionAr: null,
        descriptionEn: null,
        defaultRejectType: 'RETRY',
        applicableSections: ['DRIVER_LICENSE'],
        isActive: true,
        sortOrder: 5,
      },
    ];

    const filtered = filterRejectionReasonsForSection(reasons, 'PERSONAL_ID');
    expect(filtered.map((r) => r.code)).toEqual([
      'IMAGE_BLURRY',
      'FORGERY_SUSPECTED',
    ]);
  });
});

describe('VerificationReviewDrawer', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('tracks section decisions in React State, selects catalog reason, and submits decideDossier atomically', async () => {
    vi.spyOn(verificationApi, 'fetchAdminVerificationAttachmentStreamUrlApi')
      .mockResolvedValue('blob:verified-document');
    vi.spyOn(verificationApi, 'fetchAdminRejectionReasonsApi').mockResolvedValue({
      ok: true,
      status: 200,
      data: [
        {
          code: 'FORGERY_SUSPECTED',
          titleAr: 'اشتباه تزوير',
          titleEn: 'Forgery Suspected',
          descriptionAr: null,
          descriptionEn: null,
          defaultRejectType: 'FINAL',
          applicableSections: [],
          isActive: true,
          sortOrder: 10,
        },
      ],
    });

    const decideDossier = vi.fn().mockResolvedValue({ ok: true });
    const onClose = vi.fn();
    const store = makeStoreValue({ decideDossier });

    render(
      <MemoryRouter>
        <ToastContext.Provider value={{ showToast: vi.fn() }}>
          <AdminStoreContext.Provider value={store}>
            <VerificationReviewDrawer
              item={makeDossierItem({
                documents: [
                  { id: 'id-front', documentType: 'ID_FRONT', fileName: 'front.png', mimeType: 'image/png', sizeLabel: '1 KB' },
                  { id: 'id-back', documentType: 'ID_BACK', fileName: 'back.png', mimeType: 'image/png', sizeLabel: '1 KB' },
                  { id: 'selfie', documentType: 'SELFIE_WITH_ID', fileName: 'selfie.png', mimeType: 'image/png', sizeLabel: '1 KB' },
                ],
              })}
              onClose={onClose}
            />
          </AdminStoreContext.Provider>
        </ToastContext.Provider>
      </MemoryRouter>,
    );

    const submitBtn = screen.getByRole('button', {
      name: 'Submit Final Decision (0/2)',
    });
    expect(submitBtn).toBeDisabled();

    // Open section 1 (Personal ID) and approve it in React State
    const openBtns = screen.getAllByRole('button', {
      name: 'queue.actions.openAndReview',
    });
    fireEvent.click(openBtns[0]);
    const markCurrentImagePreviewed = async () => {
      const image = await screen.findByRole('img');
      Object.defineProperty(image, 'naturalWidth', { configurable: true, value: 320 });
      fireEvent.load(image);
    };
    await markCurrentImagePreviewed();
    fireEvent.click(screen.getByRole('button', { name: 'profiles.docTypes.ID_BACK' }));
    await markCurrentImagePreviewed();
    fireEvent.click(screen.getByRole('button', { name: 'profiles.docTypes.SELFIE_WITH_ID' }));
    await markCurrentImagePreviewed();
    fireEvent.click(
      screen.getByRole('button', { name: 'queue.actions.approveSection' }),
    );

    expect(
      screen.getByRole('button', { name: 'Submit Final Decision (1/2)' }),
    ).toBeDisabled();

    // Open section 2 (Driver License) and reject using catalog modal
    fireEvent.click(
      screen.getByRole('button', { name: 'queue.actions.openAndReview' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'queue.actions.rejectSection' }),
    );

    await waitFor(() => {
      expect(screen.getByText('Forgery Suspected')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Forgery Suspected'));
    fireEvent.click(
      screen.getByRole('button', { name: 'queue.actions.confirmSectionReject' }),
    );

    const readySubmitBtn = screen.getByRole('button', {
      name: 'Submit Final Decision (2/2)',
    });
    expect(readySubmitBtn).toBeEnabled();
    fireEvent.click(readySubmitBtn);

    await waitFor(() => {
      expect(decideDossier).toHaveBeenCalledWith(
        'req-1',
        [
          {
            sectionType: 'PERSONAL_ID',
            decision: 'APPROVE',
            rejectionCode: null,
            rejectType: null,
            rejectionReason: null,
          },
          {
            sectionType: 'DRIVER_LICENSE',
            decision: 'REJECT',
            rejectionCode: 'FORGERY_SUSPECTED',
            rejectType: 'FINAL',
            rejectionReason: 'Forgery Suspected',
          },
        ],
        3,
      );
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('calls returnRequestToQueue with voluntaryClose=true on Close without saving partial state', async () => {
    const returnRequestToQueue = vi.fn().mockResolvedValue({ ok: true });
    const onClose = vi.fn();
    const store = makeStoreValue({ returnRequestToQueue });

    render(
      <MemoryRouter>
        <ToastContext.Provider value={{ showToast: vi.fn() }}>
          <AdminStoreContext.Provider value={store}>
            <VerificationReviewDrawer item={makeDossierItem()} onClose={onClose} />
          </AdminStoreContext.Provider>
        </ToastContext.Provider>
      </MemoryRouter>,
    );

    const closeButtons = screen.getAllByRole('button', {
      name: 'queue.actions.closeDrawer',
    });
    fireEvent.click(closeButtons[closeButtons.length - 1]);

    await waitFor(() => {
      expect(returnRequestToQueue).toHaveBeenCalledWith('req-1', {
        assignmentVersion: 3,
        voluntaryClose: true,
      });
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('renders Screen 5 read-only inspection without submit button for REJECTED dossiers', () => {
    const rejectedItem = makeDossierItem({
      status: 'PARTIALLY_REJECTED',
      isAssignedToCaller: false,
      assignmentExpiresAt: null,
      assignmentVersion: null,
      sections: [
        {
          sectionType: 'PERSONAL_ID',
          status: 'APPROVED',
          rejectionReason: null,
          submittedAt: '2026-12-27 10:00',
          reviewedAt: '2026-12-27 10:15',
          canEdit: false,
        },
        {
          sectionType: 'DRIVER_LICENSE',
          status: 'REJECTED',
          rejectionReason: 'Blurry Image',
          rejectType: 'RETRY',
          rejectionCode: 'IMAGE_BLURRY',
          submittedAt: '2026-12-27 10:00',
          reviewedAt: '2026-12-27 10:15',
          canEdit: false,
        },
      ],
    });

    render(
      <MemoryRouter>
        <ToastContext.Provider value={{ showToast: vi.fn() }}>
          <AdminStoreContext.Provider value={makeStoreValue()}>
            <VerificationReviewDrawer item={rejectedItem} onClose={vi.fn()} />
          </AdminStoreContext.Provider>
        </ToastContext.Provider>
      </MemoryRouter>,
    );

    expect(
      screen.queryByRole('button', { name: /Submit Final Decision/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Blurry Image')).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: 'queue.actions.previewSection' }),
    ).toHaveLength(2);
  });
});

describe('VerificationQueuePage', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches paginated scopes (AVAILABLE, TEAM, REJECTED) from backend', async () => {
    const fetchSpy = vi
      .spyOn(verificationApi, 'fetchAdminVerificationRequestsApi')
      .mockResolvedValue({
        ok: true,
        status: 200,
        data: {
          items: [],
          pagination: {
            page: 1,
            pageSize: 20,
            totalCount: 42,
            hasNextPage: true,
          },
        },
      });

    render(
      <MemoryRouter initialEntries={['/verification-queue']}>
        <ToastContext.Provider value={{ showToast: vi.fn() }}>
          <AdminStoreContext.Provider value={makeStoreValue()}>
            <Routes>
              <Route
                path="/verification-queue"
                element={<VerificationQueuePage />}
              />
            </Routes>
          </AdminStoreContext.Provider>
        </ToastContext.Provider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        'test-token',
        'en',
        {
          scope: 'AVAILABLE',
          requestType: undefined,
          pathway: undefined,
          page: 1,
          pageSize: 20,
        },
        expect.any(AbortSignal),
      );
    });

    expect(screen.getByText('Showing 1-20 of 42')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /queue\.scopeTabLabels\.IN_REVIEW/ }),
    );
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        'test-token',
        'en',
        {
          scope: 'TEAM',
          requestType: undefined,
          pathway: undefined,
          page: 1,
          pageSize: 20,
        },
        expect.any(AbortSignal),
      );
    });

    fireEvent.click(
      screen.getByRole('button', { name: /queue\.scopeTabLabels\.REJECTED/ }),
    );
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        'test-token',
        'en',
        {
          scope: 'REJECTED',
          requestType: undefined,
          pathway: undefined,
          page: 1,
          pageSize: 20,
        },
        expect.any(AbortSignal),
      );
    });
  });

  it('cascades pathway filter options by role and resets ACCOUNT_UPGRADE for non-business roles', async () => {
    const fetchSpy = vi
      .spyOn(verificationApi, 'fetchAdminVerificationRequestsApi')
      .mockResolvedValue({
        ok: true,
        status: 200,
        data: {
          items: [],
          pagination: {
            page: 1,
            pageSize: 20,
            totalCount: 0,
            hasNextPage: false,
          },
        },
      });

    render(
      <MemoryRouter initialEntries={['/verification-queue']}>
        <ToastContext.Provider value={{ showToast: vi.fn() }}>
          <AdminStoreContext.Provider value={makeStoreValue()}>
            <Routes>
              <Route
                path="/verification-queue"
                element={<VerificationQueuePage />}
              />
            </Routes>
          </AdminStoreContext.Provider>
        </ToastContext.Provider>
      </MemoryRouter>,
    );

    const roleSelect = screen.getByLabelText('queue.filters.roleLabel') as HTMLSelectElement;
    const pathwaySelect = screen.getByLabelText('queue.filters.pathwayLabel') as HTMLSelectElement;

    expect(
      pathwaySelect.querySelector('option[value="ACCOUNT_UPGRADE"]'),
    ).not.toBeNull();

    fireEvent.change(pathwaySelect, { target: { value: 'ACCOUNT_UPGRADE' } });
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenLastCalledWith(
        'test-token',
        'en',
        {
          scope: 'AVAILABLE',
          requestType: undefined,
          pathway: 'ACCOUNT_UPGRADE',
          page: 1,
          pageSize: 20,
        },
        expect.any(AbortSignal),
      );
    });

    // Switching to a non-business role hides ACCOUNT_UPGRADE and resets pathway to ALL
    fireEvent.change(roleSelect, { target: { value: 'INDIVIDUAL_SHIPPER' } });
    expect(
      pathwaySelect.querySelector('option[value="ACCOUNT_UPGRADE"]'),
    ).toBeNull();
    expect(pathwaySelect.value).toBe('ALL');
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenLastCalledWith(
        'test-token',
        'en',
        {
          scope: 'AVAILABLE',
          requestType: 'INDIVIDUAL_SHIPPER',
          pathway: undefined,
          page: 1,
          pageSize: 20,
        },
        expect.any(AbortSignal),
      );
    });

    // Switching to BUSINESS_SHIPPER restores ACCOUNT_UPGRADE
    fireEvent.change(roleSelect, { target: { value: 'BUSINESS_SHIPPER' } });
    expect(
      pathwaySelect.querySelector('option[value="ACCOUNT_UPGRADE"]'),
    ).not.toBeNull();
  });

  it('aborts in-flight list request on tab change and ignores stale response', async () => {
    const signals: AbortSignal[] = [];
    let resolveFirst!: (val: Awaited<ReturnType<typeof verificationApi.fetchAdminVerificationRequestsApi>>) => void;

    vi.spyOn(verificationApi, 'fetchAdminVerificationRequestsApi').mockImplementation(
      (_token, _lang, _params, signal) => {
        if (signal) signals.push(signal);
        if (signals.length === 1) {
          return new Promise((resolve) => {
            resolveFirst = resolve;
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          data: {
            items: [],
            pagination: { page: 1, pageSize: 20, totalCount: 0, hasNextPage: false },
          },
        });
      },
    );

    render(
      <MemoryRouter initialEntries={['/verification-queue']}>
        <ToastContext.Provider value={{ showToast: vi.fn() }}>
          <AdminStoreContext.Provider value={makeStoreValue()}>
            <Routes>
              <Route path="/verification-queue" element={<VerificationQueuePage />} />
            </Routes>
          </AdminStoreContext.Provider>
        </ToastContext.Provider>
      </MemoryRouter>,
    );

    expect(signals).toHaveLength(1);
    expect(signals[0].aborted).toBe(false);

    fireEvent.click(
      screen.getByRole('button', { name: /queue\.scopeTabLabels\.IN_REVIEW/ }),
    );

    await waitFor(() => {
      expect(signals).toHaveLength(2);
    });
    expect(signals[0].aborted).toBe(true);

    // Resolving the aborted first request must not populate stale items
    resolveFirst({
      ok: true,
      status: 200,
      data: {
        items: [
          {
            requestId: 'stale-req',
            userId: 'u-stale',
            portalAccountId: 'pa-stale',
            requestType: 'DOSSIER',
            subRoleLabel: 'INDEPENDENT',
            submissionGroupId: null,
            attemptNumber: 1,
            status: 'SUBMITTED',
            applicantName: 'Stale Applicant',
            applicantPhone: '+967 700000000',
            submittedAt: '2026-12-27T10:00:00Z',
            reviewedAt: null,
            reviewedByStaffId: null,
            rejectionReason: null,
            isAssignedToCaller: false,
            isAssignedToOther: false,
            assignedStaffId: null,
            assignedStaffNameAr: null,
            assignedStaffNameEn: null,
            assignedStaffEmployeeCode: null,
            assignedAt: null,
            assignmentExpiresAt: null,
            assignmentVersion: null,
            submittedDraft: {},
            documents: [],
            sections: [],
          },
        ],
        pagination: { page: 1, pageSize: 20, totalCount: 1, hasNextPage: false },
      },
    });

    await waitFor(() => {
      expect(screen.queryByText('Stale Applicant')).not.toBeInTheDocument();
    });
  });

  it('shows toast and inline error banner when direct /verification-queue/:requestId open fails', async () => {
    vi.spyOn(verificationApi, 'fetchAdminVerificationRequestsApi').mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        items: [],
        pagination: { page: 1, pageSize: 20, totalCount: 0, hasNextPage: false },
      },
    });
    vi.spyOn(verificationApi, 'fetchAdminVerificationRequestDetailApi').mockResolvedValue({
      ok: false,
      status: 404,
      message: 'Verification request not found',
    });

    const showToast = vi.fn();

    render(
      <MemoryRouter initialEntries={['/verification-queue/missing-id']}>
        <ToastContext.Provider value={{ showToast }}>
          <AdminStoreContext.Provider value={makeStoreValue()}>
            <Routes>
              <Route path="/verification-queue" element={<VerificationQueuePage />} />
              <Route path="/verification-queue/:requestId" element={<VerificationQueuePage />} />
            </Routes>
          </AdminStoreContext.Provider>
        </ToastContext.Provider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(showToast).toHaveBeenCalledWith('Verification request not found', 'error');
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Verification request not found');
  });
});

describe('QueueActionModal', () => {
  afterEach(() => {
    cleanup();
  });

  it('dismisses on Escape via useEscapeLayer only when not submitting', () => {
    const onCancel = vi.fn();
    const { rerender } = render(
      <QueueActionModal
        mode="close"
        applicantName="Ahmed Ali"
        docTitle="Individual"
        isSubmitting={true}
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />,
    );

    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    expect(onCancel).not.toHaveBeenCalled();

    rerender(
      <QueueActionModal
        mode="close"
        applicantName="Ahmed Ali"
        docTitle="Individual"
        isSubmitting={false}
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />,
    );

    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('dateFormat local timezone helpers', () => {
  it('formats ISO UTC timestamps into local date and date-time', () => {
    const iso = '2026-12-27T23:30:00Z';
    const d = new Date(iso);
    const expectedDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const expectedDateTime = `${expectedDate} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

    expect(formatLocalDate(iso)).toBe(expectedDate);
    expect(formatLocalDateTime(iso)).toBe(expectedDateTime);
    expect(formatLocalDate(null)).toBe('—');
  });
});
