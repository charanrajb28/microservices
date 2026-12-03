"use client";

import React from "react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost";
  size?: "sm" | "md";
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  disabled,
  children,
  ...props
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f84464]/40 cursor-pointer disabled:cursor-not-allowed";

  const sizes = {
    sm: "h-8 px-3.5 text-[13px]",
    md: "h-10 px-4 text-[14px]",
  };

  const variants = {
    primary: disabled
      ? "bg-[#e5e7eb] text-[#9ca3af]"
      : "bg-[#f84464] text-white hover:bg-[#e11d48]",
    secondary: disabled
      ? "bg-[#e5e7eb] text-[#9ca3af]"
      : "bg-[#111827] text-white hover:bg-[#1f2937]",
    outline: disabled
      ? "bg-[#f9fafb] text-[#9ca3af] border border-[#e5e7eb]"
      : "bg-white text-[#111827] border border-[#d1d5db] hover:bg-[#f9fafb]",
    ghost: disabled
      ? "bg-transparent text-[#9ca3af]"
      : "bg-transparent text-[#374151] hover:bg-[#f3f4f6] hover:text-[#111827]",
  };

  return (
    <button
      disabled={disabled}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

interface CardProps {
  children: React.ReactNode;
  className?: string;
}

export function Card({ children, className = "" }: CardProps) {
  return (
    <div
      className={`rounded-xl border border-[#e5e7eb] bg-white p-6 shadow-xs ${className}`}
    >
      {children}
    </div>
  );
}

interface BadgeProps {
  children: React.ReactNode;
  tone?: "neutral" | "rose" | "green" | "amber" | "blue" | "red";
  className?: string;
}

export function Badge({
  children,
  tone = "neutral",
  className = "",
}: BadgeProps) {
  const tones = {
    neutral: "bg-[#f3f4f6] text-[#374151]",
    rose: "bg-[#fff1f2] text-[#e11d48]",
    green: "bg-[#ecfdf5] text-[#059669]",
    amber: "bg-[#fffbeb] text-[#d97706]",
    blue: "bg-[#eff6ff] text-[#2563eb]",
    red: "bg-[#fef2f2] text-[#dc2626]",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-medium ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-[#e5e7eb] bg-white p-5 shadow-xs">
      <p className="text-[13px] font-medium text-[#6b7280]">{label}</p>
      <p className="mt-2 text-[28px] font-semibold tracking-tight text-[#111827]">
        {value}
      </p>
      {hint && <p className="mt-1 text-[12px] text-[#6b7280]">{hint}</p>}
    </div>
  );
}

export function getCategoryBannerStyle(category: string): string {
  switch (category.toUpperCase()) {
    case "MOVIES":
      return "from-[#ffe4e6] via-[#fff1f2] to-[#fecdd3] text-[#9f1239]";
    case "CONCERT":
      return "from-[#fef3c7] via-[#fffbeb] to-[#fde68a] text-[#92400e]";
    case "COMEDY":
      return "from-[#d1fae5] via-[#ecfdf5] to-[#a7f3d0] text-[#065f46]";
    case "THEATER":
      return "from-[#e0e7ff] via-[#eef2ff] to-[#c7d2fe] text-[#3730a3]";
    case "TECH":
      return "from-[#dbeafe] via-[#eff6ff] to-[#bfdbfe] text-[#1e40af]";
    default:
      return "from-[#f3f4f6] via-[#f9fafb] to-[#e5e7eb] text-[#1f2937]";
  }
}
