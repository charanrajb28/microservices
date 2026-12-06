"use client";

import React, { useEffect, useRef, useState } from "react";
import { apiRequest } from "@/lib/api";
import { Badge, Button } from "@/components/ui";

export interface CheckoutIntent {
  intentId: string;
  amountCents: number;
  amount: number;
  currency: string;
  status: string;
  hostedCheckoutUrl: string;
  merchantName: string;
  accountNumber: string;
  baseUrl: string;
}

interface RazorpayCheckoutModalProps {
  open: boolean;
  intent: CheckoutIntent | null;
  showTitle: string;
  seatLabels: string[];
  onClose: () => void;
  onSuccess: (intentId: string) => Promise<void>;
}

const METHODS = [
  { id: "ybevault", label: "YbeVault Pay", sub: "Hosted Wallet & Instant Pay" },
  { id: "upi", label: "UPI / QR", sub: "Scan or Pay via YbeVault" },
  { id: "card", label: "Cards / Netbanking", sub: "Sandbox Card Checkout" },
];

export function RazorpayCheckoutModal({
  open,
  intent,
  showTitle,
  seatLabels,
  onClose,
  onSuccess,
}: RazorpayCheckoutModalProps) {
  const [selectedMethod, setSelectedMethod] = useState("ybevault");
  const [checking, setChecking] = useState(false);
  const [polling, setPolling] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const completingRef = useRef(false);

  useEffect(() => {
    completingRef.current = false;
    setPolling(false);
    setStatusMsg("");
    setErrorMsg("");
  }, [intent?.intentId, open]);

  useEffect(() => {
    if (!open || !intent || !polling) return;
    let active = true;
    const timer = setInterval(() => {
      if (completingRef.current) return;
      apiRequest<{ intentId: string; status: string; paid: boolean }>(
        `/api/payments/checkout/verify/${encodeURIComponent(intent.intentId)}`
      )
        .then(async (res) => {
          if (active && res.data.paid && !completingRef.current) {
            completingRef.current = true;
            setPolling(false);
            setChecking(true);
            setStatusMsg("Payment confirmed! Issuing your ticket...");
            try {
              await onSuccess(intent.intentId);
            } catch (err) {
              completingRef.current = false;
              setErrorMsg(
                err instanceof Error ? err.message : "Booking failed after payment"
              );
            } finally {
              if (active) setChecking(false);
            }
          }
        })
        .catch(() => {});
    }, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [open, intent, polling, onSuccess]);

  if (!open || !intent) return null;

  const handleOpenHostedCheckout = () => {
    setErrorMsg("");
    setStatusMsg(
      "YbeVault checkout opened in a new tab. Waiting for payment confirmation..."
    );
    setPolling(true);
    window.open(intent.hostedCheckoutUrl, "_blank", "noopener,noreferrer");
  };

  const handleVerifyPayment = async () => {
    if (completingRef.current) return;
    setChecking(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      const res = await apiRequest<{
        intentId: string;
        status: string;
        paid: boolean;
      }>(`/api/payments/checkout/verify/${encodeURIComponent(intent.intentId)}`);

      if (!res.data.paid) {
        setErrorMsg(
          `Payment status is "${res.data.status}". Please complete payment in the YbeVault checkout tab first.`
        );
        return;
      }

      completingRef.current = true;
      setPolling(false);
      await onSuccess(intent.intentId);
    } catch (err) {
      completingRef.current = false;
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to verify payment"
      );
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div className="w-full max-w-[680px] overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white shadow-2xl">
        {/* Razorpay-style Branded Top Header */}
        <div className="flex items-center justify-between bg-[#0f172a] px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#f84464] text-[15px] font-bold text-white">
              SB
            </div>
            <div>
              <p className="text-[15px] font-bold">{intent.merchantName}</p>
              <p className="text-[11px] text-slate-300">
                Crediting to {intent.accountNumber} · YbeVault Trusted
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-[11px] text-slate-300">Total Payable</p>
              <p className="text-[18px] font-bold">
                {intent.currency} {intent.amount.toFixed(2)}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close checkout"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-[16px] text-white hover:bg-white/20 cursor-pointer"
            >
              ×
            </button>
          </div>
        </div>

        {/* Body: Left Method Tabs + Right Payment Panel */}
        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Left Method Sidebar */}
          <div className="border-b border-[#e5e7eb] bg-[#f8fafc] p-4 md:col-span-4 md:border-r md:border-b-0">
            <p className="mb-2 text-[11px] font-semibold tracking-wider text-[#6b7280] uppercase">
              Payment Options
            </p>
            <div className="space-y-1.5">
              {METHODS.map((m) => {
                const active = selectedMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMethod(m.id)}
                    className={`w-full rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? "border-[#f84464] bg-white shadow-xs"
                        : "border-transparent bg-transparent hover:bg-white/70"
                    }`}
                  >
                    <p className="text-[13px] font-semibold text-[#111827]">
                      {m.label}
                    </p>
                    <p className="text-[11px] text-[#6b7280]">{m.sub}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Checkout Content */}
          <div className="p-6 md:col-span-8">
            <div className="rounded-xl border border-[#e5e7eb] bg-[#f8fafc] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-[#111827]">
                  {showTitle}
                </span>
                <Badge tone="blue">{intent.intentId}</Badge>
              </div>
              <p className="mt-1 text-[12px] text-[#4b5563]">
                Seats: <strong>{seatLabels.join(", ")}</strong>
              </p>
            </div>

            {statusMsg && (
              <div className="mt-4 rounded-lg border border-[#bfdbfe] bg-[#eff6ff] px-3.5 py-2.5 text-[12px] text-[#1e40af]">
                {statusMsg}
              </div>
            )}
            {errorMsg && (
              <div className="mt-4 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-[12px] text-[#dc2626]">
                {errorMsg}
              </div>
            )}

            <div className="mt-5 space-y-3">
              <Button
                type="button"
                variant="primary"
                className="w-full"
                onClick={handleOpenHostedCheckout}
              >
                1. Pay {intent.currency} {intent.amount.toFixed(2)} on YbeVault →
              </Button>

              <Button
                type="button"
                variant="secondary"
                disabled={checking}
                className="w-full"
                onClick={() => void handleVerifyPayment()}
              >
                {checking
                  ? "Verifying Payment..."
                  : "2. Verify Payment & Issue Ticket"}
              </Button>
            </div>

            <p className="mt-4 text-center text-[11px] text-[#6b7280]">
              Powered by YbeVault Payment Gateway ({intent.baseUrl})
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
