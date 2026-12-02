import React from 'react';

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-none border border-[#e5e5e5] bg-white ${className}`}>
      {children}
    </div>
  );
}

export function Button({
  children,
  variant = 'primary',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
}) {
  const styles = {
    primary: 'bg-[#111111] text-white hover:bg-[#39393b] disabled:bg-[#cacacb]',
    secondary: 'bg-[#f5f5f5] text-[#111111] hover:bg-[#e5e5e5] disabled:text-[#9e9ea0]',
    danger: 'bg-[#d30005] text-white hover:bg-[#780700] disabled:bg-[#cacacb]',
    ghost: 'bg-transparent text-[#111111] hover:bg-[#f5f5f5]',
  };

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center rounded-full px-5 py-2.5 text-sm font-medium leading-none transition-colors disabled:cursor-not-allowed ${styles[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Badge({
  children,
  tone = 'slate',
}: {
  children: React.ReactNode;
  tone?: 'slate' | 'green' | 'amber' | 'red' | 'blue';
}) {
  const tones = {
    slate: 'bg-[#f5f5f5] text-[#707072]',
    green: 'bg-[#f5f5f5] text-[#007d48]',
    amber: 'bg-[#f5f5f5] text-[#39393b]',
    red: 'bg-[#f5f5f5] text-[#d30005]',
    blue: 'bg-[#111111] text-white',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium leading-none ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

export function StatCard({
  label,
  value,
  subtext,
}: {
  label: string;
  value: string | number;
  subtext?: string;
}) {
  return (
    <div className="rounded-none bg-[#f5f5f5] p-5">
      <p className="text-xs font-medium text-[#707072]">{label}</p>
      <p className="mt-2 text-2xl font-medium leading-tight text-[#111111] tabular-nums">
        {value}
      </p>
      {subtext && <p className="mt-1 text-xs font-medium text-[#707072]">{subtext}</p>}
    </div>
  );
}
