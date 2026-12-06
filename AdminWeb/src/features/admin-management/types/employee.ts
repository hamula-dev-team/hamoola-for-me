export type AdminRole = 'SuperAdmin' | 'Admin' | 'VerificationReviewer';

export interface AdminUser {
  userId: string;
  phoneNumber: string;
  fullName: string;
  role: string;
  createdAtUtc: string;
}

export interface CreateAdminEmployeeRequest {
  phoneNumber: string;
  fullName: string;
  role: 'Admin' | 'VerificationReviewer';
  initialPassword: string;
}
