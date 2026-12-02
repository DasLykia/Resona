import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  isLoading?: boolean;
  ref?: React.Ref<HTMLButtonElement>; // React 19: forwarded via ...props
}

const base =
  "relative inline-flex items-center justify-center gap-2 rounded-full font-semibold select-none whitespace-nowrap " +
  "transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] active:duration-75 " +
  "disabled:opacity-45 disabled:pointer-events-none " +
  // Hit slop: the clickable area extends a few px past small buttons
  "before:absolute before:-inset-1 before:content-['']";

const variants = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover shadow-[0_6px_16px_-6px_var(--col-primary)]",
  // Tonal, like One UI's secondary buttons: a tint of the accent, text in the accent
  secondary: "bg-primary/[0.13] text-primary hover:bg-primary/[0.2]",
  danger: "bg-danger/[0.12] text-danger hover:bg-danger/[0.18]",
  ghost: "text-text-muted hover:text-text hover:bg-text/[0.07]",
  outline: "border border-border-strong text-text hover:bg-text/[0.05]",
};

const sizes = {
  sm: "h-8 px-3.5 text-[13px]",
  md: "h-9 px-4 text-[13.5px]",
  lg: "h-12 px-7 text-[15px]",
  icon: "h-9 w-9",
};

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  isLoading,
  disabled,
  ...props
}) => (
  <button
    className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
    disabled={disabled || isLoading}
    {...props}
  >
    {isLoading && (
      <span className="w-3.5 h-3.5 rounded-full border-[1.5px] border-current border-t-transparent animate-spin" />
    )}
    {children}
  </button>
);
