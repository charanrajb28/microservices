'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AuthUser, clearStoredAuth, getStoredAuth, apiRequest } from '../lib/api';

export function useAuth(requiredRoles?: string[]) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { accessToken, user: storedUser } = getStoredAuth();
    if (!accessToken || !storedUser) {
      router.replace('/login');
      return;
    }

    if (requiredRoles && !storedUser.roles.some((r) => requiredRoles.includes(r))) {
      const primary = storedUser.roles[0];
      if (primary === 'ADMIN') router.replace('/dashboard/admin');
      else if (primary === 'LIBRARIAN') router.replace('/dashboard/librarian');
      else router.replace('/dashboard/student');
      return;
    }

    setUser(storedUser);
    setLoading(false);
  }, [router, requiredRoles]);

  const logout = async () => {
    const { refreshToken } = getStoredAuth();
    try {
      await apiRequest('/api/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      });
    } catch {
      // ignore
    }
    clearStoredAuth();
    router.replace('/login');
  };

  return { user, setUser, loading, logout };
}
