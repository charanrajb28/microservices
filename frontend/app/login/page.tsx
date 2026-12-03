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
    <div className="min-h-screen flex flex-col bg-[#07080a] text-[#f4f4f6]">
      <Navbar />

      <main className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center px-4 py-16">
        <Card>
          <div className="mb-6 flex items-center gap-2 rounded-[8px] border border-[#242728] bg-[#101111] p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
              }}
              className={`flex-1 rounded-[6px] py-1.5 text-[13px] font-medium transition-colors cursor-pointer ${
                mode === "login"
                  ? "bg-[#18191a] text-[#ffffff]"
                  : "text-[#9c9c9d] hover:text-[#ffffff]"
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
              className={`flex-1 rounded-[6px] py-1.5 text-[13px] font-medium transition-colors cursor-pointer ${
                mode === "register"
                  ? "bg-[#18191a] text-[#ffffff]"
                  : "text-[#9c9c9d] hover:text-[#ffffff]"
              }`}
            >
              Create Account
            </button>
          </div>

          <h1 className="text-[22px] font-medium text-[#f4f4f6]">
            {mode === "login"
              ? "Sign in to ShowBook"
              : "Create your ShowBook account"}
          </h1>
          <p className="mt-1 text-[14px] text-[#9c9c9d]">
            {mode === "login"
              ? "Access seat locking, QR passes, and booking history."
              : "Register as a customer to lock seats and book live shows."}
          </p>

          {error && (
            <div className="mt-4 rounded-[8px] border border-[#ff6161]/30 bg-[rgba(255,97,97,0.12)] px-3.5 py-2.5 text-[13px] text-[#ff6161]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === "register" && (
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#cdcdcd]">
                  Full Name
                </label>
                <input
                  required
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Samiksha Rao"
                  className="h-9 w-full rounded-[8px] border border-[#242728] bg-[#101111] px-3 text-[14px] text-[#ffffff] placeholder-[#6a6b6c] focus:border-white/25 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-[#cdcdcd]">
                Email Address
              </label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-9 w-full rounded-[8px] border border-[#242728] bg-[#101111] px-3 text-[14px] text-[#ffffff] placeholder-[#6a6b6c] focus:border-white/25 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-[#cdcdcd]">
                Password
              </label>
              <input
                required
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-9 w-full rounded-[8px] border border-[#242728] bg-[#101111] px-3 text-[14px] text-[#ffffff] placeholder-[#6a6b6c] focus:border-white/25 focus:outline-none"
              />
            </div>

            {mode === "register" && (
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#cdcdcd]">
                  Phone (Optional)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="h-9 w-full rounded-[8px] border border-[#242728] bg-[#101111] px-3 text-[14px] text-[#ffffff] placeholder-[#6a6b6c] focus:border-white/25 focus:outline-none"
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

          <div className="mt-6 border-t border-[#242728] pt-4 text-[12px] text-[#9c9c9d]">
            <p className="font-medium text-[#cdcdcd]">Default Admin Account</p>
            <p className="mt-1">
              Email: <code className="text-[#f4f4f6]">admin@showbook.local</code>{" "}
              · Password: <code className="text-[#f4f4f6]">Admin@123</code>
            </p>
          </div>
        </Card>
      </main>

      <Footer />
    </div>
  );
}
