import { render, screen, act } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AdminSseForbiddenError,
  AdminSseUnauthorizedError,
  configureAdminAuthBridge,
  consumeAdminSseStream,
  requestAdminApi,
} from '../httpClient.ts';
import {
  broadcastAdminSessionRefreshed,
  bumpAdminSessionGeneration,
  configureAdminSessionHandlers,
  hasActiveAdminWorkScope,
  hasDirtyAdminWorkScope,
  isReauthSuppressed,
  registerAdminWorkScope,
  setActiveAdminToken,
  setReauthSuppressed,
  useDirtyWorkScope,
} from '../../auth/sessionManager.ts';
import { ToastProvider } from '../../toast/ToastProvider.tsx';
import { useToast } from '../../toast/toastContext.ts';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Rule 19: Unified HTTP Transport, SSE, isDirty & Toast Suppression', () => {
  afterEach(() => {
    configureAdminAuthBridge(null);
    configureAdminSessionHandlers(null);
    setActiveAdminToken(null);
    setReauthSuppressed(false);
    bumpAdminSessionGeneration();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('triggers Re-Auth modal immediately on 401 SESSION_REVOKED without calling /refresh', async () => {
    const onRequireReauthModal = vi.fn();
    configureAdminSessionHandlers({
      onSessionSynced: vi.fn(),
      onRemoteSignOut: vi.fn(),
      onRequireReauthModal,
      onRedirectToLogin: vi.fn(),
    });
    const unregisterScope = registerAdminWorkScope('test-drawer');
    setActiveAdminToken('jwt-active-1');

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse(
        {
          success: false,
          code: 'SESSION_REVOKED',
          message: 'Session was revoked',
        },
        401,
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await requestAdminApi('/api/v1/staff/auth/me', {
      method: 'GET',
      language: 'en',
    });

    unregisterScope();
    expect(res.ok).toBe(false);
    expect(res.status).toBe(401);
    expect(res.code).toBe('SESSION_REVOKED');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(onRequireReauthModal).toHaveBeenCalledTimes(1);
  });

  it('does not loop /refresh on 403 PERMISSION_DENIED and triggers /staff/auth/me sync once', async () => {
    const onSyncStaffProfile = vi.fn();
    configureAdminSessionHandlers({
      onSessionSynced: vi.fn(),
      onRemoteSignOut: vi.fn(),
      onRequireReauthModal: vi.fn(),
      onRedirectToLogin: vi.fn(),
      onSyncStaffProfile,
    });
    setActiveAdminToken('jwt-active-1');

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse(
        {
          success: false,
          code: 'PERMISSION_DENIED',
          message: 'Forbidden',
        },
        403,
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await requestAdminApi('/api/v1/admin/audit-logs', {
      method: 'GET',
      language: 'en',
    });

    expect(res.ok).toBe(false);
    expect(res.status).toBe(403);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(onSyncStaffProfile).toHaveBeenCalledTimes(1);
  });

  it('signs out cleanly on 403 ACCOUNT_LOCKED', async () => {
    const onAccountBlocked = vi.fn();
    configureAdminSessionHandlers({
      onSessionSynced: vi.fn(),
      onRemoteSignOut: vi.fn(),
      onRequireReauthModal: vi.fn(),
      onRedirectToLogin: vi.fn(),
      onAccountBlocked,
    });
    setActiveAdminToken('jwt-active-1');

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse({ success: false, code: 'ACCOUNT_LOCKED', message: 'Locked' }, 403),
    );
    vi.stubGlobal('fetch', fetchMock);

    await requestAdminApi('/api/v1/admin/audit-logs', {
      method: 'GET',
      language: 'en',
    });

    expect(onAccountBlocked).toHaveBeenCalledWith('ACCOUNT_LOCKED');
  });

  it('breaks consumeAdminSseStream immediately with AdminSseUnauthorizedError on 401 and AdminSseForbiddenError on 403', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({ success: false, code: 'SESSION_REVOKED' }, 401),
      )
      .mockResolvedValueOnce(
        jsonResponse({ success: false, code: 'PERMISSION_DENIED' }, 403),
      );
    vi.stubGlobal('fetch', fetchMock);

    const controller = new AbortController();

    await expect(
      consumeAdminSseStream('/api/v1/verification/admin/requests/stream', {
        language: 'en',
        token: 'jwt-1',
        signal: controller.signal,
        onEvent: vi.fn(),
      }),
    ).rejects.toBeInstanceOf(AdminSseUnauthorizedError);

    await expect(
      consumeAdminSseStream('/api/v1/verification/admin/requests/stream', {
        language: 'en',
        token: 'jwt-1',
        signal: controller.signal,
        onEvent: vi.fn(),
      }),
    ).rejects.toBeInstanceOf(AdminSseForbiddenError);
  });

  it('preserves isDirty work scope, registers beforeunload, and clears reauthSuppressed on TOKEN_REFRESHED broadcast', () => {
    const onSessionSynced = vi.fn();
    configureAdminSessionHandlers({
      onSessionSynced,
      onRemoteSignOut: vi.fn(),
      onRequireReauthModal: vi.fn(),
      onRedirectToLogin: vi.fn(),
    });

    function DirtyTestForm({ dirty }: { dirty: boolean }) {
      useDirtyWorkScope(dirty, 'dirty-form-test');
      return <div>{dirty ? 'DIRTY' : 'CLEAN'}</div>;
    }

    const { rerender, unmount } = render(<DirtyTestForm dirty={true} />);
    expect(hasDirtyAdminWorkScope()).toBe(true);
    expect(hasActiveAdminWorkScope()).toBe(true);

    const unloadEvent = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unloadEvent);
    expect(unloadEvent.defaultPrevented).toBe(true);

    setReauthSuppressed(true);
    expect(isReauthSuppressed()).toBe(true);

    broadcastAdminSessionRefreshed({
      accessToken: 'jwt-new',
      tokenType: 'Bearer',
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
      staff: {
        staffId: 'st-1',
        employeeCode: 'EMP-1',
        email: 'admin@hamoola.test',
        fullNameAr: 'مشرف',
        fullNameEn: 'Admin',
        departmentCode: 'OPERATIONS',
        employmentStatus: 'ACTIVE',
        isSystemProtected: false,
        isSuperAdmin: true,
        roles: ['SUPER_ADMIN'],
        permissions: ['verification.view'],
        lastLoginAt: null,
      },
    });
    expect(isReauthSuppressed()).toBe(false);

    rerender(<DirtyTestForm dirty={false} />);
    expect(hasDirtyAdminWorkScope()).toBe(false);
    unmount();
  });

  it('suppresses Rule 12 error toasts while SessionExpiredReauthModal is open', () => {
    function ToastTrigger() {
      const { showToast } = useToast();
      return (
        <div>
          <button type="button" onClick={() => showToast('Hidden error', 'error')}>
            Trigger Error
          </button>
          <button type="button" onClick={() => showToast('Visible info', 'info')}>
            Trigger Info
          </button>
        </div>
      );
    }

    render(
      <ToastProvider reauthSuppressed={true}>
        <ToastTrigger />
      </ToastProvider>,
    );

    act(() => {
      screen.getByText('Trigger Error').click();
      screen.getByText('Trigger Info').click();
    });

    expect(screen.queryByText('Hidden error')).toBeNull();
    expect(screen.getByText('Visible info')).toBeTruthy();
  });
});
