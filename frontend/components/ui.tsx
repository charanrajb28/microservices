import React from 'react';

export function Card({
  children,
  variant = 'cream',
  className = '',
}: {
  children: React.ReactNode;
  variant?: 'cream' | 'outline' | 'dark';
  className?: string;
}) {
  const styles = {
    cream: 'bg-[#f8f4f0] text-[#201515]',
    outline: 'bg-[#fffefb] text-[#201515] border border-[#201515]',
    dark: 'bg-[#201515] text-[#fffefb]',
  };

  return (
    <div className={`rounded-[12px] p-6 ${styles[variant]} ${className}`}>
      {children}
    </div>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'tertiary' | 'text';
  size?: 'sm' | 'md';
}) {
  const styles = {
    primary: 'bg-[#ff4f00] text-[#fffefb] hover:bg-[#e54600] disabled:bg-[#c5c0b1]',
    secondary: 'bg-[#201515] text-[#fffefb] hover:bg-[#2f2a26] disabled:bg-[#c5c0b1]',
    tertiary:
      'bg-[#fffefb] text-[#201515] border border-[#201515] hover:bg-[#f8f4f0] disabled:text-[#939084] disabled:border-[#c5c0b1]',
    text: 'bg-transparent text-[#201515] hover:bg-[#f8f4f0] disabled:text-[#939084]',
  };

  const sizes = {
    sm: 'px-4 py-2 text-[14.4px] font-bold leading-[14.4px] tracking-[0.144px]',
    md: 'px-6 py-3 text-[16px] font-semibold leading-[24px]',
  };

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center rounded-[12px] transition-colors disabled:cursor-not-allowed ${styles[variant]} ${sizes[size]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Badge({
  children,
  tone = 'cream',
}: {
  children: React.ReactNode;
  tone?: 'cream' | 'orange' | 'dark' | 'outline';
}) {
  const tones = {
    cream: 'bg-[#f8f4f0] text-[#201515]',
    orange: 'bg-[#ff4f00] text-[#fffefb]',
    dark: 'bg-[#201515] text-[#fffefb]',
    outline: 'bg-[#fffefb] text-[#201515] border border-[#201515]',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-[13px] font-medium leading-none ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

export function StatCard({
  label,
  value,
  subtext,
  featured = false,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  featured?: boolean;
}) {
  return (
    <div
      className={`rounded-[12px] p-6 ${
        featured ? 'bg-[#201515] text-[#fffefb]' : 'bg-[#f8f4f0] text-[#201515]'
      }`}
    >
      <p
        className={`text-[14px] font-medium uppercase tracking-[1px] ${
          featured ? 'text-[#c5c0b1]' : 'text-[#605d52]'
        }`}
      >
        {label}
      </p>
      <p className="mt-2 text-[32px] font-medium leading-[36px] tracking-[-0.5px] tabular-nums">
        {value}
      </p>
      {subtext && (
        <p className={`mt-1.5 text-[14px] ${featured ? 'text-[#c5c0b1]' : 'text-[#939084]'}`}>
          {subtext}
        </p>
      )}
    </div>
  );
}
