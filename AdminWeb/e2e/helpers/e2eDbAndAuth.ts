import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PSQL_PATH = 'C:\\Program Files\\PostgreSQL\\18\\bin\\psql.exe';
const PG_HOST = process.env.E2E_PG_HOST ?? 'localhost';
const PG_PORT = process.env.E2E_PG_PORT ?? '5432';
const PG_USER = process.env.E2E_PG_USER ?? 'postgres';
const PG_DB = process.env.E2E_PG_DB ?? 'hamoola';

const JWT_SIGNING_KEY =
  process.env.E2E_JWT_SIGNING_KEY ??
  'T2Ufh0ioHrsmWmFadEhm4Ib18N+Qh063I87Blie5Av15qTSrfxMyK4wMB9kuvNu3';

export const API_BASE_URL = process.env.E2E_API_BASE_URL ?? 'http://localhost:5232';
export const FILE_STORAGE_ROOT = path.resolve(
  __dirname,
  '..',
  '..',
  '..',
  'Hamoola-Backend',
  'Hamoola.API',
  'App_Data',
  'verification-uploads',
);

export const SUPER_ADMIN_STAFF = {
  staffId: 'd7afeed3-116c-4b27-81fb-ab887b6cf645',
  employeeCode: 'HML-EMP-001',
  departmentCode: 'EXECUTIVE',
  roles: ['SUPER_ADMIN'] as string[],
  actorRole: 'SuperAdmin',
  isSystemProtected: true,
};

export const OFFICER_BASIC_STAFF = {
  staffId: '01a281b2-db72-74f1-9b66-98071f5095ab',
  employeeCode: 'HML-EMP-004',
  departmentCode: 'VERIFICATION',
  roles: ['VERIFICATION_OFFICER'] as string[],
  actorRole: 'VerificationOfficer',
  isSystemProtected: false,
};

export const OFFICER_LEAD_STAFF = {
  staffId: '01a281b3-e22f-71d9-9d88-1d8310bb232f',
  employeeCode: 'HML-EMP-005',
  departmentCode: 'VERIFICATION',
  roles: ['VERIFICATION_OFFICER'] as string[],
  actorRole: 'VerificationOfficer',
  isSystemProtected: false,
};

// Minimal valid 1x1 PNG (67 bytes)
const MINIMAL_PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

export function signStaffJwt(staff: {
  staffId: string;
  employeeCode: string;
  departmentCode: string;
  roles: string[];
  actorRole: string;
  isSystemProtected: boolean;
}): string {
  const b64u = (obj: unknown) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const header = b64u({ alg: 'HS256', typ: 'JWT' });
  const now = Math.floor(Date.now() / 1000);
  const payload = b64u({
    sub: staff.staffId,
    role: staff.actorRole,
    staff_role: staff.roles[0] ?? '',
    employee_code: staff.employeeCode,
    department_code: staff.departmentCode,
    roles: staff.roles,
    is_system_protected: staff.isSystemProtected,
    token_purpose: 'admin_access',
    jti: crypto.randomUUID().replace(/-/g, ''),
    iss: 'hamoola-api',
    aud: 'hamoola-clients',
    nbf: now - 10,
    exp: now + 3600,
  });
  const sig = crypto
    .createHmac('sha256', JWT_SIGNING_KEY)
    .update(`${header}.${payload}`)
    .digest('base64url');
  return `${header}.${payload}.${sig}`;
}

export function runSql(sql: string): string {
  return execFileSync(
    PSQL_PATH,
    ['-X', '-v', 'ON_ERROR_STOP=1', '-h', PG_HOST, '-p', PG_PORT, '-U', PG_USER, '-w', '-d', PG_DB, '-t', '-A'],
    { input: sql, encoding: 'utf8', env: { ...process.env, PGCLIENTENCODING: 'UTF8' } },
  ).trim();
}

export function writeTestPngToStorage(relativeKey: string): string {
  const fullPath = path.join(FILE_STORAGE_ROOT, relativeKey);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, MINIMAL_PNG_BYTES);
  return fullPath;
}

export function removeTestFiles(paths: string[]): void {
  for (const p of paths) {
    try {
      if (fs.existsSync(p)) {
        fs.rmSync(p, { recursive: true, force: true });
      }
    } catch {
      // ignore cleanup errors
    }
  }
}

