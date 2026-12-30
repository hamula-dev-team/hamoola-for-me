const SECURITY_BLOCK_REASON_BY_CODE: Record<string, string> = {
  'Identity.Auth.Login.AccountLocked': 'locked',
  'Identity.Auth.Login.AccountBanned': 'banned',
  'Identity.Auth.Login.AccountSuspended': 'suspended',
  'Identity.Auth.Login.AccountRevoked': 'revoked',
  'Identity.Auth.Login.AccountDeleted': 'deleted',
  'Identity.Auth.Login.AccountPendingDeletion': 'pending_deletion',
  'Identity.ForgotPassword.AccountLocked': 'locked',
  'Identity.ForgotPassword.AccountBanned': 'banned',
  'Identity.ForgotPassword.AccountSuspended': 'suspended',
  'Identity.ForgotPassword.AccountRevoked': 'revoked',
  'Identity.ForgotPassword.AccountDeleted': 'deleted',
  'Identity.ForgotPassword.AccountPendingDeletion': 'pending_deletion',
};

export function resolveSecurityBlockRedirect(
  errorCode?: string,
  errorMessage?: string | null,
): string | null {
  if (!errorCode) return null;
  let reason = SECURITY_BLOCK_REASON_BY_CODE[errorCode];
  if (!reason) {
    if (errorCode.endsWith('.AccountLocked')) reason = 'locked';
    else if (errorCode.endsWith('.AccountBanned')) reason = 'banned';
    else if (errorCode.endsWith('.AccountSuspended')) reason = 'suspended';
    else if (errorCode.endsWith('.AccountRevoked')) reason = 'revoked';
    else if (errorCode.endsWith('.AccountDeleted')) reason = 'deleted';
    else if (errorCode.endsWith('.AccountPendingDeletion')) reason = 'pending_deletion';
  }
  if (!reason) return null;

  if (reason === 'locked' && errorMessage) {
    const match = /\d+/.exec(errorMessage);
    if (match) {
      const minutes = Number.parseInt(match[0], 10);
      if (Number.isFinite(minutes) && minutes > 0) {
        return `/security-block?reason=${reason}&minutes=${minutes}`;
      }
    }
  }
  return `/security-block?reason=${reason}`;
}

export function shouldClearOtpOnError(
  errorCode?: string,
  httpStatus?: number,
): boolean {
  if (httpStatus === 429) return true;
  if (!errorCode) return false;
  const lower = errorCode.toLowerCase();
  return (
    lower.includes('maxattemptsexceeded') ||
    lower.includes('expired') ||
    lower.includes('toomany')
  );
}
