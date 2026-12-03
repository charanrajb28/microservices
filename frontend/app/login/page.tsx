'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiRequest, AuthUser, getStoredAuth, setStoredAuth } from '@/lib/api';
import { Button, Card } from '@/components/ui';

function getDashboardRoute(roles?: string[]) {
  if (roles?.includes('ADMIN')) return '/dashboard/admin';
  return '/dashboard/user';
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeUser, setActiveUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'register') {
      setMode('register');
    }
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
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login'
          ? { email, password }
          : { fullName, email, password, phone: phone || undefined };

      const res = await apiRequest<{
        accessToken: string;
        refreshToken: string;
        user: AuthUser;
      }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setStoredAuth(res.data);
      router.push(getDashboardRoute(res.data.user.roles));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fffefb] text-[#201515]">
      <nav className="border-b border-[#c5c0b1] bg-[#fffefb]">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between px-6 py-3">
          <Link href="/" className="flex items-center gap-2">
            <span className="inline-block h-3 w-3 rounded-[2px] bg-[#ff4f00]" />
            <span className="text-[20px] font-bold tracking-[-0.5px] text-[#201515]">
              showbook
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="rounded-[12px] px-4 py-2 text-[16px] text-[#605d52] hover:bg-[#f8f4f0] hover:text-[#201515]"
            >
              Home
            </Link>
            <Link
              href={getDashboardRoute(activeUser?.roles)}
              className="rounded-[12px] border border-[#201515] bg-[#fffefb] px-4 py-2 text-[15px] font-semibold text-[#201515] hover:bg-[#f8f4f0]"
            >
              Dashboard
            </Link>
          </div>
        </div>
      </nav>

      <div className="flex items-center justify-center px-4 py-14">
        <Card variant="cream" className="w-full max-w-md border border-[#c5c0b1] p-8">
          <p className="text-[14px] font-medium uppercase tracking-[1px] text-[#605d52]">
            {mode === 'login' ? 'Welcome Back' : 'Create Account'}
          </p>
          <h1 className="mt-2 text-[32px] font-medium leading-[36px] text-[#201515]">
            {mode === 'login' ? 'Sign in to ShowBook' : 'Join ShowBook'}
          </h1>

          {activeUser && (
            <div className="mt-5 flex items-center justify-between rounded-[12px] border border-[#201515] bg-[#fffefb] p-3.5">
              <div>
                <p className="text-[14px] font-semibold text-[#201515]">{activeUser.fullName}</p>
                <p className="text-[13px] text-[#605d52]">{activeUser.email}</p>
              </div>
              <Link
                href={getDashboardRoute(activeUser.roles)}
                className="rounded-[12px] bg-[#ff4f00] px-4 py-2 text-[14px] font-semibold text-[#fffefb] hover:bg-[#e54600]"
              >
                Dashboard
              </Link>
            </div>
          )}

          {/* Mode Toggle */}
          <div className="mt-6 grid grid-cols-2 gap-2 rounded-[12px] border border-[#c5c0b1] bg-[#fffefb] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`rounded-[8px] py-2 text-[14px] font-semibold transition-colors ${
                mode === 'login'
                  ? 'bg-[#201515] text-[#fffefb]'
                  : 'text-[#605d52] hover:text-[#201515]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`rounded-[8px] py-2 text-[14px] font-semibold transition-colors ${
                mode === 'register'
                  ? 'bg-[#201515] text-[#fffefb]'
                  : 'text-[#605d52] hover:text-[#201515]'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {error && (
              <div className="rounded-[12px] bg-[#201515] px-4 py-3 text-[14px] text-[#fffefb]">
                {error}
              </div>
            )}

            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-[14px] font-semibold text-[#201515]">
                    Full Name
                  </label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Aarav Sharma"
                    className="mt-1.5 w-full rounded-[6px] border border-[#201515] bg-[#fffefb] px-4 py-2.5 text-[16px] text-[#201515] placeholder:text-[#939084]"
                  />
                </div>
                <div>
                  <label className="block text-[14px] font-semibold text-[#201515]">
                    Phone (optional)
                  </label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="mt-1.5 w-full rounded-[6px] border border-[#201515] bg-[#fffefb] px-4 py-2.5 text-[16px] text-[#201515] placeholder:text-[#939084]"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-[14px] font-semibold text-[#201515]">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full rounded-[6px] border border-[#201515] bg-[#fffefb] px-4 py-2.5 text-[16px] text-[#201515] placeholder:text-[#939084]"
              />
            </div>

            <div>
              <label className="block text-[14px] font-semibold text-[#201515]">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full rounded-[6px] border border-[#201515] bg-[#fffefb] px-4 py-2.5 text-[16px] text-[#201515]"
              />
            </div>

            <Button type="submit" disabled={loading} className="w-full">
              {loading
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Customer Account'}
            </Button>
          </form>

          <div className="mt-6 border-t border-[#c5c0b1] pt-4 text-[13px] text-[#605d52]">
            <p>
              Default Admin: <span className="font-semibold text-[#201515]">admin@showbook.io</span>{' '}
              / <span className="font-semibold text-[#201515]">Admin@1234</span>
            </p>
            <div className="mt-2 flex gap-4 font-semibold text-[#201515]">
              <Link href="/dashboard/user" className="hover:text-[#ff4f00]">
                User Portal
              </Link>
              <Link href="/dashboard/admin" className="hover:text-[#ff4f00]">
                Admin Console
              </Link>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
