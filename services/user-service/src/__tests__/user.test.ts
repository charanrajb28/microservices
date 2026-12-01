import { describe, it, expect } from 'vitest';
import { verifyCollegeMemberWithErp } from '../services/erpVerification';

describe('User Service - ERP Verification', () => {
  it('accepts valid student USN format in mock mode', async () => {
    const res = await verifyCollegeMemberWithErp('1RV21CS001', 'STUDENT');
    expect(res.verified).toBe(true);
  });

  it('rejects invalid USN format', async () => {
    const res = await verifyCollegeMemberWithErp('ab', 'STUDENT');
    expect(res.verified).toBe(false);
  });
});