export async function authenticateAdminPage(
  page: Page,
  token: string,
  lang: 'ar' | 'en' = 'ar',
): Promise<void> {
  await page.addInitScript(
    ({ tok, lng }) => {
      window.localStorage.setItem('hamoola.admin.access_token', tok);
      window.localStorage.setItem('hamoola.adminweb.lang', lng);
      window.localStorage.setItem('hamoola.adminweb.theme', 'light');
    },
    { tok: token, lng: lang },
  );
}

export function sqlQuote(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

export function randomPhoneSuffix(): string {
  return String(Math.floor(1000000 + Math.random() * 8999999));
}

export function cleanupSyntheticUsers(userIds: string[], extraStaffIds: string[] = []): void {
  if (userIds.length === 0 && extraStaffIds.length === 0) return;

  const statements: string[] = ['BEGIN;', "SET LOCAL session_replication_role = 'replica';"];

  if (userIds.length > 0) {
    const idList = userIds.map(sqlQuote).join(', ');
    statements.push(
      `DELETE FROM documents.approved_attachments WHERE user_id IN (${idList}) OR source_request_id IN (SELECT id FROM verification.requests WHERE user_id IN (${idList}));`,
      `DELETE FROM profiles.shippers WHERE portal_account_id IN (SELECT id FROM identity.user_portal_accounts WHERE user_id IN (${idList}));`,
      `DELETE FROM profiles.drivers WHERE portal_account_id IN (SELECT id FROM identity.user_portal_accounts WHERE user_id IN (${idList}));`,
      `DELETE FROM profiles.partners WHERE portal_account_id IN (SELECT id FROM identity.user_portal_accounts WHERE user_id IN (${idList}));`,
      `DELETE FROM profiles.companies WHERE personal_identity_id IN (SELECT id FROM profiles.identities WHERE user_id IN (${idList}));`,
      `DELETE FROM profiles.identities WHERE user_id IN (${idList});`,
      `DO $$ BEGIN IF to_regclass('verification.audit_events') IS NOT NULL THEN DELETE FROM verification.audit_events WHERE request_id IN (SELECT id FROM verification.requests WHERE user_id IN (${idList})); END IF; END $$;`,
      `DELETE FROM verification.request_sections WHERE request_id IN (SELECT id FROM verification.requests WHERE user_id IN (${idList}));`,
      `DELETE FROM verification.id_drafts WHERE request_id IN (SELECT id FROM verification.requests WHERE user_id IN (${idList}));`,
      `DELETE FROM verification.driver_drafts WHERE request_id IN (SELECT id FROM verification.requests WHERE user_id IN (${idList}));`,
      `DELETE FROM verification.company_drafts WHERE request_id IN (SELECT id FROM verification.requests WHERE user_id IN (${idList}));`,
      `DELETE FROM documents.attachments WHERE request_id IN (SELECT id FROM verification.requests WHERE user_id IN (${idList}));`,
      `DELETE FROM verification.requests WHERE user_id IN (${idList});`,
      `DELETE FROM identity.account_deletion_requests WHERE user_id IN (${idList});`,
      `DELETE FROM identity.user_portal_accounts WHERE user_id IN (${idList});`,
      `DELETE FROM identity.users WHERE id IN (${idList});`,
      `DELETE FROM audit.logs WHERE target_id IN (${idList});`,
    );
  }

  if (extraStaffIds.length > 0) {
    const sList = extraStaffIds.map(sqlQuote).join(', ');
    statements.push(
      `DELETE FROM verification.staff_queue_restrictions WHERE staff_id IN (${sList});`,
      `DELETE FROM staff.employee_permissions WHERE staff_id IN (${sList});`,
      `DELETE FROM staff.employee_roles WHERE staff_id IN (${sList});`,
      `DELETE FROM staff.refresh_tokens WHERE staff_id IN (${sList});`,
      `DELETE FROM audit.logs WHERE actor_id IN (${sList}) OR target_id IN (${sList});`,
      `DELETE FROM staff.employees WHERE id IN (${sList});`,
    );
  }

  statements.push('COMMIT;');
  runSql(statements.join('\n'));
}
