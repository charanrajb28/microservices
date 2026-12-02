'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiRequest, AuthUser, setStoredAuth } from '@/lib/api';
import { Button, Card } from '@/components/ui';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{
        accessToken: string;
        refreshToken: string;
        user: AuthUser;
      }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      setStoredAuth(res.data);
      const roles = res.data.user.roles;
      if (roles.includes('ADMIN')) router.push('/dashboard/admin');
      else if (roles.includes('LIBRARIAN')) router.push('/dashboard/librarian');
      else router.push('/dashboard/student');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#fafafa] px-4">
      <Card className="w-full max-w-sm border-black p-6">
        <div className="flex items-center gap-2.5 border-b border-[#eaeaea] pb-4">
          <div className="flex h-8 w-8 items-center justify-center border border-black bg-black text-[10px] font-extrabold tracking-tight text-white">
            CL<span className="text-[#0070f3]">.</span>
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-[-0.03em] text-black">Sign In</h1>
            <p className="text-[10px] font-medium tracking-[0.02em] text-neutral-500">
              College Library Management Platform
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          {error && (
            <div className="border border-black bg-black px-3 py-2 text-xs font-medium text-white">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-[0.06em] text-neutral-600">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@college.edu"
              className="mt-1 w-full rounded-none border border-[#eaeaea] bg-white px-2.5 py-1.5 text-xs text-black placeholder:text-neutral-400 focus:border-[#0070f3]"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-[0.06em] text-neutral-600">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-none border border-[#eaeaea] bg-white px-2.5 py-1.5 text-xs text-black focus:border-[#0070f3]"
            />
          </div>

          <Button type="submit" disabled={loading} className="w-full py-2">
            {loading ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

        <p className="mt-4 border-t border-[#eaeaea] pt-3 text-center text-[11px] tracking-[-0.01em] text-neutral-500">
          Accounts are provisioned by your library administrator.
        </p>
      </Card>
    </div>
  );
}
