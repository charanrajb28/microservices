'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiRequest, AuthUser, getStoredAuth, setStoredAuth } from '@/lib/api';
import { Button, Card } from '@/components/ui';

function getDashboardRoute(roles?: string[]) {
  if (roles?.includes('ADMIN')) return '/dashboard/admin';
  if (roles?.includes('LIBRARIAN')) return '/dashboard/librarian';
  return '/dashboard/student';
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeUser, setActiveUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    const { accessToken, user } = getStoredAuth();
    if (accessToken && user) {
      setActiveUser(user);
    }
  }, []);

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
      router.push(getDashboardRoute(res.data.user.roles));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fafafa] text-[#171717]">
      {/* Top Navigation */}
      <nav className="border-b border-[#ededed] bg-white">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#3ecf8e]" />
            <span className="text-[16px] font-medium tracking-[-0.32px] text-[#171717]">
              campuslib
            </span>
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/" className="text-[14px] font-medium text-[#707070] hover:text-[#171717]">
              Home
            </Link>
            <Link
              href={getDashboardRoute(activeUser?.roles)}
              className="inline-flex items-center justify-center rounded-[6px] border border-[#c7c7c7] bg-white px-4 py-2 text-[14px] font-medium leading-none text-[#171717] transition-colors hover:bg-[#fafafa]"
            >
              Dashboard
            </Link>
          </div>
        </div>
      </nav>

      <div className="flex items-center justify-center px-4 py-16">
        <Card className="w-full max-w-md p-8">
          <h1 className="text-[28px] font-medium leading-[1.2] tracking-[-0.42px] text-[#171717]">
            Sign in to your account
          </h1>
          <p className="mt-1.5 text-[13px] text-[#707070]">
            College Library Management Platform
          </p>

          {activeUser && (
            <div className="mt-5 flex items-center justify-between rounded-[8px] border border-[#3ecf8e] bg-[#fafafa] px-4 py-3">
              <div>
                <p className="text-[13px] font-medium text-[#171717]">
                  Signed in as {activeUser.fullName}
                </p>
                <p className="text-[12px] text-[#707070]">{activeUser.email}</p>
              </div>
              <Link
                href={getDashboardRoute(activeUser.roles)}
                className="inline-flex items-center justify-center rounded-[6px] bg-[#3ecf8e] px-3 py-1.5 text-[13px] font-medium leading-none text-[#171717] hover:bg-[#24b47e]"
              >
                Go to Dashboard
              </Link>
            </div>
          )}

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

          <div className="mt-6 border-t border-[#ededed] pt-4 text-center">
            <p className="text-[13px] text-[#707070]">
              Accounts are provisioned by your library administrator.
            </p>
            <div className="mt-3 flex justify-center gap-4 text-[13px] font-medium">
              <Link href="/dashboard/student" className="text-[#171717] hover:underline">
                Student Portal
              </Link>
              <Link href="/dashboard/librarian" className="text-[#171717] hover:underline">
                Librarian Desk
              </Link>
              <Link href="/dashboard/admin" className="text-[#171717] hover:underline">
                Admin Console
              </Link>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
