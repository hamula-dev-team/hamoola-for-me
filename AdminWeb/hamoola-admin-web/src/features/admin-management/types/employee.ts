export type AdminRole = 'SuperAdmin' | 'Admin' | 'VerificationReviewer';

export interface AdminUser {
  id?: string;
  userId: string;
  phoneNumber: string;
  fullName: string;
  role: string;
  roles?: string[];
  accountStatus?: string;
  isEnabled?: boolean;
  createdAtUtc: string;
}
