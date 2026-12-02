import React from 'react';

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-[12px] border border-[#dfdfdf] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.06)] ${className}`}
    >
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
  variant?: 'primary' | 'secondary' | 'dark' | 'danger' | 'ghost';
}) {
  const styles = {
    primary: 'bg-[#3ecf8e] text-[#171717] hover:bg-[#24b47e] disabled:opacity-50',
    secondary: 'bg-white text-[#171717] border border-[#c7c7c7] hover:bg-[#fafafa] disabled:text-[#b2b2b2]',
    dark: 'bg-[#1c1c1c] text-white hover:bg-[#202020] disabled:opacity-50',
    danger: 'bg-[#1c1c1c] text-white hover:bg-[#202020] disabled:opacity-50',
    ghost: 'bg-transparent text-[#171717] hover:bg-[#fafafa] rounded-[4px]',
  };

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center rounded-[6px] px-4 py-2 text-[14px] font-medium leading-none transition-colors disabled:cursor-not-allowed ${styles[variant]} ${className}`}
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
    slate: 'border border-[#ededed] bg-[#fafafa] text-[#171717]',
    green: 'bg-[#3ecf8e] text-[#171717]',
    amber: 'border border-[#dfdfdf] bg-[#fafafa] text-[#707070]',
    red: 'bg-[#1c1c1c] text-white',
    blue: 'bg-[#1c1c1c] text-white',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[12px] font-normal leading-[1.45] ${tones[tone]}`}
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
    <div className="rounded-[8px] border border-[#dfdfdf] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.06)]">
      <p className="text-[13px] font-normal leading-[1.45] text-[#707070]">{label}</p>
      <p className="mt-1.5 text-[28px] font-medium leading-[1.2] tracking-[-0.42px] text-[#171717] tabular-nums">
        {value}
      </p>
      {subtext && <p className="mt-1 text-[12px] font-normal text-[#707070]">{subtext}</p>}
    </div>
  );
}
