import React from 'react';

// The One UI card: frosted glass with large round corners. Title and an optional action sit in its top row.
export const Card: React.FC<{
  title?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  pad?: boolean;
  children: React.ReactNode;
  id?: string;
}> = ({ title, action, className = '', pad = true, children, id }) => (
  <section id={id} className={`glass rounded-3xl ${pad ? 'p-5' : ''} ${className}`}>
    {(title || action) && (
      <div
        className={`flex items-center justify-between gap-4 mb-3 min-h-8 ${pad ? '' : 'px-5 pt-5'}`}
      >
        {title && <h2 className="text-[16px] font-bold tracking-[-0.01em]">{title}</h2>}
        {action}
      </div>
    )}
    {children}
  </section>
);
