import { config } from '../config';

export interface ErpVerificationResult {
  verified: boolean;
  department?: string;
  reason?: string;
}

/**
 * Mock College ERP Verification.
 * Clearly separated from production ERP integration: when a real college ERP API
 * is configured, replace this adapter without changing UserService business logic.
 */
export async function verifyCollegeMemberWithErp(
  usnOrEmployeeId: string,
  role: 'STUDENT' | 'FACULTY'
): Promise<ErpVerificationResult> {
  if (!config.enableMockErpVerification) {
    return { verified: false, reason: 'External College ERP integration not configured' };
  }

  const normalized = usnOrEmployeeId.trim().toUpperCase();
  if (role === 'STUDENT' && /^[A-Z0-9]{4,20}$/.test(normalized)) {
    return { verified: true };
  }
  if (role === 'FACULTY' && /^[A-Z0-9-]{3,20}$/.test(normalized)) {
    return { verified: true };
  }
  return { verified: false, reason: 'Invalid college ID / USN format' };
}
