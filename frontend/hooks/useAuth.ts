"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthUser, clearStoredAuth, getStoredAuth } from "@/lib/api";

export function useAuth(requiredRole?: "ADMIN" | "USER") {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = getStoredAuth();
    if (!stored?.accessToken || !stored.user) {
      setLoading(false);
      router.replace("/login");
      return;
    }

    const isAdmin = stored.user.roles.includes("ADMIN");
    if (requiredRole === "ADMIN" && !isAdmin) {
      router.replace("/dashboard/user");
      setLoading(false);
      return;
    }
    if (requiredRole === "USER" && isAdmin) {
      router.replace("/dashboard/admin");
      setLoading(false);
      return;
    }

    setUser(stored.user);
    setLoading(false);
  }, [requiredRole, router]);

  const logout = useCallback(() => {
    clearStoredAuth();
    setUser(null);
    router.replace("/login");
  }, [router]);

  return { user, loading, logout };
}
