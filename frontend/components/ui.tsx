import React from 'react';

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-none border border-black bg-white ${className}`}>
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
    primary: 'bg-black text-white border border-black hover:bg-neutral-800 disabled:bg-neutral-400 disabled:border-neutral-400',
    secondary: 'bg-white text-black border border-black hover:bg-neutral-100 disabled:text-neutral-400 disabled:border-neutral-300',
    danger: 'bg-black text-white border border-black hover:bg-neutral-800 disabled:bg-neutral-400',
    ghost: 'bg-transparent text-black border border-transparent hover:border-black hover:bg-neutral-50',
  };

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-none px-4 py-2 text-xs font-semibold uppercase tracking-[0.08em] transition-colors disabled:cursor-not-allowed ${styles[variant]} ${className}`}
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
    slate: 'border-neutral-400 bg-neutral-100 text-black',
    green: 'border-black bg-black text-white',
    amber: 'border-black bg-white text-black',
    red: 'border-black bg-black text-white',
    blue: 'border-black bg-black text-white',
  };

  return (
    <span
      className={`inline-flex items-center rounded-none border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em] ${tones[tone]}`}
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
    <Card className="p-5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-neutral-500">
        {label}
      </p>
      <p className="mt-2 text-3xl font-extrabold tracking-tight text-black tabular-nums">
        {value}
      </p>
      {subtext && <p className="mt-1.5 text-xs font-medium text-neutral-600">{subtext}</p>}
    </Card>
  );
}
