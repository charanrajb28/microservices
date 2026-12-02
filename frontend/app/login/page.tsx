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
    <div className="flex min-h-screen items-center justify-center bg-white px-4">
      <Card className="w-full max-w-md p-8">
        <div className="flex items-center gap-3 border-b border-black pb-5">
          <div className="flex h-10 w-10 items-center justify-center border border-black bg-black text-xs font-extrabold tracking-widest text-white">
            CL
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-black">Sign In</h1>
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-neutral-500">
              College Library Management Platform
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {error && (
            <div className="border border-black bg-black px-3.5 py-2.5 text-sm font-medium text-white">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-[0.1em] text-neutral-700">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@college.edu"
              className="mt-1.5 w-full rounded-none border border-neutral-400 bg-white px-3 py-2.5 text-sm text-black placeholder:text-neutral-400 focus:border-black"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-[0.1em] text-neutral-700">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-none border border-neutral-400 bg-white px-3 py-2.5 text-sm text-black focus:border-black"
            />
          </div>

          <Button type="submit" disabled={loading} className="w-full py-3">
            {loading ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

        <p className="mt-6 border-t border-neutral-200 pt-4 text-center text-xs text-neutral-500">
          Accounts are provisioned by your library administrator.
        </p>
      </Card>
    </div>
  );
}
