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
      <Card className="w-full max-w-md p-8">
        <div className="flex items-center gap-2.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#3ecf8e]" />
          <span className="text-[16px] font-medium tracking-[-0.32px] text-[#171717]">
            campuslib
          </span>
        </div>

        <h1 className="mt-6 text-[28px] font-medium leading-[1.2] tracking-[-0.42px] text-[#171717]">
          Sign in to your account
        </h1>
        <p className="mt-1.5 text-[13px] text-[#707070]">
          College Library Management Platform
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div className="rounded-[8px] border border-[#dfdfdf] bg-[#1c1c1c] px-3 py-2.5 text-[13px] text-white">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[13px] font-medium text-[#212121]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@college.edu"
              className="mt-1.5 w-full rounded-[6px] border border-[#dfdfdf] bg-white px-3 py-2 text-[16px] text-[#171717] placeholder:text-[#b2b2b2]"
            />
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#212121]">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-[6px] border border-[#dfdfdf] bg-white px-3 py-2 text-[16px] text-[#171717]"
            />
          </div>

          <Button type="submit" disabled={loading} className="w-full py-2.5">
            {loading ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

        <p className="mt-6 border-t border-[#ededed] pt-4 text-center text-[13px] text-[#707070]">
          Accounts are provisioned by your library administrator.
        </p>
      </Card>
    </div>
  );
}
