"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { API_URL, apiRequest } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { DashboardShell, NavItem } from "@/components/DashboardShell";
import { Badge, Button, Card, StatCard } from "@/components/ui";

interface ScreenItem {
  id: string;
  theaterId: string;
  name: string;
  screenType: string;
  rows: number;
  seatsPerRow: number;
  totalSeats: number;
}

interface TheaterItem {
  id: string;
  name: string;
  city: string;
  address: string | null;
  screens: ScreenItem[];
}

interface CatalogShowItem {
  id: string;
  title: string;
  showType: string;
  category: string;
  language: string;
  durationMinutes: number;
  description: string | null;
  status: "AVAILABLE" | "ARCHIVED";
  createdAt: string;
}

interface PaymentStats {
  totalPayments: number;
  succeededCount: number;
  failedCount: number;
  totalRevenue: number;
}

interface GatewayConfigDto {
  connected: boolean;
  provider: string;
  baseUrl: string;
  accountNumber: string;
  merchantName: string;
  maskedKey: string | null;
  hasWebhookSecret?: boolean;
  updatedAt?: string;
}

export default function AdminPortalPage() {
  const { user, loading: authLoading, logout } = useAuth("ADMIN");
  const [activeSection, setActiveSection] = useState("overview");
  const [theaters, setTheaters] = useState<TheaterItem[]>([]);
  const [catalogShows, setCatalogShows] = useState<CatalogShowItem[]>([]);
  const [paymentStats, setPaymentStats] = useState<PaymentStats | null>(null);
  const [gatewayConfig, setGatewayConfig] = useState<GatewayConfigDto | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [gatewayForm, setGatewayForm] = useState({
    baseUrl: "https://ybevault.hackaybe.com",
    merchantName: "ShowBook Box Office",
    accountNumber: "",
    apiKey: "",
    webhookSecret: "",
  });

  const [theaterForm, setTheaterForm] = useState({
    name: "",
    city: "Bengaluru",
    address: "",
  });

  const [catalogForm, setCatalogForm] = useState({
    title: "",
    showType: "MOVIE",
    category: "Action",
    language: "English",
    durationMinutes: 150,
    description: "",
  });

  const loadAdminData = useCallback(async () => {
    try {
      const [theatersRes, catalogRes, statsRes, gatewayRes] = await Promise.all([
        apiRequest<TheaterItem[]>("/api/events/theaters"),
        apiRequest<CatalogShowItem[]>("/api/events/catalog"),
        apiRequest<PaymentStats>("/api/payments/stats"),
        apiRequest<GatewayConfigDto>("/api/payments/gateway/config"),
      ]);
      setTheaters(theatersRes.data);
      setCatalogShows(catalogRes.data);
      setPaymentStats(statsRes.data);
      setGatewayConfig(gatewayRes.data);
      if (gatewayRes.data.connected) {
        setGatewayForm((prev) => ({
          ...prev,
          baseUrl: gatewayRes.data.baseUrl || prev.baseUrl,
          merchantName: gatewayRes.data.merchantName || prev.merchantName,
          accountNumber: gatewayRes.data.accountNumber || prev.accountNumber,
        }));
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load admin data"
      );
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      void loadAdminData();
    }
  }, [authLoading, user, loadAdminData]);

  const handleCreateTheater = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await apiRequest("/api/events/theaters", {
        method: "POST",
        body: JSON.stringify(theaterForm),
      });
      setMessage(`Registered theater "${theaterForm.name}".`);
      setTheaterForm({ name: "", city: "Bengaluru", address: "" });
      await loadAdminData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to register theater"
      );
    } finally {
      setBusy(false);
    }
  };

  const handlePublishCatalogShow = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await apiRequest("/api/events/catalog", {
        method: "POST",
        body: JSON.stringify({
          title: catalogForm.title,
          showType: catalogForm.showType,
          category: catalogForm.category,
          language: catalogForm.language,
          durationMinutes: Number(catalogForm.durationMinutes),
          description: catalogForm.description || undefined,
        }),
      });
      setMessage(
        `Published "${catalogForm.title}" and marked AVAILABLE for theaters.`
      );
      setCatalogForm({
        title: "",
        showType: "MOVIE",
        category: "Action",
        language: "English",
        durationMinutes: 150,
        description: "",
      });
      await loadAdminData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to publish show"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCatalogShow = async (catalogId: string) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await apiRequest(`/api/events/catalog/${catalogId}`, {
        method: "DELETE",
      });
      setMessage("Deleted catalog show.");
      await loadAdminData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete catalog show"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleToggleCatalogStatus = async (
    catalogId: string,
    nextStatus: "AVAILABLE" | "ARCHIVED"
  ) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await apiRequest(`/api/events/catalog/${catalogId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setMessage(`Updated catalog status to ${nextStatus}.`);
      await loadAdminData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update catalog status"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSaveGateway = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await apiRequest<GatewayConfigDto>(
        "/api/payments/gateway/config",
        {
          method: "PUT",
          body: JSON.stringify(gatewayForm),
        }
      );
      setGatewayConfig(res.data);
      setGatewayForm((prev) => ({ ...prev, apiKey: "" }));
      setMessage(
        `Connected YbeVault account ${res.data.accountNumber} (${res.data.merchantName}).`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to connect YbeVault"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnectGateway = async () => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await apiRequest("/api/payments/gateway/config", { method: "DELETE" });
      setGatewayConfig({
        connected: false,
        provider: "YBEVAULT",
        baseUrl: "https://ybevault.hackaybe.com",
        accountNumber: "",
        merchantName: "ShowBook Box Office",
        maskedKey: null,
      });
      setMessage("Disconnected YbeVault payment gateway.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to disconnect gateway"
      );
    } finally {
      setBusy(false);
    }
  };

  const adminNav = useMemo<NavItem[]>(
    () => [
      { id: "overview", label: "Overview" },
      {
        id: "theaters",
        label: "Theaters & Screens",
        children: [
          { id: "theaters", label: "All Theaters" },
          ...theaters.map((t) => ({
            id: `theater-${t.id}`,
            label: `${t.name} (${t.city})`,
            href: `/dashboard/admin/theaters/${t.id}`,
          })),
        ],
      },
      {
        id: "publish",
        label: "Publish Show / Movie",
        children: [{ id: "publish", label: "Add to Catalog" }],
      },
      { id: "gateway", label: "Payment Gateway (YbeVault)" },
    ],
    [theaters]
  );

  if (authLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f5f7] text-[#6b7280]">
        Loading Admin Portal...
      </div>
    );
  }

  return (
    <DashboardShell
      title="Admin Portal"
      subtitle="Register theaters & screens and publish available movies & shows to the catalog."
      roleBadge="ADMIN"
      user={user}
      navItems={adminNav}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      onLogout={logout}
    >
      {message && (
        <div className="mb-4 rounded-xl border border-[#a7f3d0] bg-[#ecfdf5] px-4 py-3 text-[14px] font-medium text-[#065f46]">
          {message}
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[14px] font-medium text-[#dc2626]">
          {error}
        </div>
      )}

      {activeSection === "overview" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Registered Theaters" value={theaters.length} />
          <StatCard
            label="Available Catalog Shows"
            value={catalogShows.filter((c) => c.status === "AVAILABLE").length}
          />
          <StatCard
            label="Succeeded Payments"
            value={paymentStats?.succeededCount ?? 0}
          />
          <StatCard
            label="Total Revenue"
            value={`INR ${paymentStats?.totalRevenue ?? 0}`}
          />
        </div>
      )}

      {activeSection === "theaters" && (
        <div className="space-y-6">
          <Card>
            <h2 className="text-[18px] font-bold text-[#111827]">
              Register a New Theater / Venue
            </h2>
            <p className="mt-1 text-[13px] text-[#6b7280]">
              Create a theater, then open its dashboard to add screens, design
              seat layouts, and schedule 1-week show slots.
            </p>
            <form
              onSubmit={handleCreateTheater}
              className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3"
            >
              <input
                required
                type="text"
                placeholder="Theater Name (e.g. PVR Forum IMAX)"
                value={theaterForm.name}
                onChange={(e) =>
                  setTheaterForm({ ...theaterForm, name: e.target.value })
                }
                className="h-10 rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
              />
              <input
                required
                type="text"
                placeholder="City"
                value={theaterForm.city}
                onChange={(e) =>
                  setTheaterForm({ ...theaterForm, city: e.target.value })
                }
                className="h-10 rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
              />
              <input
                type="text"
                placeholder="Address (Optional)"
                value={theaterForm.address}
                onChange={(e) =>
                  setTheaterForm({ ...theaterForm, address: e.target.value })
                }
                className="h-10 rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
              />
              <div className="md:col-span-3">
                <Button type="submit" disabled={busy}>
                  Register Theater
                </Button>
              </div>
            </form>
          </Card>

          <div className="space-y-3">
            {theaters.map((t) => (
              <Card key={t.id} className="p-5">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-[16px] font-bold text-[#111827]">
                        {t.name}
                      </h3>
                      <Badge tone="blue">{t.screens.length} Screens</Badge>
                    </div>
                    <p className="mt-0.5 text-[13px] text-[#6b7280]">
                      {t.city}
                      {t.address ? ` · ${t.address}` : ""}
                    </p>
                  </div>
                  <Link href={`/dashboard/admin/theaters/${t.id}`}>
                    <Button size="sm" variant="primary">
                      Open Theater Dashboard →
                    </Button>
                  </Link>
                </div>
                {t.screens.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {t.screens.map((sc) => (
                      <span
                        key={sc.id}
                        className="rounded-lg border border-[#e5e7eb] bg-[#f8fafc] px-3 py-1.5 text-[12px] font-medium text-[#374151]"
                      >
                        {sc.name} ({sc.screenType}) · {sc.totalSeats} seats
                      </span>
                    ))}
                  </div>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}

      {activeSection === "publish" && (
        <div className="space-y-6">
          <Card>
            <h2 className="text-[18px] font-bold text-[#111827]">
              Publish Movie / Show to Catalog
            </h2>
            <p className="mt-1 text-[13px] text-[#6b7280]">
              Add a movie or live show to make it available for theaters. Class
              pricing and 1-week showtime slots are configured per theater
              screen.
            </p>
            <form
              onSubmit={handlePublishCatalogShow}
              className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2"
            >
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                  Title
                </label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Interstellar IMAX"
                  value={catalogForm.title}
                  onChange={(e) =>
                    setCatalogForm({ ...catalogForm, title: e.target.value })
                  }
                  className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                  Show Type
                </label>
                <select
                  value={catalogForm.showType}
                  onChange={(e) =>
                    setCatalogForm({ ...catalogForm, showType: e.target.value })
                  }
                  className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                >
                  <option value="MOVIE">Movie</option>
                  <option value="CONCERT">Concert</option>
                  <option value="COMEDY">Comedy</option>
                  <option value="THEATER">Theater / Play</option>
                  <option value="TECH">Tech Summit</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                  Category / Genre
                </label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Sci-Fi, Action, Drama"
                  value={catalogForm.category}
                  onChange={(e) =>
                    setCatalogForm({ ...catalogForm, category: e.target.value })
                  }
                  className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                  Language
                </label>
                <input
                  required
                  type="text"
                  placeholder="e.g. English, Hindi, Kannada"
                  value={catalogForm.language}
                  onChange={(e) =>
                    setCatalogForm({ ...catalogForm, language: e.target.value })
                  }
                  className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                  Duration (Minutes)
                </label>
                <input
                  required
                  type="number"
                  min={10}
                  max={600}
                  value={catalogForm.durationMinutes}
                  onChange={(e) =>
                    setCatalogForm({
                      ...catalogForm,
                      durationMinutes: Number(e.target.value),
                    })
                  }
                  className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Short synopsis or highlights"
                  value={catalogForm.description}
                  onChange={(e) =>
                    setCatalogForm({
                      ...catalogForm,
                      description: e.target.value,
                    })
                  }
                  className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                />
              </div>

              <div className="md:col-span-2">
                <Button type="submit" disabled={busy}>
                  {busy ? "Publishing..." : "Publish & Make Available"}
                </Button>
              </div>
            </form>
          </Card>

          {/* Catalog List */}
          <div>
            <h3 className="mb-3 text-[16px] font-bold text-[#111827]">
              Catalog Shows ({catalogShows.length})
            </h3>
            {catalogShows.length === 0 ? (
              <Card>
                <p className="text-[14px] text-[#6b7280]">
                  No catalog shows published yet. Add one above so theaters can
                  schedule weekly slots.
                </p>
              </Card>
            ) : (
              <div className="space-y-3">
                {catalogShows.map((item) => (
                  <Card key={item.id} className="relative p-4">
                    <button
                      type="button"
                      disabled={busy}
                      title={`Delete "${item.title}"`}
                      onClick={() => void handleDeleteCatalogShow(item.id)}
                      className="absolute top-3 right-3 flex h-7 w-7 items-center justify-center rounded-full border border-[#e5e7eb] bg-white text-[14px] font-bold text-[#6b7280] hover:border-[#fecaca] hover:bg-[#fef2f2] hover:text-[#dc2626] cursor-pointer"
                    >
                      ×
                    </button>
                    <div className="flex flex-col justify-between gap-3 pr-9 sm:flex-row sm:items-center">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-[16px] font-semibold text-[#111827]">
                            {item.title}
                          </h4>
                          <Badge tone="rose">{item.showType}</Badge>
                          <Badge tone="neutral">{item.category}</Badge>
                          <Badge
                            tone={
                              item.status === "AVAILABLE" ? "green" : "amber"
                            }
                          >
                            {item.status}
                          </Badge>
                        </div>
                        <p className="mt-1 text-[13px] text-[#6b7280]">
                          {item.language} · {item.durationMinutes} mins
                          {item.description ? ` · ${item.description}` : ""}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                          void handleToggleCatalogStatus(
                            item.id,
                            item.status === "AVAILABLE"
                              ? "ARCHIVED"
                              : "AVAILABLE"
                          )
                        }
                      >
                        {item.status === "AVAILABLE"
                          ? "Archive"
                          : "Make Available"}
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {activeSection === "gateway" && (
        <div className="space-y-6">
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e7eb] pb-4">
              <div>
                <h2 className="text-[18px] font-bold text-[#111827]">
                  YbeVault Payment Gateway Connection
                </h2>
                <p className="mt-1 text-[13px] text-[#6b7280]">
                  Connect your YbeVault Merchant Account so all customer ticket
                  payments credit directly to your vault.
                </p>
              </div>
              <Badge tone={gatewayConfig?.connected ? "green" : "amber"}>
                {gatewayConfig?.connected ? "CONNECTED" : "NOT CONNECTED"}
              </Badge>
            </div>

            {gatewayConfig?.connected && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#a7f3d0] bg-[#ecfdf5] p-4">
                <div className="text-[13px] text-[#065f46]">
                  <p className="font-semibold">
                    {gatewayConfig.merchantName} · {gatewayConfig.accountNumber}
                  </p>
                  <p className="text-[12px]">
                    Key: {gatewayConfig.maskedKey} · Endpoint:{" "}
                    {gatewayConfig.baseUrl}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void handleDisconnectGateway()}
                >
                  Disconnect
                </Button>
              </div>
            )}

            <form
              onSubmit={handleSaveGateway}
              className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2"
            >
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                  YbeVault Gateway URL
                </label>
                <input
                  required
                  type="url"
                  value={gatewayForm.baseUrl}
                  onChange={(e) =>
                    setGatewayForm({ ...gatewayForm, baseUrl: e.target.value })
                  }
                  className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                  Merchant Display Name
                </label>
                <input
                  required
                  type="text"
                  placeholder="ShowBook Box Office"
                  value={gatewayForm.merchantName}
                  onChange={(e) =>
                    setGatewayForm({
                      ...gatewayForm,
                      merchantName: e.target.value,
                    })
                  }
                  className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                  Settlement Account Number
                </label>
                <input
                  required
                  type="text"
                  placeholder="BV-7410-9281-3304"
                  value={gatewayForm.accountNumber}
                  onChange={(e) =>
                    setGatewayForm({
                      ...gatewayForm,
                      accountNumber: e.target.value,
                    })
                  }
                  className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                  YbeVault Gateway API Key
                </label>
                <input
                  required
                  type="password"
                  placeholder="Paste your YbeVault Bearer key"
                  value={gatewayForm.apiKey}
                  onChange={(e) =>
                    setGatewayForm({ ...gatewayForm, apiKey: e.target.value })
                  }
                  className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                  Webhook Signing Secret (Optional — for HMAC-SHA256 verification)
                </label>
                <input
                  type="password"
                  placeholder={
                    gatewayConfig?.hasWebhookSecret
                      ? "•••••••• (already configured — leave blank to keep)"
                      : "Paste your YbeVault webhook secret"
                  }
                  value={gatewayForm.webhookSecret}
                  onChange={(e) =>
                    setGatewayForm({
                      ...gatewayForm,
                      webhookSecret: e.target.value,
                    })
                  }
                  className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                />
                <p className="mt-1.5 text-[12px] text-[#6b7280]">
                  Register this Webhook URL in YbeVault Dashboard:{" "}
                  <code className="rounded bg-[#f3f4f6] px-1.5 py-0.5 text-[#111827]">
                    {API_URL}/api/payments/webhook/ybevault
                  </code>
                </p>
              </div>

              <div className="md:col-span-2">
                <Button type="submit" disabled={busy}>
                  {busy
                    ? "Verifying with YbeVault..."
                    : "Verify & Connect YbeVault Account"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}
