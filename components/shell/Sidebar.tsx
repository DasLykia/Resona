import React from 'react';
import { motion } from 'motion/react';
import logo from '../../assets/logo.png';
import { plural } from '../../services/text';
import {
  IconFlame,
  IconProgress,
  IconRoutines,
  IconSearch,
  IconSettings,
  IconToday,
} from '../icons';
import { EASE_IN_OUT } from '../motion';

export type Section = 'today' | 'progress' | 'routines' | 'settings';
export interface Route {
  section: Section;
  sub: string;
}

export const PROGRESS_PAGES = [
  { id: 'overview', label: 'Overview' },
  { id: 'compare', label: 'Then and now' },
  { id: 'sessions', label: 'Sessions' },
  { id: 'journey', label: 'Journey' },
] as const;

export const SETTINGS_PAGES = [
  { id: 'appearance', label: 'Appearance' },
  { id: 'training', label: 'Training' },
  { id: 'background', label: 'Background and reminders' },
  { id: 'microphone', label: 'Microphone' },
  { id: 'data', label: 'Progress and data' },
  { id: 'backup', label: 'Backup' },
  { id: 'updates', label: 'Updates' },
] as const;

interface SidebarProps {
  route: Route;
  onNavigate: (route: Route) => void;
  disabled?: boolean;
  streak: number;
  monthDays: number; // shown instead of the streak until the streak reaches 2
  level: number;
  levelProgress: number; // 0..100
  showLevel: boolean;
  xpMultiplier: number;
  onOpenLevel: () => void;
  updateVersion?: string;
  onUpdate: () => void;
  onOpenCommands: () => void;
}

// One UI navigation: rounded rows, the current one filled with a tint of the accent. The fill slides between rows.
const Item: React.FC<{
  id: string;
  label: string;
  icon: React.ReactNode;
  selected: boolean;
  onClick: () => void;
}> = ({ id, label, icon, selected, onClick }) => (
  <button
    data-tour={`nav-${id}`}
    onClick={onClick}
    aria-current={selected ? 'page' : undefined}
    className={`relative w-full h-11 pl-3 pr-3 flex items-center gap-3 text-left text-[14.5px] rounded-full transition-[color,transform] duration-150 ease-out active:scale-[0.97] active:duration-75
      ${selected ? 'text-primary font-semibold' : 'text-text-muted hover:text-text hover:bg-text/[0.05]'}`}
  >
    {selected && (
      <motion.span
        layoutId="nav-fill"
        className="absolute inset-0 rounded-full bg-primary/[0.14]"
        transition={{ duration: 0.25, ease: EASE_IN_OUT }}
      />
    )}
    <span
      className={`relative w-8 h-8 shrink-0 grid place-items-center rounded-full ${selected ? 'bg-primary text-on-primary' : 'bg-text/[0.06]'}`}
    >
      {icon}
    </span>
    <span className="relative">{label}</span>
  </button>
);

export const Sidebar: React.FC<SidebarProps> = ({
  route,
  onNavigate,
  disabled,
  streak,
  monthDays,
  level,
  levelProgress,
  showLevel,
  xpMultiplier,
  onOpenLevel,
  updateVersion,
  onUpdate,
  onOpenCommands,
}) => {
  const item = (section: Section, label: string, icon: React.ReactNode) => (
    <Item
      id={section}
      label={label}
      icon={icon}
      selected={route.section === section}
      onClick={() => onNavigate({ section, sub: '' })}
    />
  );

  return (
    <nav
      aria-label="Main"
      className={`w-[var(--sidebar-w)] shrink-0 h-full bg-sidebar border-r border-border flex flex-col px-3 pb-3 pt-3 overflow-y-auto transition-opacity duration-200 ${disabled ? 'opacity-40 pointer-events-none' : ''}`}
    >
      <div className="px-2 h-11 mb-3 flex items-center gap-2.5">
        <img
          src={logo}
          alt=""
          width={36}
          height={36}
          className="w-9 h-9 rounded-[10px]"
          draggable={false}
        />
        <span className="text-[18px] font-bold tracking-[-0.02em]">Resona</span>
      </div>

      {/* The way into the Ctrl+K menu; the shortcut sits beside it so it can be learned */}
      <button
        data-tour="search"
        onClick={onOpenCommands}
        className="relative mb-4 w-full h-10 pl-4 pr-3 flex items-center gap-2.5 rounded-full text-[13.5px] text-text-muted bg-text/[0.06] hover:text-text hover:bg-text/[0.09] transition-colors active:scale-[0.98]"
      >
        <IconSearch size={15} />
        <span className="flex-1 text-left">Search</span>
        <kbd className="font-sans text-[11.5px] text-text-muted px-1.5 py-0.5 rounded-md bg-text/[0.06]">
          Ctrl K
        </kbd>
      </button>

      <div className="space-y-1">
        {item('today', 'Today', <IconToday />)}
        {item('progress', 'Progress', <IconProgress />)}
        {item('routines', 'Routines', <IconRoutines />)}
        {item('settings', 'Settings', <IconSettings />)}
      </div>

      <div className="flex-1 min-h-6" />

      {updateVersion && (
        <button
          onClick={onUpdate}
          className="mb-2 px-4 py-3 rounded-2xl text-left text-[13px] leading-snug bg-primary/[0.12] hover:bg-primary/[0.18] transition-colors"
        >
          <span className="block text-primary font-semibold">Update {updateVersion} ready</span>
          <span className="block text-text-muted">Install and restart</span>
        </button>
      )}

      {/* Streak and level as one small card */}
      <button
        onClick={onOpenLevel}
        disabled={!showLevel}
        className="px-4 py-3.5 rounded-2xl text-left bg-text/[0.05] enabled:hover:bg-text/[0.08] transition-colors"
      >
        <span className="flex items-center gap-2.5">
          {streak >= 2 ? (
            <span className="w-8 h-8 grid place-items-center rounded-full bg-[oklch(0.72_0.17_50/0.18)] text-[oklch(0.68_0.18_45)]">
              <IconFlame />
            </span>
          ) : (
            <span className="w-8 h-8 grid place-items-center rounded-full bg-primary/[0.14] text-primary">
              <IconToday />
            </span>
          )}
          <span className="leading-tight">
            <span className="block font-mono tabular-nums text-[18px] font-semibold">
              {streak >= 2 ? streak : monthDays}
            </span>
            <span className="block text-[12px] text-text-muted">
              {streak >= 2 ? 'days in a row' : `${plural(monthDays, 'day')} this month`}
            </span>
          </span>
        </span>
        {showLevel && (
          <>
            <span className="mt-3 flex items-center gap-2.5 text-[12px] text-text-muted">
              <span className="shrink-0">
                Level{' '}
                <span className="font-mono tabular-nums text-text font-semibold">{level}</span>
              </span>
              <span className="relative h-1.5 flex-1 rounded-full bg-text/10 overflow-hidden">
                <span
                  className="absolute inset-y-0 left-0 rounded-full bg-primary transition-[width] duration-500 ease-out"
                  style={{ width: `${levelProgress}%` }}
                />
              </span>
            </span>
            {xpMultiplier > 1 && (
              <span className="mt-1.5 block text-[12px] font-medium text-primary">
                {xpMultiplier}× XP today
              </span>
            )}
          </>
        )}
      </button>
    </nav>
  );
};
