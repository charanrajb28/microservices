"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, getStoredAuth, setStoredAuth, StoredAuth } from "@/lib/api";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button, Card } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("mode") === "register") {
        setMode("register");
      }
    }
    const existing = getStoredAuth();
    if (existing?.accessToken && existing.user) {
      router.replace(
        existing.user.roles.includes("ADMIN")
          ? "/dashboard/admin"
          : "/dashboard/user"
      );
    }
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const path =
        mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : { email, password, fullName, phone: phone || undefined };

      const res = await apiRequest<StoredAuth>(
        path,
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        false
      );

      setStoredAuth(res.data);
      const isAdmin = res.data.user.roles.includes("ADMIN");
      router.replace(isAdmin ? "/dashboard/admin" : "/dashboard/user");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Authentication failed"
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f5f7] text-[#111827]">
      <Navbar />

      <main className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center px-4 py-14">
        <Card>
          <div className="mb-6 flex items-center gap-1 rounded-lg bg-[#f3f4f6] p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
              }}
              className={`flex-1 rounded-md py-2 text-[13px] font-semibold transition-colors cursor-pointer ${
                mode === "login"
                  ? "bg-white text-[#111827] shadow-xs"
                  : "text-[#6b7280] hover:text-[#111827]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError("");
              }}
              className={`flex-1 rounded-md py-2 text-[13px] font-semibold transition-colors cursor-pointer ${
                mode === "register"
                  ? "bg-white text-[#111827] shadow-xs"
                  : "text-[#6b7280] hover:text-[#111827]"
              }`}
            >
              Create Account
            </button>
          </div>

          <h1 className="text-[22px] font-bold text-[#111827]">
            {mode === "login"
              ? "Welcome back to ShowBook"
              : "Create your ShowBook account"}
          </h1>
          <p className="mt-1 text-[14px] text-[#6b7280]">
            {mode === "login"
              ? "Sign in to lock seats, book tickets, and view your E-Passes."
              : "Register as a customer to book movies, concerts, and live events."}
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-[13px] text-[#dc2626]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === "register" && (
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                  Full Name
                </label>
                <input
                  required
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Samiksha Rao"
                  className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827] placeholder-[#9ca3af] focus:border-[#f84464] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                Email Address
              </label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827] placeholder-[#9ca3af] focus:border-[#f84464] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                Password
              </label>
              <input
                required
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827] placeholder-[#9ca3af] focus:border-[#f84464] focus:outline-none"
              />
            </div>

            {mode === "register" && (
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                  Phone (Optional)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827] placeholder-[#9ca3af] focus:border-[#f84464] focus:outline-none"
                />
              </div>
            )}

            <Button type="submit" disabled={busy} className="w-full">
              {busy
                ? "Please wait..."
                : mode === "login"
                ? "Sign In"
                : "Create Account"}
            </Button>
          </form>

          <div className="mt-6 rounded-lg border border-[#e5e7eb] bg-[#f8fafc] p-3.5 text-[12px] text-[#4b5563]">
            <p className="font-semibold text-[#111827]">
              Default Admin Credentials
            </p>
            <p className="mt-1">
              Email: <span className="font-medium">admin@showbook.local</span> ·
              Password: <span className="font-medium">Admin@123</span>
            </p>
          </div>
        </Card>
      </main>

      <Footer />
    </div>
  );
}
