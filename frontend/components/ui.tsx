import React from 'react';

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-none border border-[#eaeaea] bg-white ${className}`}>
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
  variant?: 'primary' | 'secondary' | 'accent' | 'danger' | 'ghost';
}) {
  const styles = {
    primary: 'bg-black text-white border border-black hover:bg-neutral-800 disabled:bg-neutral-300 disabled:border-neutral-300',
    secondary: 'bg-white text-black border border-[#eaeaea] hover:border-black hover:bg-[#fafafa] disabled:text-neutral-400',
    accent: 'bg-[#0070f3] text-white border border-[#0070f3] hover:bg-[#0060df] disabled:opacity-50',
    danger: 'bg-black text-white border border-black hover:bg-neutral-800 disabled:bg-neutral-300',
    ghost: 'bg-transparent text-neutral-600 border border-transparent hover:text-black hover:border-[#eaeaea]',
  };

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-1.5 rounded-none px-3 py-1.5 text-[11px] font-semibold tracking-[-0.01em] transition-colors disabled:cursor-not-allowed ${styles[variant]} ${className}`}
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
    slate: 'border-[#eaeaea] bg-[#fafafa] text-neutral-600',
    green: 'border-[#0070f3] bg-[#0070f3] text-white',
    amber: 'border-black bg-white text-black',
    red: 'border-black bg-black text-white',
    blue: 'border-[#0070f3] bg-white text-[#0070f3]',
  };

  return (
    <span
      className={`inline-flex items-center rounded-none border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.04em] ${tones[tone]}`}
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
    <Card className="p-3.5 transition-colors hover:border-black">
      <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-neutral-500">
        {label}
      </p>
      <p className="mt-1 text-2xl font-extrabold tracking-[-0.04em] text-black tabular-nums">
        {value}
      </p>
      {subtext && (
        <p className="mt-1 text-[11px] font-medium tracking-[-0.01em] text-[#0070f3]">
          {subtext}
        </p>
      )}
    </Card>
  );
}
