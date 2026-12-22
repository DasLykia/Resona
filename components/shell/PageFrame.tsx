import React, { useLayoutEffect, useRef } from 'react';
import { motion } from 'motion/react';
import type { AppData } from '../../hooks/useAppData';
import type { VoiceStats } from '../../hooks/useVoiceStats';
import { EASE_IN_OUT } from '../motion';
import { PageHint } from '../PageHint';
import type { Route } from './Sidebar';

interface Hint {
  show: boolean;
  onDismiss: () => void;
  text: string;
}

// What App hands to every page
export interface PageProps {
  data: AppData;
  voice: VoiceStats;
  onNavigate: (route: Route) => void;
  onOpenSession: (id: string) => void;
  hint: (id: string, text: string) => Hint; // a one-line explanation, shown until dismissed
}

// A page: large title, then cards that fill the width beside the sidebar
export const PageFrame: React.FC<{
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  aside?: React.ReactNode;
  children: React.ReactNode;
  hint?: Hint;
  back?: { label: string; onClick: () => void };
}> = ({ title, subtitle, aside, children, hint, back }) => {
  // Number the cards in reading order, so CSS can stagger their entrance
  const page = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    page.current
      ?.querySelectorAll<HTMLElement>('.glass')
      .forEach((el, i) => el.style.setProperty('--i', String(i)));
  }, []);
  return (
    // The right padding is 10px less than the left: the scrollbar gutter makes up the rest
    <div
      ref={page}
      className="page-in min-h-full flex flex-col pt-3 pb-6 pl-6 pr-3.5 xl:pl-8 xl:pr-[22px]"
    >
      {back && (
        <button
          onClick={back.onClick}
          className="-mt-2 mb-3 -ml-2 h-8 pl-2 pr-3.5 inline-flex items-center gap-1.5 rounded-full text-[13.5px] font-medium text-text-muted hover:text-text hover:bg-text/[0.07] transition-colors"
        >
          <svg width="12" height="12" viewBox="0 0 10 10" aria-hidden="true">
            <path
              d="M6.5 2l-3 3 3 3"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {back.label}
        </button>
      )}
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 mb-5 min-h-11">
        <div className="flex-1 min-w-fit max-w-full">
          <h1 className="text-[34px] font-bold tracking-[-0.03em] leading-none">{title}</h1>
          {subtitle && <p className="mt-2 text-[15px] text-text-muted">{subtitle}</p>}
        </div>
        {aside}
      </header>
      {hint && (
        <PageHint show={hint.show} onDismiss={hint.onDismiss}>
          {hint.text}
        </PageHint>
      )}
      {children}
    </div>
  );
};

// Tabs inside a page; the filled pill slides between them
export const PageTabs: React.FC<{
  tabs: readonly { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}> = ({ tabs, value, onChange }) => (
  <div
    role="tablist"
    data-tour="tabs"
    className="inline-flex p-1 gap-1 rounded-full bg-text/[0.06]"
  >
    {tabs.map(t => (
      <button
        key={t.id}
        role="tab"
        aria-selected={t.id === value}
        onClick={() => onChange(t.id)}
        className={`relative h-9 px-5 rounded-full text-[13.5px] transition-colors ${t.id === value ? 'text-on-primary font-semibold' : 'text-text-muted hover:text-text font-medium'}`}
      >
        {t.id === value && (
          <motion.span
            layoutId="page-tab"
            className="absolute inset-0 rounded-full bg-primary"
            transition={{ duration: 0.25, ease: EASE_IN_OUT }}
          />
        )}
        <span className="relative">{t.label}</span>
      </button>
    ))}
  </div>
);
