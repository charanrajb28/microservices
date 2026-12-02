'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiRequest, AuthUser, setStoredAuth } from '@/lib/api';
import { Button } from '@/components/ui';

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
    <div className="flex min-h-screen flex-col justify-center bg-white px-6 py-12 text-[#111111]">
      <div className="mx-auto w-full max-w-md">
        <span className="font-display text-3xl uppercase leading-none tracking-tight text-[#111111]">
          CAMPUSLIB
        </span>
        <h1 className="mt-6 text-[32px] font-medium leading-[1.2] text-[#111111]">
          Enter your email to sign in.
        </h1>
        <p className="mt-2 text-sm font-medium text-[#707072]">
          College Library Management Platform
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          {error && (
            <div className="border-l-2 border-[#d30005] bg-[#f5f5f5] px-4 py-3 text-sm font-medium text-[#d30005]">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[#39393b]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@college.edu"
              className="mt-2 w-full rounded-[24px] bg-[#f5f5f5] px-4 py-3 text-base text-[#111111] placeholder:text-[#707072] focus:bg-white focus:ring-1 focus:ring-[#111111]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#39393b]">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-2 w-full rounded-[24px] bg-[#f5f5f5] px-4 py-3 text-base text-[#111111] focus:bg-white focus:ring-1 focus:ring-[#111111]"
            />
          </div>

          <Button type="submit" disabled={loading} className="h-12 w-full text-base">
            {loading ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

        <p className="mt-8 border-t border-[#cacacb] pt-5 text-sm font-medium text-[#707072]">
          Accounts are provisioned by your library administrator.
        </p>
      </div>
    </div>
  );
}
